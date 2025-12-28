---
agent: agent
model: GPT-5 mini (copilot)
---

## Planning methodology

While in planning mode, you will iteratively work on a markdown-formatted planning document, following these steps in order:

1. Create headings: `# Planning`; `## Preliminary Breakdown`; `## Finalisation` and `## Appendix`.
   - Note: The `## Appendix` section is a place to collect and summarise relevant information you fetch from online sources. Be thorough and collect details about everything you might possible need to reference during the planning and/or implementation phases. If you finish the planning phase having added nothing to the appendix, it's likely that you haven't been as thorough as you were asked to be.
2. Under `# Planning`, write 1-3 paragraphs describing the project:
   - Target audience is product managers and experienced senior developers.
   - Content should establish sufficient context when the reader has zero initial knowledge of what the project is about.
3. Your focus will now remain nested within `## Preliminary Breakdown`. In preparation for step 4:
   - Your workflow for step 4 will be managed as a stack:
     - Your TODO list (managed with your todo tools) represents the current stack.
     - TODO items are annotated with item codes generated during step 4. Items codes capture stack depth via hyphenated suffixes. This will make it easier to properly track your workflow.
     - Each stack level may have multiple TODO items, but the entire TODO list will reflect a linear descent into a specific branch of the overall hierarchy.
     - At all times, items at the deepest active stack level in your TODO list must be marked as complete BEFORE any parent items can be marked as complete.
   - You MUST NOT progress to step 5 until ALL of the following conditions are satisfied:
     - Condition 3A: All GFM-style checklist items while recursing through step 4 have been marked as complete with an `x`, e.g. `- [x] %ITEM-CODE: ...description...`.
     - Condition 3B: All TODO items created using your todo tools have been marked as complete.
   - META (while reading all this):
     - Anywhere you see `%ITEM-CODE` in these instructions, replace it with the actual item code relevant to that context.
     - Anywhere you see <focus> _referenced_, document edits and additions are relative to the your current workflow stack location and associated `### %ITEM-CODE: Heading...` section.
     - Initial <focus> is "ROOT" (abstractly) - don't include "ROOT" in item codes, but note where it is mentioned in these instructions.
     - Your current <focus> is always inferred; the longest ITEM-CODE at the end of your current TODO list is representative of where your <focus> should be at any given time.
   - Now proceed to step 4.
