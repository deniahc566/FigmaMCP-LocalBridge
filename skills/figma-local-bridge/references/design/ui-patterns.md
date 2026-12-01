# UI/UX pattern library

A catalogue of proven interface patterns: reusable answers to recurring design problems. Pick the pattern by the **problem**, not by how it looks, then build it from the project's design system. Each entry says when to use it, how it works, and what to avoid.

Related: component specs in [components.md](components.md); end-to-end flows (sign-in, payments, insurance, claims) in [patterns-and-flows.md](patterns-and-flows.md).

## Contents
0. Choosing between patterns (decision tables)
1. Navigation and wayfinding
2. Screen and content structure
3. Lists, collections and data display
4. Actions and commands
5. Input and forms
6. Selection and choice
7. Search, filter and sort
8. Feedback, status and system messages
9. Disclosure and overlays
10. Onboarding, guidance and help
11. Account, identity and security
12. Commerce, pricing and transactions
13. Trust and persuasion (ethical)
14. Personalization and engagement
15. AI features
16. Deceptive patterns: never use

## 0. Choosing between patterns

**Top-level navigation**

| Situation | Pattern |
|---|---|
| 3–5 destinations used often, mobile | Bottom tab bar |
| 2 destinations | Tabs or a segmented control on one screen, or a home with two entries; not a tab bar |
| 6+ destinations | Tab bar for the top 4 + "Thêm"/account hub; or a home hub of tiles |
| A launcher of many independent tasks (banking "utilities") | Hub and spoke: a grid of task tiles on home, each task a self-contained flow |
| Tablet/desktop with many sections | Navigation rail or sidebar |
| One linear task | No navigation: a wizard with back and close |

**Where to put additional content or a sub-task**

| Content / task | Pattern |
|---|---|
| A few extra lines related to an item | Inline expansion (accordion, "Xem thêm") |
| A hint about one control | Tooltip or info icon → short sheet |
| A quick secondary task or a choice from options | Bottom sheet |
| A decision the user must make before continuing (destructive, irreversible) | Dialog |
| Substantial content with its own back step (detail page) | Push a new screen |
| A self-contained multi-step task (buy, claim) | Full-screen modal flow with close |
| Desktop: details next to a list | Side panel / master-detail |

**Showing a collection**

| Items are… | Pattern |
|---|---|
| Text-first, scanned top to bottom (transactions, policies, settings) | List |
| Rich, heterogeneous objects with images or several actions (products, offers) | Cards |
| Compared on several attributes, many rows (tablet/web, back-office) | Table |
| Visual (photos, documents, templates) | Grid / gallery |
| Few options to compare in depth (2–4 plans) | Comparison table or side-by-side cards |

**Getting more items**

| Need | Pattern |
|---|---|
| Browsing a feed with no end goal | Infinite scroll (keep the position on back; no essential footer) |
| Browsing with control, footer needed | "Tải thêm" button |
| Finding a specific item, sharing a position, web/SEO | Numbered pagination |
| Time-ordered activity | Grouped by date + load more on scroll |

**Feedback by severity**

| Situation | Pattern |
|---|---|
| Field problem | Inline message under the field |
| Action succeeded | Toast/snackbar, or the visible state change alone |
| Something affects the whole screen or app (offline, maintenance) | Banner |
| The user must decide before continuing | Dialog |
| The task cannot continue (ineligible, service down) | Dedicated error screen with next steps |
| Long process finished | Result screen + notification |

**Preventing and recovering from mistakes**

| Situation | Pattern |
|---|---|
| A predictable input mistake | Prevent: constraints, pickers, masks, good defaults |
| A frequent, reversible action (archive, remove from list) | Act at once + Undo in a toast |
| A rare, irreversible or costly action (transfer, cancel policy, delete account) | Review screen and/or confirmation dialog naming the consequence |
| The rarest, most severe action | Extra effort: type a word or re-authenticate |

**Long data entry**

