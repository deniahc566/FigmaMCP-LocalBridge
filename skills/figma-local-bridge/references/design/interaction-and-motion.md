# Interaction, feedback and motion

How interfaces respond. Specs for individual controls are in [components.md](components.md).

## Contents
1. Response times and feedback
2. Interactive states
3. Loading
4. Gestures
5. Keyboard and input
6. Motion principles
7. Durations and easing
8. Haptics
9. Prototyping motion in Figma

## 1. Response times and feedback

| Delay | Users perceive | Design |
|---|---|---|
| < 100 ms | Instant | Pressed state only |
| 0.1–1 s | Slight delay, flow kept | Pressed state, then result; no spinner needed |
| 1–10 s | Waiting | Looping spinner or skeleton; disable re-submission; say what is happening for longer waits |
| > 10 s | Attention lost | Percent-done or step progress with an estimate; let the user leave and notify when done |

- Every tap gets visible feedback (pressed state) immediately.
- Every action ends with a visible result: a state change, a toast, a new screen, or an inline message.
- **Optimistic UI** for low-risk actions (favourite, mark read): update immediately, roll back with a message if it fails. Never for money or irreversible actions.

## 2. Interactive states

Every interactive component has designed states:

| State | Mobile | Web/desktop |
|---|---|---|
| Default | ✓ | ✓ |
| Pressed / active | ✓ | ✓ |
| Hover | — | ✓ |
| Focus (keyboard) | tablets/keyboards | ✓ |
| Selected / checked | ✓ | ✓ |
| Disabled | ✓ | ✓ |
| Loading (in-button spinner) | ✓ | ✓ |
| Error (inputs) | ✓ | ✓ |
| Read-only | ✓ | ✓ |

- Disabled controls look inactive but remain legible; prefer enabled buttons that explain what is missing over disabled buttons with no explanation, unless the missing input is obvious.
- Loading inside a button keeps the button's width and label space (spinner replaces or precedes the label) and blocks repeat taps.

## 3. Loading

- **Skeletons** for content with a known layout (lists, cards, detail pages); match the real layout so nothing jumps.
- **Spinners** for short, unknown waits and in-button actions.
- **Progress bars** for uploads, downloads and multi-stage processes, with percentage or step text.
- **Pull to refresh** on live lists; a top loading indicator, not a blocking overlay.
- Keep already-loaded content visible while refreshing; show partial results when possible.
- Never block the whole screen for a background refresh.

## 4. Gestures

- Platform-standard gestures only: tap, long press (secondary actions, with a visible alternative), swipe on list rows (with menu alternative), pull to refresh, swipe back (iOS edge swipe), swipe down to dismiss sheets, pinch to zoom on images and documents.
- Do not override system gestures (screen edges, home indicator area).
- Swipe actions: destructive action at the far end, revealed with a clear label, with undo or confirmation.

## 5. Keyboard and input

- Use the keyboard type that matches the field: numeric for amounts, OTP and IDs; phone pad; email; URL.
- Return key label matches the action ("Tiếp", "Xong", "Tìm").
- When the keyboard opens, the focused field and the primary action stay visible (scroll or lift the button above the keyboard).
- Autofill: name, phone, email, address and one-time codes from the OS.
- Input masks format as the user types (grouping digits, inserting separators) without blocking paste or editing in the middle.

## 6. Motion principles

- **Purpose:** motion explains change (where something came from or went), guides attention, or gives feedback. If it does none of these, remove it.
- **Continuity:** elements that persist between screens move rather than disappear; containers expand into their detail.
- **Direction:** forward navigation moves content left (push), back moves right; sheets come from the bottom and leave downward; dialogs fade/scale in place.
- **Subtlety:** small distances, short durations, no bounce in finance flows; celebrations (success) can be slightly richer but short and skippable.
- **Animate transform and opacity**, not layout properties that cause reflow.
- **Reduced motion:** a defined alternative (cross-fade or none) for every transition.
- Nothing loops, auto-plays or pulses for attention except a genuine live indicator.

## 7. Durations and easing

| Motion | Duration | Easing |
|---|---|---|
| Pressed/hover state, toggles, small fades | 100–150 ms | ease-out / standard |
| Small elements entering (tooltip, chip, toast, icon swap) | 150–200 ms | ease-out (decelerate) |
| Elements leaving | ~20–30 % shorter than entering | ease-in (accelerate) |
| Sheets, dialogs, expanding cards | 250–350 ms | emphasized / decelerate on enter |
| Full-screen transitions, long travel | 300–400 ms (enter ~400, exit ~200) | platform default |
| Anything routine | avoid ≥ 500 ms: it feels like a drag | — |
| Staggered children | stagger 20–40 ms, total ≤ 400 ms | — |

- Larger distance or larger element → slightly longer duration; tiny changes → shorter.
- Frequently repeated interactions get shorter, subtler motion; never make people wait for an animation before they can act.
- Never linear easing for movement; never ease-in for elements entering.
- Prefer the platform's native transitions (iOS spring-based push and sheet; Material motion tokens) over custom curves, so the design matches what developers get by default.
- Material reference: durations short 50–200, medium 250–400, long 450–600 ms; emphasized decelerate `cubic-bezier(0.05, 0.7, 0.1, 1)` to enter, emphasized accelerate `cubic-bezier(0.3, 0, 0.8, 0.15)` to exit, standard `cubic-bezier(0.2, 0, 0, 1)`. M3 Expressive springs: use the standard scheme (no visible bounce) for finance flows; the expressive scheme only for brand moments. Colour and opacity never overshoot.
- **Reduced motion (Apple):** replace slides with cross-fades, remove bounce, no zoom/scale or depth changes, no animating into or out of blur; motion is never the only carrier of information.

## 8. Haptics

- Use sparingly and consistently: success (light notification) after a completed payment, warning/error after a failed critical action, selection ticks for pickers and toggles.
- Never haptics on every tap or on scroll.

## 9. Prototyping motion in Figma

- Smart Animate between frames with matching layer names for continuity; Dissolve for state changes; Move In/Push for navigation; overlays for sheets with "Move in from bottom" and a dimmed background.
- Use the durations above; Figma's "Gentle"/"Quick" springs approximate native feel; avoid "Bouncy" in finance flows.
- Annotate motion that cannot be prototyped (haptics, keyboard behaviour, real loading times).
