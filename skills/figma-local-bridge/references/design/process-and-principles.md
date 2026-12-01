# Design process and principles

How a senior product designer works on a request, and the principles behind every decision in the other guideline files. Read this first when the task is "design X", not "change property Y".

## Contents
1. The process, step by step
2. What "done" means per deliverable
3. Usability heuristics
4. Perception and cognition principles
5. Decision rules when principles conflict
6. Anti-patterns that make a design look generated

## 1. The process

Do the steps in order. Skipping 1–3 is the main reason designs look generic or solve the wrong problem.

1. **Understand the job.**
   - Who uses this screen, in what situation (on the move, at a counter, after a notification), and what they want to finish.
   - The business goal (sell, retain, reduce support calls, comply) and its constraint (regulation, partner rules, existing app).
   - Write it as one line: *"A [user] who [situation] needs to [task] so that [outcome]."* If you cannot, ask.
2. **Study what exists before inventing.**
   - The file: existing screens, the design system, naming, sizes, tone. New work must look like it belongs.
   - The platform: iOS / Android / web conventions for the same task (see [components.md](components.md), [patterns-and-flows.md](patterns-and-flows.md)).
   - Comparable products: how do 2–3 well-known apps solve the same task? Note what users already expect.
3. **Map the flow before drawing screens.**
   - Entry points (where users come from), the happy path, decision points, exits, and every unhappy path (validation error, network error, timeout, rejection, empty result, no permission).
   - One screen = one main question or one main decision. Count screens: fewer is better only when each stays simple.
   - Write screen codes and names now (`P-01 Choose plan`, `P-02 Enter details` …); they become frame names.
4. **Structure each screen (wireframe-level).**
   - The single most important element, the primary action, secondary actions, supporting information, navigation.
   - Order content by the user's decision sequence, not by the database schema.
   - Decide what is visible by default (what most people need most often) and what is disclosed on demand (progressive disclosure, at most 2 levels; the control that reveals more says what it reveals).
5. **Apply the visual system.**
   - Components from the design system first; tokens for every colour, spacing, radius, type style.
   - Hierarchy from size, weight, colour and space; one focal point per screen.
6. **Design every state.** Default, loading, empty, error, success, disabled, long content, first-time vs returning, permission denied, offline. A flow is not designed until its unhappy paths are.
7. **Write the real content.** Real labels, real numbers in the right format, real error messages ([content-and-ux-writing.md](content-and-ux-writing.md)). Copy length changes layout; never finish with placeholder text.
8. **Connect and annotate.** Lay screens out as a flow with arrows and trigger labels, add notes for behaviour the canvas cannot show ([flows-documentation-handoff.md](flows-documentation-handoff.md)).
9. **Review.** Run [review-checklists.md](review-checklists.md): heuristics, visual QA, accessibility, content, handoff. Fix, screenshot, stop.

Ask the user when there is a real fork you cannot settle from the brief, the file or the platform (a business rule, a legal requirement, two valid flows with different trade-offs). Present the options with a recommendation. Record assumptions you made instead of asking, and list them in the report.

## 2. What "done" means

| Deliverable | Done when |
|---|---|
| **One screen** | Uses DS components and tokens; one primary action; all states the screen can be in; real content; passes the visual QA and accessibility checks; named and placed in its flow |
| **A flow** | Entry, happy path, every error/empty/edge branch; screens in reading order with arrows and trigger labels; consistent header, back behaviour and step indicator; a summary note of business rules and assumptions |
| **A component** | Variants for real visual axes, properties for text/booleans/swaps, all interactive states, auto layout that survives long text, tokens bound, description and usage notes, one example instance |
| **A design system** | Token layers (primitive → semantic → component), text and effect styles, core components with states, documentation boards, and a sample screen built only from it |
| **A redesign** | The old version kept (archived page or section) for comparison; the reason for each change noted; nothing the user did not ask to change has changed |
| **A design review** | Findings ranked by severity with the screen, the problem, why it matters and a concrete fix; no invented problems |

## 3. Usability heuristics

