# Layout and spacing

How to size, grid and space screens so they feel calm and work on every device. The project's design system and the file's existing frames win over the defaults here.

## Contents
1. Device frames
2. Safe areas and system bars
3. Grids and margins
4. Spacing scale
5. Screen anatomy (mobile)
6. Visual hierarchy and alignment
7. Density and scrolling
8. Responsive behaviour (tablet and web)
9. Auto layout recipes

## 1. Device frames

- **Use the frame size the file already uses.** Consistency across a flow matters more than the newest device.
- New files: design at a common mid-size phone width and test the smallest and largest.

| Purpose | Logical size (pt/dp) |
|---|---|
| Small iPhone (SE class) | 375 × 667 |
| iPhone 13 / 14 / 16e | 390 × 844 |
| iPhone 15 / 16 | 393 × 852 |
| iPhone 16 Pro, 17, 17 Pro (current standard) | 402 × 874 |
| iPhone Air | 420 × 912 |
| iPhone 16 Plus | 430 × 932 |
| iPhone 16 / 17 Pro Max | 440 × 956 |
| Common Android phones | 360–412 wide (e.g. 360 × 800, 412 × 915) |
| Tablet portrait | 768 × 1024 / 820 × 1180 |
| Desktop web | 1440 × 1024 (content max width ~1200–1280) |

A practical choice for new iOS-first work: design at 393 or 402, check 375/390 for the narrowest and 440 for the largest. Android window classes: compact < 600 dp (all phones in portrait), medium 600–839, expanded 840–1199, large 1200–1599, extra-large ≥ 1600.

- Long screens: extend the frame height to the full content (or show scroll with a fixed-height frame and a clipped scroll area); never shrink text to fit.
- Check the narrowest supported width (360 or 375): nothing truncates that matters, buttons still fit.

## 2. Safe areas and system bars

- Keep interactive content out of the status bar area (top) and the home indicator area (bottom 34 pt on Face ID iPhones; Android gesture bar ≈ 16–24 dp).
- iPhone 16 Pro / 17 family: status bar 54 pt, top safe area 62 pt, bottom 34 pt (iPhone Air: top 68). Older notch models have smaller top insets (≈ 47–59). Use the device frame's status bar component rather than guessing.
- Sticky bottom bars (primary button, tab bar) sit above the bottom safe area; their background extends into it.
- **iOS 26+ (Liquid Glass):** the tab bar is a floating capsule (~62 pt tall, inset ~21 pt from the sides and bottom) and bars use glass over content with a scroll edge effect instead of opaque backgrounds. Let content and full-bleed backgrounds run under bars; keep text and controls clear of them. Products with their own design system may keep an opaque bar; follow the file.
- Full-bleed images and colours may extend under system bars; text and controls may not.

## 3. Grids and margins

- **Mobile:** a 4-column grid with 16 pt margins and 16 gutters is a good default (or 20–24 margins for a more spacious style). Most mobile layouts are a single column of full-width blocks; the grid matters for cards side by side and alignment.
- **Tablet:** 8–12 columns, margins 24–32.
- **Web:** 12 columns, gutters 24, content max width ~1200–1280, centred.
- Keep the same side margin on every screen of a product; content inside cards uses the card padding.
- Baseline grid (4) for text: line heights in multiples of 4 keep vertical rhythm.

## 4. Spacing scale

Use a 4-based scale; most products use: **4, 8, 12, 16, 20, 24, 32, 40, 48, 64**.

| Use | Typical value |
|---|---|
| Icon ↔ label, label ↔ helper text | 4–8 |
| Between related lines (title ↔ subtitle) | 4 |
| Between fields in a form | 16–20 |
| Inside cards and list rows (padding) | 12–16 |
| Between cards / list groups | 12–16 |
| Between sections | 24–32 |
| Screen top content gap below the header | 16–24 |
| Above a sticky bottom action | 16 + safe area |

- **Proximity rule:** spacing inside a group < spacing between groups (e.g. 8 inside, 24 between).
- Bind gaps and padding to spacing variables; never one-off values (13, 22, 37).

## 5. Screen anatomy (mobile)

From top to bottom:
1. Status bar (system).
2. Top bar: back/close, title, ≤ 2 actions.
3. Optional context strip: step indicator, the object being acted on (product name, amount), a segmented control or tabs.
4. Content: the focal element first (amount, status, key decision), then supporting content in order of the user's decisions.
5. Sticky bottom area: primary action (+ secondary) or the tab bar on top-level screens, never both stacked.
6. Home indicator (system).

The focal element is usually in the upper third; the primary action in the bottom thumb zone.

## 6. Visual hierarchy and alignment

- **One focal point** per screen; a few secondary elements; everything else quiet. As a budget: about 2 large elements, no more than 3 type sizes and 3 contrast levels per view.
- Build hierarchy with size, weight and position first, colour second.
- **Left alignment** for content and forms; centred only for short symmetric blocks (empty states, result screens, sign-in hero).
- Align to edges and to each other: text in list rows starts at the same x; icons share a column; values share a right edge.
- **Scan patterns:** users scan the left edge and the first words; put the distinguishing word first in titles and list items.
- **Whitespace is structure:** prefer space over lines and boxes to group.
- **Squint/blur test:** blur the screenshot; the order of importance must still be clear.

## 7. Density and scrolling

- Consumer finance apps: comfortable density (rows 56–72, generous section gaps). Expert/back-office tools: denser (rows 40–48), but never below target sizes.
- Put essential actions and information above the fold on the smallest phone; it is fine to scroll for details.
- Long forms: steps or sections with headers rather than one endless scroll.
- Sticky headers and bottom actions shrink the usable area; keep them compact.
- Horizontal scrolling only for carousels of peers (cards, chips) with a visible partial next item; never for essential content.

## 8. Responsive behaviour

- Define for each container whether it **fills** (stretches with the screen), **hugs** (fits its content) or is **fixed**, and min/max widths.
- Text blocks have a max line length on wide screens (~60–75 characters) and wrap; never scale font size with screen width.
- Tablet/desktop: use the space for two panes (list + detail) or a centred column with max width, not stretched mobile layouts.
- Images keep their aspect ratio; crops defined per breakpoint if needed.

## 9. Auto layout recipes

| Pattern | Auto layout |
|---|---|
| Screen | Vertical, padding = margins, gap = section spacing, width FIXED (device), height HUG (long) or FIXED + clipped scroll frame |
| Section | Vertical, gap 8–16, width FILL |
| Card | Vertical, padding 16, gap 8–12, width FILL, radius token, fill token |
| List row | Horizontal, padding 12–16 × 16, gap 12, counter-axis CENTER, leading fixed, content FILL, trailing HUG |
| Key-value row | Horizontal, SPACE_BETWEEN, label HUG (or FILL with wrap), value HUG right-aligned |
| Button row (stacked) | Vertical, gap 8–12, buttons width FILL |
| Sticky bottom bar | Vertical, padding 16 top + safe area bottom, background surface + top border/shadow |
| Chip group | Horizontal, wrap, gap 8, counter-axis spacing 8 |

Order of operations and Plugin API details: [../plugin-api-rules.md](../plugin-api-rules.md#6-auto-layout).
