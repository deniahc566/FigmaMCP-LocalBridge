# Accessibility

Design so people with low vision, colour blindness, motor limits, cognitive load or screen readers can finish the task. Accessibility decisions are cheapest in design; most cannot be fixed in code alone.

## Contents
1. Perceivable: contrast, colour, text size
2. Operable: targets, gestures, focus
3. Understandable: language, errors, consistency
4. Screen readers: what to annotate
5. Motion and time
6. Authentication and forms (WCAG 2.2 additions)
7. Testing in Figma

## 1. Perceivable

- **Contrast:** text ≥ 4.5:1; large text (≥ 24 px regular or ≥ 18.66 px bold) ≥ 3:1 (ratios are not rounded: 4.49:1 fails); meaningful non-text elements (input borders, icons that carry meaning, focus rings, selected-state indicators, chart lines) ≥ 3:1 against adjacent colours. AAA targets (7:1 / 4.5:1) for long reading where the DS allows.
- **Never colour alone:** pair colour with text, an icon, a pattern or position (error = red + icon + message; selected = colour + check; chart series = colour + label).
- **Text size:** body ≥ 16 px web / 17 pt iOS default / 14–16 sp Android; nothing below ~11–12 px. Line height ~1.4–1.5 for body.
- **Scaling:** text must grow (iOS Dynamic Type, Android font scale, browser zoom to 200 %) without clipping: containers wrap, rows grow in height, nothing has a fixed height around text. Design at least one key screen at a larger text size to check.
- **Reflow (web):** content works at 320 CSS px wide without horizontal scrolling.
- **Text spacing (web):** layouts survive users setting line height to 1.5×, paragraph spacing 2×, letter spacing 0.12× and word spacing 0.16× the font size.
- **Images of text:** avoid; use live text.

## 2. Operable

- **Target size:** 44 × 44 pt (iOS default; 28 × 28 pt is Apple's absolute minimum) / 48 × 48 dp (Android); WCAG 2.2 AA minimum 24 × 24 CSS px (or spacing so 24 px circles do not overlap), AAA 44 × 44. Bigger for primary actions, for use on the move and for older users. The visual can be smaller if the hit area is not; annotate hit areas for small icons.
- **Spacing between targets:** at least 8 px between adjacent tappable elements; destructive targets away from frequent ones.
- **Thumb reach:** primary actions in the lower part of the screen on phones; avoid important controls in the top corners of large phones.
- **Gestures:** every gesture-only action (swipe to delete, long press, pinch) has a visible alternative (a button or menu). No path-based or multi-finger gesture as the only way.
- **Focus (web/tablet with keyboard):** visible focus indicator on every interactive element (≥ 2 px, ≥ 3:1 contrast), logical focus order, nothing hidden behind sticky headers/footers when focused.
- **No traps:** sheets and dialogs can be closed with a visible close action, back gesture, and Esc on web.

## 3. Understandable

- Plain language, short sentences, one term per concept ([content-and-ux-writing.md](content-and-ux-writing.md)).
- Consistent navigation and component behaviour across screens.
- **Errors:** identified in text next to the field, with how to fix; on submit, move focus to the first error and summarize when there are several.
- **Labels and instructions** visible before input, not only as placeholders.
- **Prevent errors** on legal, financial and data-deleting actions: the submission is reversible, checked (a review step), or confirmed (WCAG 3.3.4).
- **Predictable:** focusing or changing a field never triggers navigation or submission by itself (except an OTP auto-submit that the user expects).

## 4. Screen readers: what to annotate

For custom components and anything ambiguous, annotate:
- **Name:** the accessible label (icon buttons: "Đóng", "Sao chép mã giao dịch"; images: alt text or "decorative").
- **Role:** button, link, heading (with level), tab, switch, checkbox, adjustable (slider/stepper), image.
- **State and value:** selected, expanded/collapsed, checked, disabled, current step "Bước 2 trên 4", progress value.
- **Grouping:** which elements are read as one (a list row = "Bảo hiểm Sức khỏe, Hiệu lực, 125.000 đồng mỗi tháng").
- **Reading/focus order** where the visual order is not obvious (multi-column cards, overlays).
- **Announcements:** what is announced after an action (toast text, error summary, "Đã sao chép").
- Amounts and dates written so they read well ("125.000 đồng", "1 tháng 12 năm 2026" when the format would be read badly).

## 5. Motion and time

- Respect reduced motion: replace movement-heavy transitions (parallax, zoom, large slides) with fades or none.
- Nothing flashes more than 3 times per second.
- Auto-advancing carousels pause on interaction and offer controls; avoid them for essential content.
- **Time limits** (OTP, sessions, held prices): show the remaining time, warn before expiry with at least 20 s to extend (or let users turn the limit off or extend it), keep entered data after expiry.
- **Auto-moving content** lasting more than 5 s (promo carousels, tickers) can be paused, stopped or hidden.

## 6. Authentication and forms (WCAG 2.2 additions)

- **Redundant entry:** do not ask for the same information twice in one process; prefill or offer "same as above".
- **Accessible authentication:** no cognitive tests (remembering, transcribing, puzzles) as the only way to sign in; allow paste and password managers, OTP autofill, biometrics.
- **Consistent help:** if help (hotline, chat) exists across pages, keep it in the same place.
- **Focus not obscured:** a focused element is not hidden under sticky headers, bottom bars or the keyboard.
- **Dragging movements:** anything done by dragging (sliders, reordering) also works with taps.

## 7. Testing in Figma

- Run the contrast and target-size checks in [review-checklists.md](review-checklists.md#7-automated-audit-snippets-use_figma).
- Make a larger-text variant of the densest screen (body +2–4 px) and check wrapping.
- View the screen in greyscale (a temporary saturation-0 effect on a duplicate) to check that meaning survives without colour.
- Check focus order and labels by writing them into annotations; if you cannot name an element, users of screen readers cannot either.