| Situation | Pattern |
|---|---|
| ≤ 6 short fields | One screen |
| Several groups of fields | One screen with section headers |
| Several steps that depend on each other | Wizard with step indicator + review |
| Complex or high-stakes questions, or branching | One question per screen |
| Many independent tasks over several sessions | Task list (hub) with statuses |

## 1. Navigation and wayfinding

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Bottom tab bar** | 3–5 peer top-level destinations | Icon + label per tab, current tab highlighted, each tab keeps its own stack | Actions in tabs, hiding/disabling tabs, more than 5 |
| **Hub and spoke** | Many independent tasks from one home | Home grid/list of task entries; each task returns to the hub | Deep chains between spokes |
| **Drill-down (nested navigation)** | Hierarchical content (list → detail → sub-detail) | Push screens, back returns, title shows the current level | More than 3–4 levels; losing scroll position on back |
| **Modal flow** | A self-contained task with an end | Opens over the current context, close (×) on the first step, back inside | Navigation to unrelated areas from inside the modal |
| **Wizard / stepper** | A linear task with dependent steps | "Bước 2/4", one topic per step, back keeps data, review at the end | Clickable steps that skip required input; too many tiny steps |
| **Step indicator** | Users need to know how long a flow is | Text "Bước 2/4" plus a bar or dots | Numbers that change mid-flow without explanation |
| **Segmented control / tabs** | Switching views of the same content | 2–5 segments, equal widths, short nouns | Using it as main navigation or for actions |
| **Navigation drawer** | Tablet/web, or many rarely used destinations | Side panel with grouped links | Main mobile navigation for ≤ 5 destinations (hides features) |
| **Breadcrumbs** | Deep hierarchies on web/desktop | Path of links above the title | Mobile apps |
| **Escape hatch** | Any deep or modal place | Always a visible way home/out (close, home tab) | Dead ends |
| **Deep link landing** | Users arrive from a notification, SMS or link | Open the exact screen, with a back path to its parent | Dumping users on home |
| **Sticky header / collapsing title** | Long screens | Large title collapses to a compact bar on scroll | Headers that take a third of the screen |
| **Jump to section / anchors** | Long single pages (benefits, terms) | Chips or an index that scrolls to sections | Replacing structure with one long wall |
| **Recently used / favourites** | Repeat tasks (saved recipients, frequent bills) | A short row at the top of the task's start screen | Showing more than ~5; mixing with suggestions without labels |

## 2. Screen and content structure

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Visual hierarchy / centre stage** | Every screen | One dominant element (amount, result, main card), clear secondary items | Everything the same weight |
| **Summary first (inverted pyramid)** | Detail and result screens | Key facts at the top, details below, actions last | Burying the status or amount |
| **Titled sections** | Screens with several groups | Section header + grouped content, consistent spacing | Boxing every section in a card |
| **Card** | One object or group of controls | Consistent padding, one primary action or the whole card tappable | Cards in cards; cards for plain lists |
| **Dashboard / overview** | A summary of several areas (home) | 3–6 key modules, each linking to its detail; most important top-left | Showing every metric; decorative charts |
| **Master–detail** | Tablet/web lists with details | List on the left, detail on the right; on phones becomes drill-down | Two panes on phones |
| **Feed** | Ongoing, time-ordered content | Newest first, consistent item layout, pull to refresh | Mixing ads with content without labels |
| **Accordion / collapsible sections** | Many optional sections where users need one or two | Headers always visible, one tap to expand, state remembered | Hiding essential info; nesting accordions |
| **Carousel** | A few peer items to browse (offers) | Partial next item visible, page indicator, manual control | Essential content in later slides; auto-advance without pause |
| **Sticky bottom action bar** | Screens with a primary action | Primary (and secondary) button pinned above the safe area | Covering content without padding; with a tab bar at the same time |
| **Responsive disclosure** | Content that adapts to width | Single column on phones, more columns/panes on wide screens | Stretched mobile layouts on tablets |
| **Empty-state-as-structure** | First use of a section | Shows what will appear and how to start | Blank areas |