Use these as the vocabulary for reviews and as checks while designing (Nielsen's 10, with what each means on a mobile finance screen).

1. **Visibility of system status.** Every action gets feedback within ~100 ms (pressed state), progress for anything over ~1 s, and a clear result. Show where the user is in a multi-step flow (step "2/4" or a stepper).
2. **Match with the real world.** The user's words, not internal ones ("Số tiền bảo hiểm", not "SI"); familiar order (date, amount, recipient); real-world metaphors only when they help.
3. **User control and freedom.** Back is always possible and safe; drafts survive interruptions; destructive actions can be undone or are confirmed; an easy exit from every flow.
4. **Consistency and standards.** Same component, same meaning, same place across the flow; platform conventions for navigation and controls; one term per concept.
5. **Error prevention.** Constrain input (pickers, masks, sensible defaults), confirm irreversible actions with the consequence spelled out, disable impossible options with a reason.
6. **Recognition rather than recall.** Show options instead of asking users to remember them; repeat key values on the review screen; keep the context (product, amount) visible during long tasks.
7. **Flexibility and efficiency.** Shortcuts for repeat users (saved recipients, last plan, autofill, biometrics) that do not complicate the first-time path.
8. **Aesthetic and minimalist design.** Every element competes for attention. Remove what does not help the current decision; move explanations to a help sheet.
9. **Help users recognize, diagnose and recover from errors.** Say what happened, why (if useful), and what to do next, next to where it happened, without blaming.
10. **Help and documentation.** Contextual help where the question arises (an info icon opening a short sheet), not a manual.

## 4. Perception and cognition principles

- **Proximity:** items close together read as a group. The gap inside a group must be clearly smaller than the gap between groups.
- **Similarity:** things that look alike are assumed to behave alike. Never style a non-interactive label like a link or a button.
- **Common region:** a card or background groups content; use it for objects (a policy, a transaction), not for every block.
- **Figure/ground and focal point:** one element per screen is visibly the most important (the amount, the result, the primary action). Blur a screenshot: the reading order must still be obvious.
- **Alignment:** a strong left edge (or a grid) makes a screen calm. Centre only short, symmetric content (empty states, result screens).
- **Fitts's law:** frequent and primary targets are large and within thumb reach (bottom of the screen on mobile); dangerous targets are away from frequent ones.
- **Hick's law:** decision time grows with the number of unfamiliar, equally likely choices. 2–4 options per decision; group or progressively disclose the rest; recommend one when users struggle. It does not forbid long lists that are well ordered, scannable or searchable (countries, banks).
- **Cognitive load / chunking:** break long inputs into chunks (card number in groups of 4, phone as 0912 345 678), long forms into steps, long text into scannable blocks. "7±2" is a caution, not a menu limit (menus rely on recognition); working memory is closer to 4 chunks, so give people external memory: repeat entered values, show comparisons side by side, keep the context visible.
- **Serial position and peak-end:** users remember the start and the end. Make the first screen clear and the final confirmation/receipt reassuring.
- **Jakob's law:** users spend most of their time in other apps; follow the patterns they already know unless you have a measured reason not to.
- **Aesthetic-usability effect:** polished visuals make users more tolerant, but never hide usability problems in reviews.
- **Tesler's law (conservation of complexity):** some complexity cannot be removed, only moved. Move it to the system (defaults, calculations, prefill), not to the user.
- **Trust:** in finance, clarity is trust. Show totals, fees, the counterparty, what happens next, and how to get help, before the user commits.

## 5. Decision rules when principles conflict

1. Correctness and safety (money, legal consent, data) beat speed and beauty.
2. The user's task beats the business's wish to promote something; promotion goes where it does not block the task (after the primary action, in an empty slot, dismissible).
3. Platform convention beats novelty, unless the brand system already defines the pattern.
4. The existing design system beats your preference; deviate only with a stated reason and propose the DS change.
5. Fewer, clearer steps beat fewer screens with crowded content.
6. Explicit beats clever: a visible label beats an icon alone; a word beats a colour alone.
7. When two options are both reasonable, pick the one that is cheaper to build and easier to change, and say so.

## 6. Anti-patterns that make a design look generated

| Sign | Do instead |
|---|---|
| Gradients and glows everywhere | Flat colour from tokens; gradient only where the brand defines one |
| Emoji as icons | One consistent icon set, same stroke and size |
| Identical card grids, everything centred | A list or table aligned left, one dominant block |
| Hero banners and slogans on task screens | The task's title and primary action; marketing goes elsewhere |
| "Lorem ipsum", "John Doe", round fake numbers | Realistic local names, real formats, plausible amounts (e.g. 1.250.000 đ, not 1.000.000 đ everywhere) |
| Border + heavy shadow + tinted background on one card | One elevation language: hairline borders for structure, shadows only for things that float |
| Every element the same visual weight | A clear scale: one big, a few medium, the rest small and quiet |
| Pure black on pure white | Tuned neutrals from the palette |
| Decorative motion, bounces, loops | Short purposeful transitions; respect reduced motion |
| Random spacing values (13, 22, 37 px) | The spacing scale only |
| A wall of explanation text on the screen | One line of help, details in a sheet or help page |
| Every possible option shown at once | The common path visible, the rest disclosed |
