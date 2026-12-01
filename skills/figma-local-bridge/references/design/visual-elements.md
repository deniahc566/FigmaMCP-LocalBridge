# Icons, imagery, shape and elevation

The visual details that make a screen feel crafted and consistent.

## Contents
1. Iconography
2. Illustration
3. Photography and images
4. Logos and partner branding
5. Shape and corner radius
6. Elevation, borders and shadows
7. Dividers and grouping

## 1. Iconography

- **One icon set** per product (outline or filled, not mixed within a context), consistent stroke width (typically 1.5–2 px at 24 px), consistent corner style.
- **Sizes on a scale:** 16 (inline with small text), 20 (inline with body, list accessories), 24 (default UI icons, navigation), 32–48 (feature/category icons). Keep the icon inside a square frame of that size with internal padding so all icons have the same optical weight.
- **Filled vs outline** can indicate state (selected tab = filled, unselected = outline), following the platform. SF Symbols convention: outline in toolbars and lists, filled in tab bars, swipe actions and selected states; slash variants mean unavailable.
- **Meaning:** icons support labels; icon-only buttons only for universally known actions (back, close, search, more, share) and always have an accessibility label. Ambiguous icons get a text label.
- **Colour:** icons use text/icon tokens (primary, secondary, disabled, brand for active). Semantic icons (success check, warning triangle, error circle) use semantic colours.
- **In Figma:** icons are components (or instances from the DS icon library) swapped through an INSTANCE_SWAP property; imported as SVG; never built from rotated lines; never emoji. Recolour `currentColor` imports (they arrive black) or bind them to tokens.
- **Touch area:** a 24 px icon button still needs a 44/48 px hit area.

## 2. Illustration

- Use illustrations for empty states, onboarding, results (success/failure) and education, not on every screen.
- One style per product (line weight, palette from the DS, perspective, level of detail). Do not mix stock styles.
- Size: empty states ~120–200 px wide on mobile; result screens may be larger; never push the primary action below the fold.
- Mascots or characters (if the brand has one) appear where personality helps (chat, celebrations, onboarding) and stay out of serious moments (errors with money, claim rejections) unless the brand guideline says otherwise.
- Illustrations must not carry information that is not also in text.

## 3. Photography and images

- Use real, relevant images with consistent treatment (crop ratio, colour grading, radius).
- Common ratios: 16:9 banners, 4:3 or 3:2 cards, 1:1 avatars/thumbnails. Keep one ratio per component.
- Fill mode `FILL` with a sensible focal point; never stretch.
- Text over images needs a scrim or a solid area; test the busiest image.
- Provide alt text in annotations for meaningful images.
- Use upload tools for new images; reuse image hashes already in the file instead of duplicates.

## 4. Logos and partner branding

- Partner and provider logos (banks, insurers) at a consistent height in lists and cards (e.g. 20–24 px), in their official colours on light backgrounds or the official mono version on dark ones.
- Respect clear space; never stretch, recolour arbitrarily or add effects.
- When a product is offered by a provider inside another brand's app, show the provider clearly where the user commits (review, certificate) so users know who they contract with.

## 5. Shape and corner radius

- A radius scale from the DS (Material 3: 0, 4, 8, 12, 16, 20, 28, 32, 48, full). Use it by component role:
  - Small controls (chips, tags, checkboxes): small radius or full (pill).
  - Inputs and buttons: medium (8–12) or full, one choice for the product.
  - Cards: medium-large (12–16).
  - Sheets and dialogs: large (16–28) on the top corners for bottom sheets.
- **Nested radii:** inner radius = outer radius − padding, so curves stay concentric.
- Avoid mixing sharp and very round shapes in one component.

## 6. Elevation, borders and shadows

- Choose one elevation language and apply it everywhere:
  - **Flat + borders:** hairline borders (1 px, subtle neutral) for cards and inputs; shadows only for floating layers.
  - **Soft elevation:** low-alpha, layered shadows for cards; no borders on the same cards.
- Never stack border + strong shadow + tinted background on one element.
- Elevation levels (e.g. 0 page, 1 cards, 2 sticky bars and raised cards, 3 menus/popovers, 4 sheets/dialogs; Material 3 uses 0, 1, 3, 6, 8, 12 dp and shows most elevation as tonal surface colours rather than shadows). Higher layers cast softer, larger shadows.
- **Liquid Glass (iOS 26+)** is a layer for controls and navigation only (tab bars, toolbars, sheet controls), floating above content; never for content such as cards, list rows or backgrounds. Regular glass for text-heavy surfaces, clear glass only over rich media (with a ~35 % dimming layer over bright content). Custom elements inside bars use radii concentric with the bar. Products with their own design system decide whether to adopt it; follow the file.
- Shadows are neutral (not brand-tinted), soft (large blur, low opacity, small y-offset), and defined as effect styles.
- In dark mode, show elevation with lighter surfaces rather than shadows.
- Strokes inside auto layout: decide whether the stroke should take layout space; borders on full-width rows usually should not shift content.

## 7. Dividers and grouping

- Prefer whitespace for grouping; add dividers only for dense lists or where whitespace is not enough.
- List dividers inset to the text start (not under leading icons) in iOS-style lists; full-width between sections.
- Section separation by a background change (grouped lists) or a larger gap, not by both a gap and a heavy divider.