## 3. Lists, collections and data display

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **List with leading, content, trailing** | Most collections | Identity first, key value right, status chip, chevron when navigating | Several tap targets per row |
| **Grouped list** | Lists that fall into sections (by date, type) | Sticky section headers ("Hôm nay", "Tháng 11/2026") | Groups of one item |
| **Swipe actions** | Frequent row actions on mobile | Reveal 1–3 actions; destructive at the far end with undo | The only way to reach an action |
| **Multi-select and bulk actions** | Acting on many items | Long press or "Chọn" mode, checkboxes, action bar with count | Bulk destructive actions without confirmation |
| **Key-value list** | Details of one object | Label left (secondary), value right (primary), copy button for IDs | Long values squeezed instead of wrapping |
| **Summary card with totals** | Money breakdowns | Lines + divider + bold total with currency | Totals that do not add up visibly |
| **Status timeline / tracker** | Multi-stage processes (claims, orders) | Steps with dates, current highlighted, next step and wait | Backend codes; no dates |
| **Sortable / comparable table** | Tablet/web data | Sticky header, numeric columns right-aligned, sort indicator | Tables on narrow phones |
| **Comparison table** | Choosing between 2–5 options | Options as columns, attributes as rows, sticky header, "show differences" | Checkmarks without row labels |
| **Chart + exact value** | Trends and proportions | Direct labels, tap to see the exact number, accessible summary text | Charts with no numbers; 3D or decorative charts |
| **Badges and counters** | New or pending items | Count on icon/tab, dot for "new", cleared when seen | Badging everything; badges that never clear |
| **Skeleton list** | Loading a collection | Placeholder rows matching the layout | Spinners in the middle of an empty page |
| **Pull to refresh** | Live lists on mobile | Pull gesture + indicator; also a visible refresh where needed | Being the only refresh option on web |

## 4. Actions and commands

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Primary action** | Every screen with a main task | One prominent button, verb label, bottom on mobile | Two primary buttons; generic "OK" |
| **Button group (primary + alternatives)** | A main choice with alternatives | Primary filled, secondary outline/text, same size | Equal weight for unequal choices |
| **Floating action button** | One dominant creation action (Android-first) | Bottom right, one per screen | Several FABs; FAB for secondary actions |
| **Overflow / more menu** | Secondary actions on a screen or item | "⋯" in the header or row; destructive last | Hiding the primary action there |
| **Context menu / long press** | Shortcuts on items | Long press opens a menu; same actions reachable elsewhere | The only path to an action |
| **Inline edit** | Small edits of a value in place | Tap → editable field → save/cancel | Editing that loses data on blur without saving |
| **Undo** | Reversible actions | Act immediately, toast with "Hoàn tác" for ~5–10 s | Undo for actions that cannot actually be reversed |
| **Confirmation** | Rare, irreversible, costly actions | Dialog/review naming the action and consequence | Confirming everything (trains users to tap through) |
| **Cancelable process** | Long operations | A cancel control while running, with what is kept | Cancel that leaves things half done without saying so |
| **Preview** | Seeing the result before committing (document, receipt, image crop) | Read-only preview with edit and confirm | Previews that differ from the final output |
| **Copy / share** | IDs, account numbers, receipts | Copy icon with "Đã sao chép" toast; share sheet | Copying formatted text with spaces where a raw value is needed |
| **Shortcuts / quick actions** | Expert or repeat use | Home quick actions, saved templates, recent | Shortcuts that replace the discoverable path |

