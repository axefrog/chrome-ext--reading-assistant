#!/usr/bin/env bun
import { spawn } from 'child_process';

// Generic coordinator: spawn a child command and kill it if timeout elapses.
// Usage: bun scripts/coordinate.ts --timeout=600000 -- <cmd> <arg1> <arg2> ...

function parseArgs() {
  const argv = process.argv.slice(2);
  let timeout = 30000; // default 30 seconds (short by design)
  const dashIdx = argv.indexOf('--');
  const pre = dashIdx >= 0 ? argv.slice(0, dashIdx) : argv.slice(0);
  const post = dashIdx >= 0 ? argv.slice(dashIdx + 1) : [];

  for (const a of pre) {
    if (a.startsWith('--timeout=')) {
      const v = Number(a.split('=')[1] ?? NaN);
      if (!Number.isNaN(v) && v >= 0) timeout = v;
    }
  }
  return { timeout, cmdArgs: post };
}

async function main() {
  const { timeout, cmdArgs } = parseArgs();
  if (!cmdArgs || cmdArgs.length === 0) {
    console.error('Usage: coordinate.ts --timeout=MS -- <cmd> <args...>');
    process.exit(2);
  }

  const cmd = cmdArgs[0];
  const args = cmdArgs.slice(1);

  console.log(`Coordinator: running ${cmd} ${args.join(' ')} with timeout ${timeout}ms`);

  const child = spawn(cmd, args, { stdio: 'inherit', detached: process.platform !== 'win32' });

  let killed = false;
  const timer = setTimeout(() => {
    try {
      if (child.pid) {
        if (process.platform === 'win32') {
          // taskkill will terminate the process tree on Windows
          spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'inherit' });
        } else {
          // kill the group on POSIX
          try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { process.kill(child.pid, 'SIGKILL'); }
        }
      }
    } catch (e) {
      console.error('Coordinator: error killing child:', e);
    }
    killed = true;
    console.error(`COORDINATOR_TIMEOUT: Child process killed after ${timeout}ms`);
    process.exitCode = 124;
  }, timeout);

  child.on('exit', (code, signal) => {
    clearTimeout(timer);
    if (killed) return; // already timed out
    if (signal) {
      console.log(`Coordinator: child exited via signal ${signal}`);
      process.exitCode = 1;
    } else {
      process.exitCode = code ?? 0;
    }
  });

  child.on('error', (err) => {
    clearTimeout(timer);
    console.error('Coordinator: child spawn error:', err);
    process.exit(1);
  });
}

main();