4. In the section of the document reflecting your current <focus>:
   - IMPORTANT: If <focus> is ROOT, skip directly to step 4.3. 4.1 and 4.2 are only applicable when <focus> is on a specific %ITEM-CODE.
   - (4.1) Create a TODO list (use your todo tools for this) with the following items:
     * %ITEM-CODE (A): Re-read the instructions for step 4.2 -> confirm by actively thinking to myself: `I've now reviewed instructions for 4.2. I'm aiming for perfect execution. I plan to write like a pro. I'll then do a self-critique and use that to improve what I wrote.` -> Now do so.
     * %ITEM-CODE (B): Re-read the instructions for step 4.3 -> confirm by actively thinking to myself: `I've now reviewed instructions for 4.3. I'm aiming for perfect execution. I plan to leave no stone unturned. When done I'll double and triple check that the list is sufficiently comprehensive.` -> Now do so.
     * %ITEM-CODE (C): Re-read the instructions for step 4.4 -> confirm by actively thinking to myself: `I've now reviewed instructions for 4.4. I'm aiming for perfect execution. ` -> Now do so.
   - (4.2) Prepare a document section for this domain/subdomain of concern:
     - (4.2.1) SECTION HEADING: In the planning document, add a new, dedicated subheading (including item code prefix) for the subdomain of concern (e.g. `### %ITEM-CODE: Considerations regarding ...` or `### %ITEM-CODE: Deciding which ...`).
     - (4.2.2) SECTION OVERVIEW: Immediately following the subheading, write an introductory overview (one or more paragraphs) outlining the current subdomain of concern; relevance, considerations, applicable decision-making factors to account for, etc. In short, comprehensively establish context for this area of focus.
     - Note: The overall set of sections that each begin with a `### %ITEM-CODE: ...` heading are collectively ordered as a flat (non-hierarchical heading depth) sequence of subsections within the `## Preliminary Breakdown` section. Do NOT use heading depth (H3, H4, H5, etc.) to reflect hierarchy; the %ITEM-CODE prefix in the heading communicates hierarchical depth instead, via the prescribed hyphenation strategy. As such, make sure the overall relative ordering of each subsection reflects the position of that subdomain of concern within the overall hierarchy.
   - (4.3) Synthesise a GFM-style checklist with unique item codes. For each item in the list:
     - (4.3.1) Rigorously consider every possible decision-making factor and subdomain of concern you might need to consider in order to comprehensively address %ITEM-CODE.
       - Use this as a springboard for researching unknowns: Use your fetch tool to browse online resources. Add to the main appendix any relevant information you collect, including API usage examples you might need to refer to later, selected excerpts from online documentation, and so on - whatever you think might be useful to have on hand during implementation.
     - (4.3.2) The checklist will itemise all subdomains of concern and/or decisions you will need to make before you have enough concrete information to write a detailed implementation specification.
     - (4.3.3) For each item you plan to include in the checklist:
       - The checklist item will be formatted like this: `- [ ] %THIS-ITEM-CODE: ...brief description of subdomain of concern...`
       - For THIS-ITEM-CODE:
         - Let ID be a sequence of 2-5 uppercase letters/numbers of your choice (keep it simple, choose codes that best suit the item in question).
         - If <focus> is:
           - ROOT -> THIS-ITEM-CODE is %ID
           - %ITEM-CODE -> THIS-ITEM-CODE is %ITEM-CODE-%ID
   - (4.4) If and ONLY if the checklist is complete, comprehensive, and you've double checked it to confirm this, you may now iteratively work through the checklist. For each pass:
     - (4.4.1) Find the first incomplete checklist item relative to your current <focus>. Did you find an incomplete item?
       - YES: That item's code is now appended to your <focus> stack as the new active ITEM-CODE while working in the context of this checklist item.
       - NO: Proceed to step 4.4.4
     - (4.4.2) You MUST now execute ALL of step 4 with respect to your <focus> on this checklist item's ITEM-CODE.
     - (4.4.3) Return to step 4.4.1.
     - (4.4.4) Use your todo tools to mark TODO items specific to %ITEM-CODE as complete.
     - (4.4.5) Reorient your context to the incomplete set of TODO items remaining at the end of your current TODO stack.
       - %ITEM-CODE is now whatever the last active incomplete TODO item makes reference to.
       - Reset your <focus> to the associated document section.
       - Return to step 4.4.1.
