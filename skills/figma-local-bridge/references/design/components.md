# Components

Usage rules and typical specs for the components of a mobile product. **The project's design system wins** over every number here; use these values only when the DS has no answer or when building a new DS. Platform sources: Apple HIG and Material 3 (see [../sources.md](../sources.md)).

## Contents
1. Typical specs at a glance
2. Buttons
3. Text inputs and specialised inputs
4. Selection controls
5. Navigation: top bar, tab bar, tabs, segmented control, stepper
6. Lists and cards
7. Sheets, dialogs, menus
8. Feedback: toasts, banners, inline messages, badges
9. Status chips and tags
10. Empty, loading and error components
11. Data display: key-value rows, receipts, timelines, tables
12. Building components in Figma

## 1. Typical specs at a glance

| Component | iOS (pt) | Android / Material 3 (dp) | Notes |
|---|---|---|---|
| Touch target | 44 × 44 default (28 × 28 absolute minimum) | 48 × 48 | Visual can be smaller; hit area cannot. ~12 pt between bezeled controls, ~24 pt around icon-only ones |
| Screen side margin | 16 typical, 20 on larger widths | 16 compact, 24 medium+ | Keep one value per product |
| Navigation bar / top app bar | 44 inline; 96 with large title | Small 64; medium flexible 112; large flexible 120 | Back + title + ≤ 2–3 actions; title < ~15 characters |
| Tab bar / navigation bar | iOS 26+: floating glass capsule ~62, inset ~21; earlier: 49 + 34 home indicator | 64 (M3 Expressive; was 80), active indicator 56 × 32 | 3–5 destinations, labels on every tab |
| Buttons | App-defined; 44–56 tall is common; 1–2 prominent buttons per view | XS 32, S 40 (default), M 56, L 96, XL 136 | Full-width primary at the bottom on mobile; same size within a set |
| Icon button | 44 hit area | 40 container in a 48 target, icon 24 | Accessibility label required |
| Text field | 44–56 (app-defined) | ≥ 56 tall, ≥ 280 wide | Label above in most finance apps |
| List row | ≥ 44 | 1-line 56, 2-line 72, 3-line 88; padding 16 | Leading avatar 40, image 56, icons 24 |
| Chip | ~32 | 32, corner 8, icons 18 | |
| Switch | 51 × 31 | Track 52 × 32 | iOS: switches only inside list rows |
| Checkbox / radio | system | 18 / 20 inside a 40 state layer and 48 target | |
| Bottom sheet | System detents (medium ≈ half, large = full), grabber | Max width 640, top corners 28, handle 32 × 4 in a 48 target, scrim 32 % | One sheet at a time |
| Dialog / alert | Alert: title ≤ 2 lines, ≤ 3 buttons | 280–560 wide, padding 24, corner 28 | Only for consequential decisions |
| Snackbar / toast | (no system toast) | 48 (1 line) / 68 (2 lines), corner 4; 4 s short, 10 s long | One at a time, above the nav bar |
| FAB | — | Small 40, baseline 56, medium 80, large 96 | One per screen at most |
| Icon (UI) | SF Symbols scale with text; ~24 in bars | 24 | Inside a 44/48 hit area |

Values are from Apple HIG and Material 3 (Expressive) as of late 2026; several iOS bar heights are community measurements because Apple no longer publishes them. The project's DS wins.

## 2. Buttons

**Hierarchy:** one **primary** (filled, brand) per screen or section; **secondary** (outline or tonal) for the alternative; **tertiary** (text) for low-emphasis actions; **destructive** (danger colour, usually outline or text until the final confirm).

**Rules**
- Label = verb + object, ≤ 3 words where possible ("Tiếp tục", "Thanh toán 125.000 đ", "Gửi hồ sơ"). Use the same word for the same step across a flow ("Tiếp tục" everywhere, "Xong" at the end).
- Differentiate importance by style (filled, outline, text), not by size; buttons in one set share a size.
- Slow actions: spinner inside the button and optionally a progressive label ("Đang thanh toán…").
- Mobile primary actions: full width inside the screen margins, pinned to the bottom above the safe area; a secondary action below it (stacked) or as a text button.
- Two side-by-side buttons only when both are short and equal-ish; the primary on the right (follow the platform/DS).
- Minimum width ~ 64–88; padding 16–24 horizontal; icons 16–20 with an 8 gap.
- States: default, pressed, disabled, loading (spinner, label kept or replaced, width stable), focus (web).
- Don't disable a primary button without a visible reason; prefer validating on tap and showing what is missing.
- Never two primary buttons on one screen; never a link styled as a button or vice versa.
- Icon buttons: 24 icon, 44/48 hit area, accessibility label.
- Floating action button only for the single most common creation action on a screen (Android-first products).

## 3. Text inputs and specialised inputs

**Text field anatomy:** label (above, always visible) → input box (placeholder only as example) → helper text or error (below) → optional character counter, leading icon, trailing clear/visibility/info icon.

