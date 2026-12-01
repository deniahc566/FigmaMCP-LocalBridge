# Colour

Colour carries brand, hierarchy and meaning. Use it deliberately and always through tokens ([design-systems.md](design-systems.md#2-token-architecture)).

## Contents
1. Roles
2. Proportions and hierarchy
3. Neutrals
4. Semantic (status) colours
5. Interaction states
6. Contrast
7. Dark mode and brand modes
8. Data visualisation
9. Common mistakes

## 1. Roles

| Role | Use | Notes |
|---|---|---|
| **Brand / primary** | Primary actions, selected states, key highlights, brand moments | One primary hue; tints/shades for states |
| **Neutrals** | Backgrounds, surfaces, text, borders, dividers, icons | 80–90 % of every screen |
| **Semantic** | Success, warning, danger/error, info | Meaning only; never decoration |
| **Accent** (optional) | Secondary emphasis, illustrations, categories | Sparingly; must not look like a status |
| **Overlay / scrim** | Dims content behind sheets and dialogs | Neutral black at ~32 % (Material) to 50 %, or the DS value |

## 2. Proportions and hierarchy

- Roughly 60 / 30 / 10: dominant neutral surface, secondary neutral/brand-tinted areas, a small amount of accent for the things that matter (primary button, key number, selection).
- **One primary colour action per screen.** If everything is brand-coloured, nothing stands out.
- Emphasis order: size and weight first, then contrast, then colour. Colour alone is the weakest and least accessible signal.
- Tinted backgrounds (brand at 5–10 %) for highlighted cards or selected rows; avoid full-saturation backgrounds behind long text.

## 3. Neutrals

- A ramp of 10–12 steps sharing one temperature (slightly cool or slightly warm), from the canvas background to the darkest text.
- Typical use: canvas (lightest), surface (white or near-white), subtle fill (step 1–2), border subtle (step 2–3), border default (step 3–4), text tertiary/disabled (step 5–6), text secondary (step 7), text primary (step 9–10).
- Prefer near-black text (e.g. a very dark grey with the ramp's hue) over pure #000, and slightly off-white canvases where the DS allows.
- Borders and dividers come from the same ramp; never a random grey.

## 4. Semantic colours

| Meaning | Typical hue | Each needs |
|---|---|---|
| Success / positive | Green | Foreground (text/icon), background (subtle fill), border |
| Warning / attention | Amber / orange | Same; amber text needs a darker shade for contrast |
| Danger / error / negative | Red | Same |
| Info / neutral notice | Blue | Same |

- Meaning is always doubled with text and/or an icon (a chip that says "Đã hủy", an error with an icon and message).
- **Brand colour that resembles a status colour** (a red or green brand): keep a separate semantic token whose shade differs enough from the brand to read as a status, and do not use the brand colour for errors or the error colour for promotions.
- **Money conventions:** in many markets green = gain/incoming, red = loss/outgoing (Vietnamese stock apps also use green up / red down, with purple/cyan for ceiling/floor prices). Some markets invert this (red = up in Chinese stock charts); follow the product's market, keep it consistent, and always add a sign (+/−) so colour is not the only cue.
- Status chips: subtle background + strong foreground of the same hue (e.g. green-50 bg, green-700 text), plus a dot or icon.

## 5. Interaction states

- **Pressed / hover / focus:** overlay the base colour with a state layer (a darker or lighter tint) rather than inventing new colours; the DS defines the percentages (Material uses hover 8 %, focus 10 %, pressed 10 %, dragged 16 %).
- **Disabled:** reduced contrast (content at 38 % and container at 10–12 % opacity in Material; a disabled token in most DSs). Disabled controls should still be readable and the reason for disabling should be clear from context.
- **Liquid Glass (iOS 26+):** glass has no colour of its own; tint the background of the single primary action only, keep bar symbols and text monochrome, and give every custom colour light, dark and increased-contrast variants so glass can adapt.
- **Selected:** brand tint background + brand-coloured indicator (check, border, or bar), not colour alone.
- **Focus ring:** a visible ring (2 px, contrasting with both the component and the background) for keyboard/switch access on web and tablets.

## 6. Contrast

- Text: ≥ 4.5:1 against its background; large text (≥ 24 px regular or ≥ 18.66 px bold) ≥ 3:1. Ratios are not rounded: 4.49:1 fails.
- Non-text UI (input borders that identify the field, icons that carry meaning, focus indicators, chart lines) ≥ 3:1 against adjacent colours.
- Placeholder text that carries information must meet 4.5:1; decorative placeholder may be lighter but then must not be the only label.
- Text on images: add a scrim or place text on a solid area; check the worst part of the image.
- Check every pair, including white text on brand buttons in all states, semantic foregrounds on their subtle backgrounds, and disabled states (exempt from contrast rules, but still legible).
- Compute, do not eyeball (formula in [review-checklists.md](review-checklists.md#7-automated-audit-snippets-use_figma)).

## 7. Dark mode and brand modes

- Built as a mode of the same semantic tokens, never as separate screens with different hex values.
- Dark surfaces are dark greys, not pure black (except true-black OLED themes by choice); elevation shows as lighter surfaces rather than shadows.
- Desaturate and lighten brand and semantic colours for dark backgrounds so they keep contrast without vibrating.
- Test every component in both modes; images and illustrations may need dark variants.
- Multi-brand products (white-label for several partners): one semantic token set, one mode per brand; components never reference brand primitives directly.

## 8. Data visualisation

- Categorical palettes with distinguishable hues that still differ in lightness (check for colour-blind safety); 6–8 categories max, then group "Khác".
- Sequential (one hue, light → dark) for magnitude; diverging (two hues around a neutral midpoint) for above/below a target.
- Label data directly where possible instead of relying on a legend; never encode meaning only by hue.

## 9. Common mistakes

- Using the brand colour for every icon, title and border.
- A second, competing saturated colour for decoration.
- Grey text on coloured backgrounds with low contrast.
- Semantic red for promotions, or brand red for errors without distinction.
- Shadows tinted with brand colour, glows, gradients on buttons (unless the brand defines them).
- New one-off hex values instead of tokens.