## 5. Input and forms

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Labels above fields** | All forms | Visible label, hint below label, error below field | Placeholder-only labels |
| **Good / smart defaults** | A value most users choose | Preselect the common, safe option; show it | Defaulting to paid add-ons or consent |
| **Prefill** | The system knows the value | Fill from profile, previous answers, the host app | Asking twice in one process |
| **Forgiving format** | Phone, ID, amounts, dates | Accept spaces, dots, dashes, pasted text; normalize | Rejecting valid input because of formatting |
| **Input mask / structured format** | Fixed formats (card, phone, ID) | Format while typing, grouped digits | Masks that block editing or paste |
| **Input hints / example** | Unfamiliar formats | "Ví dụ: 27/03/1990" under the label | Hints that disappear when typing |
| **Autocomplete** | Long lists or known values (address, bank, occupation) | Suggestions after 1–2 characters, keyboard selectable | Autocorrect on names and IDs |
| **Inline validation** | Formats that can be checked | On leaving the field (or when a fixed length is reached); clears when fixed | Errors while the user is still typing |
| **Error summary** | Long forms with several errors on submit | List at the top linking to each field, focus moved there | Summary without inline messages |
| **One thing per page** | Complex or high-stakes questions | The question as the title, one input, "Tiếp tục" | Splitting trivial fields across pages |
| **Wizard** | Dependent steps | Step indicator, back keeps data, review at the end | Hidden step count |
| **Check answers (review)** | Before any submission that matters | Grouped answers with "Sửa" links that return here | Submitting without a review for money/legal actions |
| **Save draft / resume** | Long or multi-session forms | Autosave, "Tiếp tục hồ sơ đang làm" entry | Losing data on back or timeout |
| **Conditional fields** | Follow-up questions | Reveal fields only when an answer needs them, directly below | Revealing far away from the trigger |
| **Password reveal** | Passwords and PINs on mobile | Eye toggle; strength meter when creating | Confirm-password fields where reveal suffices |
| **File and photo upload** | Documents, IDs, claims | Requirements first, camera/gallery, preview, retake, progress | Unknown limits until an error |
| **Amount entry** | Money | Large number, currency suffix, grouping, limits, amount in words | Decimal keys for VND; "0" placeholder |

## 6. Selection and choice

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Radio list** | One of 2–5 visible options | Whole row tappable, selected state with dot + colour | A dropdown for 2–3 options |
| **Selectable cards** | One of a few rich options (plans, packages) | Card with key facts, selected border + check | Too much text per card |
| **Checkbox list** | Several independent options; consent | Whole row tappable; unchecked by default for consent | Checkboxes for exclusive choices |
| **Switch** | Settings that apply immediately | Row label + switch, feedback on change | Inside forms that need submit |
| **Chips (choice/filter)** | Quick filters, tags, compact multi-select | Horizontal wrap or scroll, selected state | Chips as primary actions |
| **Picker sheet / searchable list** | Many options (provinces, banks) | Field opens a sheet with search and recent | Long native dropdowns without search |
| **Date picker** | Near dates, schedules | Calendar or wheel per platform; typing allowed for birth dates | Calendar for birth dates far in the past |
| **Stepper (+/−)** | Small quantities | Value between buttons, limits disable the button | Large ranges |
| **Slider with exact input** | Approximate ranges (coverage amount) | Slider + editable value + min/max labels | Slider alone for precise money |
| **Recommended option** | Users struggle to choose | One option tagged "Phổ biến"/"Đề xuất" with the reason | Fake recommendations, pre-selected paid upgrades |

## 7. Search, filter and sort

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Search field** | Large collections or many features | Top of the list it searches; clear button; cancel on iOS | Search for 10 items |
| **Suggestions and recent searches** | Repeated or predictable queries | Show on focus; suggestions while typing; remove individual recents | Suggestions that hide results |
| **Scoped search** | Several content types | Scope chips (Tất cả, Hợp đồng, Giao dịch) | Separate search boxes per type |
| **Faceted filters** | Many items with attributes | Filter sheet grouped by facet, live result count on apply, applied filters as removable chips | Filters that return zero results without warning |
| **Sort control** | Ordering matters | One control showing the current sort; sensible default | Sorting that resets on back |
| **No-results recovery** | Empty search/filter results | Show the query, suggest fixes, offer to clear filters | "Không có kết quả" alone |
| **Highlight matches** | Text results | Bold the matched part | Highlighting that breaks readability |
| **Search as navigation** | Apps with many features (banking) | Search across features ("chuyển tiền", "bảo hiểm") with direct entry | Search that only finds content, not actions |