**Rules**
- One column; field width matches expected input length when not full width (e.g. a 6-digit code is not full width on tablet).
- States: default, focused (border/brand ring), filled, valid (optional check mark), error (danger border + icon + message), disabled, read-only (no box, plain value).
- Required vs optional: mark in the label, never only in a page note or the placeholder. Mark optional fields "(Không bắt buộc)"; if the DS marks required fields with *, do it on every required field. Keep optional fields rare; collapse rarely used ones behind a link.
- State the format before an error happens (hint), not only in the error.
- Sensitive inputs (card, PIN, OTP) sit in a visually distinct block with a lock/shield cue; users judge security visually.
- Keyboard type, autofill hints and input masks match the data ([interaction-and-motion.md](interaction-and-motion.md#5-keyboard-and-input)).

**Specialised inputs**
| Input | Pattern |
|---|---|
| **Amount** | Large number with the currency as a suffix outside the input, thousands grouping as typed, numeric keypad with no decimal key for VND, no "0" placeholder, balance/limits below, amount in words under the field (common in Vietnamese banking), quick-amount chips optional |
| **OTP / one-time code** | One numeric field (may be styled as N segments, usually 6) so OS autofill, paste and screen readers work; masked destination above, resend countdown below, error clears the code |
| **PIN** | Dots + custom keypad, biometric key on the keypad if enabled, "Quên mã PIN?" |
| **Phone** | Country code (+84) prefix, grouped digits, phone keypad |
| **Date** | Tap opens a date picker (sheet/wheel/calendar per platform), shown as dd/mm/yyyy; for birthdays allow typing or a year-first picker |
| **Select (many options)** | A field that opens a searchable list/sheet; selected value shown in the field |
| **Select (few options ≤ 5)** | Radio list or segmented control, all options visible |
| **Search** | Field with search icon, clear button, cancel (iOS); results below |
| **Address** | Province → district → ward pickers, then street; or autocomplete when available |
| **ID document / photo** | Upload tile with example image, camera/gallery choice, preview, retake, delete, progress |
| **Long text** | Multi-line, grows to ~5 lines then scrolls, character counter if limited |

## 4. Selection controls

| Control | Use for | Don't use for |
|---|---|---|
| **Checkbox** | Multiple independent choices; consent ("Tôi đồng ý…") | Mutually exclusive choices |
| **Radio** | One choice among 2–5 visible options | A single on/off setting |
| **Switch / toggle** | A setting that applies immediately (notifications on/off); on iOS inside a list row, the row text is its label | Choices inside a form that must be submitted |
| **Segmented control** | 2–5 mutually exclusive, closely related views or filters; equal widths; all text or all icons; noun labels | Navigation between unrelated sections (use tabs/tab bar), long labels, momentary actions |
| **Selectable card** | Choosing a plan/package with rich content per option | Simple text options |
| **Chips (choice/filter)** | Quick filters, tags, compact multi-select | Primary actions |
| **Slider** | Approximate value in a range (with value shown); always offer exact input for money | Precise amounts alone |
| **Stepper (+/−)** | Small integer quantities | Large ranges |

- Selected state = colour + a non-colour cue (check, filled radio, border weight).
- The whole row/card is tappable, not just the small control.
- Default selection only when one option is safe and most common; never pre-check consent or paid add-ons.

## 5. Navigation

- **Top bar:** back (or close in modal flows) on the left; title centred (iOS) or left (Android) per platform/DS; ≤ 2 trailing actions (icons with labels for accessibility); help/info icon here when it applies to the whole screen.
- **Large title** (iOS) on top-level screens; collapses to the standard bar on scroll.
- **Bottom tab bar:** 3–5 items, icon + label (single word if possible) on every tab, selected state filled/brand; badges only for critical counts; tabs keep their own navigation stack; tabs navigate, they never perform actions; never disable or hide a tab (explain an empty section instead). A dedicated search tab may sit at the trailing end on iOS 26+.
- **Tabs (in-page):** 2–5 peers of the same content type; label text, underline indicator; swipeable on Android; not for steps.
- **Segmented control:** see section 4.
- **Stepper / progress for flows:** "Bước 2/4" text plus a bar or dots; titles per step only if short; never clickable to skip ahead unless steps are independent.
- **Breadcrumbs:** web only, for deep hierarchies.

## 6. Lists and cards

**List item anatomy:** leading (icon/avatar/logo 24–40) → content (title, subtitle; up to 2–3 lines) → trailing (value, status chip, chevron, switch).
- Titles in the primary text colour; supporting lines smaller and secondary.
- Values (amounts) right-aligned with tabular figures.
- One primary tap target per row; secondary actions in a swipe or overflow menu.
- Group with section headers; inset grouped style (iOS) or full-bleed with dividers per DS.

**Cards** represent one object (a policy, a product, a transaction summary) or a group of related controls.
- Consistent padding (16) and internal spacing; one primary action per card at most (or the whole card is tappable).
- Product/plan cards: name, key benefit, price per period, a "Chi tiết" link, selection state.
- Policy cards: product + insurer logo, insured/asset, status chip, period, next payment; 1–2 actions (follow the product's rule for the number of actions).
- Don't put cards in cards; don't use cards for plain lists.

## 7. Sheets, dialogs, menus

| Surface | Use for | Rules |
|---|---|---|
| **Bottom sheet** | Quick, secondary tasks: choosing from options, short forms, details on demand | Grabber, title, content, actions at bottom; a visible Close button (never rely on swipe alone); system Back closes it; confirm before dismissing unsaved input; height by content or detents (medium ≈ half, large = full); not for main flows |
| **Sheet header (iOS)** | Single-step sheet | Cancel leading, Done trailing; multi-step: Back + Done (active only on the last step); never Cancel + Back + Done together |
| **Full-screen modal** | Long, self-contained tasks (a multi-step purchase inside a host app, camera) | Close (×) per platform, confirm before discarding input |
| **Dialog / alert** | Rare, consequential or irreversible decisions; critical errors that need a decision | Title says what happened or asks the specific question (never "Lỗi" or a bare code), ≤ 2 lines; body only if it adds the consequence; ≤ 3 buttons with verbs ("Hủy hợp đồng" / "Giữ hợp đồng"), not Yes/No; Cancel never the default; not for routine info or undoable deletions |
| **Action sheet (iOS)** | Choices tied to an action the user started (discard vs save draft) | Title fits one line; destructive option at the top, Cancel at the bottom; no scrolling |
| **Menu** | Actions on an object | Destructive action last, in danger colour, separated |
| **Tooltip / coach mark** | One-time explanation of a non-obvious control | One at a time, dismissible, points at the element |

- Background scrim dims content; focus moves into the surface; only one modal layer at a time (close the first sheet before opening another; no sheet over a dialog over a sheet).
- For the rarest, most severe actions (closing an account), require extra effort (typing a word) instead of a plain confirm.

## 8. Feedback

| Component | Use for | Rules |
|---|---|---|
| **Toast / snackbar** | Confirming a completed action ("Đã sao chép") | 1–2 lines, ~4 s (up to 10 s when it has an action), optional single action (Hoàn tác), bottom above navigation, one at a time, never for errors that need action |
| **Inline message** | Feedback tied to a field or section | Next to the element, icon + text |
| **Banner** | Page- or app-level status (offline, maintenance, action required) | Top of content, semantic colour, dismissible when not critical, one action max |
| **Badge** | Counts or "new" on icons/tabs | Number up to 99+, dot for "new"; don't badge everything |
| **Result screen** | Outcome of a transaction or submission | Icon/illustration, headline, key facts, next steps, primary + secondary action |

## 9. Status chips and tags

- Status chip: short text (1–2 words) + semantic colour (subtle bg, strong fg) + optional dot/icon. Same status, same chip everywhere.
- Statuses come from a closed list agreed with the business (e.g. for contracts: Hiệu lực / Hết hiệu lực / Đã hủy; for claims: Đã tiếp nhận / Đang xét duyệt / Cần bổ sung / Đã duyệt / Từ chối / Đã chi trả).
- Tags for categories or attributes (not states) use neutral or accent colours, never semantic ones.

## 10. Empty, loading and error components

- **Empty state:** illustration (optional, DS style), one-line title, one-line explanation, one action. Different copy for "nothing yet" vs "no results for this filter".
- **Skeleton:** blocks matching the real layout (text lines at the real line height, avatar circles), subtle shimmer or none (reduced motion).
- **Error state (section/screen):** icon, what happened, retry action; keep loaded content.
- **Offline:** banner + cached content; disable actions that need the network with a reason.

## 11. Data display

- **Key-value rows:** label left (secondary colour), value right (primary colour, tabular numbers); long values wrap under the label on narrow screens; copy button for IDs.
- **Totals:** separated by a divider, larger/bolder, with the currency.
- **Receipt block:** provider/brand, status, amount, date-time, reference (copyable), details list, share/save actions.
- **Timeline / status tracker:** vertical steps with icon/dot, title, date-time, short description; current step highlighted; future steps muted; a note for what the user must do.
- **Tables (tablet/web):** header row sticky, numeric columns right-aligned, zebra or dividers (not both), row actions at the end, sorting indicated.
- **Charts:** see [color.md](color.md#8-data-visualisation); label directly; show the exact number on tap.

## 12. Building components in Figma

- Auto layout everywhere; text with FILL width and HEIGHT auto-resize inside components so they survive long Vietnamese labels.
- Variants only for visual axes (Type, Size, State); TEXT/BOOLEAN/INSTANCE_SWAP properties for content and optional parts.
- Bind colours, spacing, radius to variables; text styles on every text layer.
- Hit area: for small controls, a transparent frame of 44/48 around the visual, inside the component.
- States as variants, demonstrated on the component's documentation board.
- Plugin API specifics (properties keys, `setProperties`, swapping, detaching): [../plugin-api-rules.md](../plugin-api-rules.md#8-components-and-instances).