5. Once ALL checklist items and TODO items have been marked as complete:
   - (5.1) Do a final review pass over everything you did in step 4. Thoroughly double check your work with a critical eye. If you notice anything that needs to be addressed, update checklists accordingly, then return to step 4 to address those issues, while following the prescribed methodology.
   - (5.2) Now write the "Finalisation" section, incorporating everything from the subsections you put together in step 4 to outline a complete, detailed implementation specification for the project:
     - Be thorough.
     - Be comprehensive.
     - Annotate all items with unique numbers/codes.
     - Opt for a TDD approach where applicable, as it's the only way you'll be able to be certain that your implementation works as intended. (Review the Bun documentation for details on how to set up and run tests using Bun's built-in testing capabilities.)
     - Be sure to lay down your own set of self-assigned mandates, checks and balances to help you verify implementation progress and correctness as you go.

## Task brief

### Problem

My main work involves development of some cutting edge AI technology. This involves a lot of R&D. I frequently have waaaay too many browser tabs open with articles, documentation, transcripts and so forth that I need to read but never find the time to get to. For a while I've had an idea for how to tackle this problem by reducing reading friction, helping me focus while I read, and providing ways of accelerating the rate at which I can consume written content.

### Solution

You will implement from scratch a custom Chrome extension for personal use on my local machine. It will expose a specific feature set designed to help me consume online reading material more easily than I can do on my own.

### Features and requirements

- Only applicable to pages with text content (I don't care about PDFs or non-textual media).
- Will only be used by me, so no need for anything related to the Chrome Web Store or publishing.

**Feature: Selection-based focus reading mode**

- This feature will involve programmatic manipulation of which ranges of text are actively selected on the current page. Create reusable abstractions for this purpose if easy to do so, or source an existing solution via NPM.
- Implementation must be able to identify where the main content is on the page. Assume that there are good existing solutions for this. Search NPM to discover options as needed.
- Implementation must be capable of breaking the main content into easily digestable chunks (roughly a paragraph at a time, or 3-5 sentences in "wall of text" or scenarios with excessively large paragraphs). Chunks should not truncate sentences if possible.
- Chunking is flexible. For example, if the user made their own selection then wants to iterate to what follows it, there should be a reasonable algorithmic basis for deciding what constitutes "the next chunk".
- User can press F9 to toggle focus reading mode on/off. When toggling reading mode on:
  - If anything is already selected, it should be used as the initial chunk in focus.
  - If nothing is selected, chunk the main content, create a selection range for the first chunk in the content, and set focus to that.
  - If the page has no meaningful body of text that reasonably constitutes "main content", do nothing.
- When reading mode is toggled on:
  - Left/up and right/down arrow keys iterate to the previous/next chunk respectively.
    - If at first chunk, reverse iteration is a no-op.
    - If at last chunk, forward iteration is a no-op.
    - No-op means current selection remains unchanged.
  - An overlay layer covers all content:
    - uses fixed positioning
    - has 100% viewport width and height
    - has a semi-translucent black background (e.g. #00000099 - exact opacity will need to be tuned)
    - pointer events for the overlay are completely disabled (thus the underlying page remains interactive via the mouse despite being covered by the overlay)
    - renders the active text selection in the middle of the overlay in white text.
    - uses a large, visually attractive typography style
    - constrains text width for readability
    - if available viewport width is limited, actual width used adapts accordingly, ensuring sufficient breathing space between text and container edges
    - within the inner text container, text remains left aligned, though the text container itself is centered on both axes within the overlay
    - there is a new "popover" web API that now has general availability in Chrome and would suit this use case perfectly; research accordingly. Avoid less-robust z-index based approaches if possible, as they may not behave properly when inserted into the DOM of certain websites.

> Only one feature is required for now. More will be introduced in due course. Make sure the plan accounts for future revisions and feature additions in a clean, maintainable way.

## Technical context

- You'll be working with a fresh, blank, 100% greenfield workspace.
- I've initialized an empty git repo and run `bun init` to create a starting environment. With this as your foundation, you have complete executive control to plan and implement a solution - there is no legacy code footprint to consider.
- Language is TypeScript. Environment is obviously Chrome (evergreen; latest); browser DOM.
- Any CLI-level JS/TS tooling will utilise the Bun runtime - do NOT use Node.js for anything unless something outside of your control forces you to use it.
- Any NPM packages to be used will be chosen and installed by you. Use the terminal and the `bun` CLI for this once implementation begins.

## Guidance specific to this task

- Focus on using the latest browser technologies and prefer to use modern NPM libraries that improve on approaches taken by more well known but older packages. Older NPM libraries are acceptable if you can justify why they're a better choice than newer alternatives.
- You are authorised and encouraged to search the web using your `fetch` tool in order to research the various domains of concern you identify while in planning mode. A list of starting points is provided below:
  - Searching for NPM packages: https://www.npmjs.com/search?q=foo+bar
  - MDN documentation search: https://developer.mozilla.org/en-US/search?q=foo+bar
  - Active TC39 proposals (current status): https://github.com/tc39/proposals
  - Chrome feature status: https://chromestatus.com/features?q=foo+bar
  - Chrome extension API docs: http://developer.chrome.com/docs/extensions/reference/api
  - Bun documentation: https://bun.com/docs.md
- Make sure you are not making decisions based on outdated information that has evolved since your knowledge cutoff date:
  - DON'T rely exclusively on your own innate knowledge of available web standards and NPM package choices.
  - DO search NPM to discover and research packages that seem relevant to your needs.
  - DO follow NPM package links to associated Github repos to gather more information and check project activity, whether or not the project seems "dead", whether the issues list is cause for concern, etc.
  - DO use your Github-specific tools to streamline access to Github-specific URLs.
  - DO follow web links as far as necessary to acquire the knowledge and answers you require.
  - DO have a goal before you begin browsing the web. The goal will keep you on track and will give you an anchor you can always use to determine whether or not your search is complete.
  - ALWAYS check your assumptions: If you think a particular browser or extension API, standard, convention, NPM package or otherwise is what you should use, you should still research, review and confirm.
  - DO capture relevant information and summaries from official documentation and other online resources within an appendix in your planning document.
- Note that when implementation begins, you'll be responsible for installing NPM packages yourself as needed. Use `bun pm` CLI commands for this. Review the online Bun documentation for details.

## Begin planning

Follow the steps outlined in the "Planning methodology" section. Proceed now to step 1.