## 8. Feedback, status and system messages

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Pressed state / immediate feedback** | Every tap | Visible within 100 ms | No response to taps |
| **Inline message** | Feedback tied to a field or block | Icon + text next to the element | Toasts for field errors |
| **Toast / snackbar** | Confirming a completed action | Short, bottom, one optional action, auto-dismiss | Errors that need action; stacks of toasts |
| **Banner** | Screen- or app-wide state | Top of content, semantic colour, dismiss if not critical | Several banners at once |
| **Determinate progress** | Known-length operations (upload) | Bar with percentage or steps | Fake progress |
| **Indeterminate progress** | Short unknown waits | Spinner, in place | Blocking the whole screen for a background refresh |
| **Skeleton screen** | Loading content with known layout | Matching placeholders | Layout jumps when content arrives |
| **Optimistic UI** | Low-risk actions | Update immediately, roll back with a message on failure | Money or irreversible actions |
| **Result screen** | End of a transaction or submission | Outcome, key facts, reference, next steps, actions | A toast for a payment result |
| **Status chip** | State of an object | Short text + semantic colour (+ icon) | Colour without text |
| **Notification / inbox** | Events while the user is away | Event + next step, deep link, grouped inbox | Marketing disguised as status |
| **Offline indicator** | No connection | Non-blocking banner, cached content, queued actions | Losing input |
| **Error screen** | The task cannot continue | Plain explanation, next step, contact, keeps data | Error codes alone |

## 9. Disclosure and overlays

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Progressive disclosure** | Advanced or rare options | Show the common path; reveal more on demand, ≤ 2 levels | Hiding things most users need |
| **"Xem thêm" / expandable text** | Long descriptions | 2–3 lines, then expand in place | Truncating key facts |
| **Bottom sheet** | Quick secondary tasks, choices, details | Grabber, title, close button, actions at bottom | Main flows; stacked sheets |
| **Dialog** | Decisions that block | Title = question, body = consequence, verb buttons | Routine information; marketing |
| **Popover / tooltip** | Short help for one control | Anchored, dismissible | Essential information only in a tooltip |
| **Info sheet** | Explaining a term or rule | Info icon opens a short sheet with plain language | Long legal text without a summary |
| **Full-screen modal** | Self-contained multi-step tasks | Close with discard confirmation | Using it for small choices |
| **Coach mark** | One non-obvious feature at the moment of use | One at a time, points at the element, dismissible | Tours of the whole app |

## 10. Onboarding, guidance and help

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Learn by doing / contextual onboarding** | Most apps | Teach at the moment of need (empty states, coach marks) | Front-loaded tours |
| **Short intro** | The value is not obvious | ≤ 3 skippable screens, one benefit each, real product visuals | Long carousels before sign-up |
| **Lazy registration** | Users can explore before committing | Let users browse plans, get a quote, then sign in to buy | Login walls before any value |
| **Permission priming** | Before an OS permission prompt | Explain the benefit at the moment of need; "Để sau" | Asking for all permissions at launch |
| **Setup checklist / task list** | Multi-step setup (KYC, profile) | Tasks with statuses and progress | Blocking the whole app until complete (unless required) |
| **Sample / demo content** | Empty products where the value needs showing | Clearly labelled examples | Sample data that looks like real data |
| **Inline help** | Questions at specific points | Hint text, info icons, examples | A help centre as the only help |
| **Contact and escalation** | Users stuck in money/claims matters | Visible hotline/chat in the same place across screens | Hiding human contact |
| **What's new** | Major changes | One short sheet after update, dismissible | Showing it every launch |

## 11. Account, identity and security

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Passwordless / OTP sign-in** | Phone-based products | Phone → one OTP field with autofill → done | Separate boxes that break autofill |
| **Biometric sign-in** | Returning users on capable devices | OS prompt, method named on the button, PIN fallback | Biometrics as the only method |
| **Step-up authentication** | Sensitive actions (large transfers, changing PIN) | Ask for extra verification only at that moment, explain why | Asking for maximum security for every action |
| **Session timeout warning** | Sessions that expire | Warn with time to extend; return to the same place | Silent logout that loses data |
| **Masked data with reveal** | Account numbers, balances | "•••• 1234", eye toggle to reveal | Masking values users must check before confirming |
| **Device and session management** | Security settings | List of signed-in devices with sign-out | Hidden security settings |
| **Privacy and consent centre** | Personal data | Per-purpose toggles, history, withdraw as easily as given | Bundled consent; pre-ticked boxes |
| **Account deletion** | Products with in-app sign-up | Findable in settings, consequences, timing, confirmation | Deactivation disguised as deletion |

## 12. Commerce, pricing and transactions

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Pricing table / plan cards** | Choosing a plan | Price per period, key differences, one recommendation with a reason | Hidden conditions; fake anchors |
| **Transparent price breakdown** | Any payment | Items, fees, discounts, total before confirm | Fees revealed at the end |
| **Quote first** | Insurance and loans | A price from a few inputs before asking for everything | Long forms before any price |
| **Saved payment methods** | Repeat payments | Default to last used, change in a sheet | Saving cards without consent |
| **Review → confirm → receipt** | Money movements and purchases | See [patterns-and-flows.md](patterns-and-flows.md#8-review--confirm--result) | Skipping the review |
| **Receipt** | After payment | Reference, amount, time, parties, share/save | Receipts only by email |
| **Order / claim tracking** | Multi-stage fulfilment | Timeline, next step, expected wait, notifications | No dates, backend statuses |
| **Subscription management** | Recurring products | Next charge, amount, change plan, cancel in the app | Cancellation only by phone |
| **Free trial / first month free** | Trials | Trial amount, regular price and start date shown up front, reminder before charging | Silent conversion to paid |
| **Promo code** | Discounts | Collapsed "Nhập mã ưu đãi" link, applied result shown in the total | A prominent empty code field that sends users hunting |

## 13. Trust and persuasion (ethical)

Persuasion helps users act on their own goals; it never exploits them.

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Social proof** | Choosing among options | Real, verifiable numbers ("Hơn 120.000 khách hàng đã tham gia") or ratings | Invented numbers, fake reviews |
| **Ratings and reviews** | Products and services | Average + count + recent reviews, both good and bad | Showing only 5-star reviews |
| **Authority and credentials** | Regulated products | Licensed provider name, partner logos, certifications where users commit | Logos without a real relationship |
| **Reassurance at the point of anxiety** | Before payment, data entry | One line next to the action ("Thông tin được mã hóa và bảo mật") | Security badges everywhere |
| **Commitment in small steps** | Long flows | Start with an easy question, show progress | Hiding the total effort |
| **Reciprocity** | Building trust | Give value first (a free quote, useful content) | Value that requires sign-up to see |
| **Reminders** | Time-bound obligations (renewal, payment due) | Timely, specific, with a direct action | Daily nagging |
| **Honest scarcity / deadlines** | Real limits (offer ends on a date) | State the real date or quantity | Countdown timers that reset; fake "only 2 left" |

## 14. Personalization and engagement

| Pattern | Use when | How | Avoid |
|---|---|---|---|
| **Personalized home** | Products with varied users | Show the user's products, due actions and relevant offers first | Personalization users cannot understand or reset |
| **Recommendations** | Suggesting products | Say why ("Vì bạn có xe máy…"), easy to dismiss | Recommending after the user declined in the same session |
| **Progress and goals** | Savings, completion of profile | Progress bar with the next step | Guilt-driven gamification |
| **Streaks and rewards** | Habit products (rarely finance) | Real, simple rewards | Mechanics that push risky financial behaviour |
| **Preferences** | Notifications, language, display | Settings with immediate effect and current value shown | Defaults that maximize notifications |

## 15. AI features

Patterns for AI assistants and generated content (taxonomy after *Shape of AI*):

| Group | Patterns | Key rules |
|---|---|---|
| **Wayfinders** (getting started) | Initial entry point, suggestions (3–5 contextual prompts), templates, example gallery, nudges at the moment of need | Never an empty AI box on an empty state; suggestions tied to context |
| **Inputs** | Open input (chat), structured prompts ("madlibs"), auto-fill, inline actions on a selection, regenerate | Show what the AI can and cannot do; keep the user's input |
| **Tuners** | Attachments, connectors (data sources), filters, model or mode choice | Make sources and scope visible |
| **Governors** (control) | Action plan before acting, stop/pause controls, citations, verification before committing, branches, cost estimates | Human confirmation before the AI acts on money or data |
| **Trust builders** | Caveats, disclosure that content is AI-generated, consent for recording, data ownership settings, memory controls | Label AI clearly; never present AI output as a human's |
| **Identifiers** | Name, avatar, colour, icon, personality | Consistent identity; do not overpromise human competence; keep a mascot out of serious moments |

- In finance and insurance, an assistant explains and guides; actions that move money, change contracts or submit claims go through the normal review and confirm screens.
- Always offer a path to a human for complaints, claims disputes and anything the AI cannot resolve.

## 16. Deceptive patterns: never use

These erode trust, cause complaints, and several are illegal (consent rules in Vietnam from 2026, consumer protection law elsewhere).

| Pattern | What it is | Do instead |
|---|---|---|
| **Confirmshaming** | Guilt copy on the decline option ("Không, tôi không cần được bảo vệ") | Neutral "Để sau" / "Không, cảm ơn" |
| **Preselection** | Pre-ticked add-ons, insurance or consent | Unchecked by default |
| **Sneak into basket** | Adding items or add-ons the user did not choose | Explicit opt-in with the price |
| **Hidden costs** | Fees appearing only at the last step | Full price from the start |
| **Forced continuity** | Free trial converting silently, no reminder | Clear terms, reminder before charging, easy cancel |
| **Roach motel / obstruction** | Easy to sign up, hard to cancel or delete | Cancel and delete in the app, as easy as signing up |
| **Fake urgency / scarcity** | Resetting timers, invented stock levels | Real deadlines only |
| **Disguised ads** | Ads styled as content or status messages | Label promotions clearly |
| **Trick questions** | Double negatives, confusing checkbox wording | Plain, positive wording |
| **Nagging** | Repeated prompts after a decline | Respect the decline for the session or longer |
| **Bundled consent** | One checkbox for terms, data processing and marketing | One checkbox per purpose |
| **Visual interference** | Decline options made tiny or low contrast | Equal visual weight for accept and decline when consent is asked |

## Sources

- Jenifer Tidwell, Charles Brewer, Aynne Valencia, *Designing Interfaces* (3rd ed., O'Reilly, 2020): navigation, layout, lists, actions and forms patterns.
- https://ui-patterns.com/patterns : community pattern library (problem / solution / usage).
- Nielsen Norman Group articles cited in [../sources.md](../sources.md) (progressive disclosure, confirmation dialogs, bottom sheets, comparison tables, status trackers, error messages, empty states).
- GOV.UK Design System patterns (one thing per page, check answers, task lists, confirmation pages).
- Apple HIG and Material 3 component and pattern guidance.
- *Shape of AI* (https://www.shapeof.ai): AI interaction pattern taxonomy.
- https://www.deceptive.design : catalogue of deceptive patterns.
