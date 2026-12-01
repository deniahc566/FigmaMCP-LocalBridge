# Design systems in Figma

How to use, extend, or build a design system (DS) so screens stay consistent and code can follow. Plugin API details for variables, styles and components are in [../plugin-api-rules.md](../plugin-api-rules.md).

## Contents
1. Using an existing design system
2. Token architecture
3. Styles
4. Component design (API, variants, properties)
5. Component inventory for a mobile finance app
6. Documentation boards
7. Extending and governing
8. Building a DS from a brand guideline or an existing app

## 1. Using an existing design system

- **Find before you make:** search the file and libraries (`search_design_system`) for the component, the token and the style before creating anything. Priority: local component → library component → new.
- **Use instances, keep them attached.** Configure them through variants and properties (`setProperties`), not by editing inner layers.
- **Bind tokens** (variables) for every colour, spacing, radius and size the DS defines; apply text and effect styles.
- **When something is missing:** first check whether a combination of existing components works; if not, build the new element from DS tokens, name it as a candidate (`_Candidate/…` or on a "Proposals" board), and report it as a DS gap instead of silently inventing a variant.
- **Brand vs semantic colours:** a brand colour (e.g. a red logo colour) is not automatically the error colour. Use semantic tokens (`danger`, `success`, `warning`) for meaning, brand tokens for identity, and keep them distinct when the brand colour resembles a status colour.

## 2. Token architecture

Three layers, each referencing the one below:

| Layer | Examples | Used by |
|---|---|---|
| **Primitive** | `color/red/500 = #E0312B`, `space/4 = 16`, `radius/3 = 12` | Only by semantic tokens; hidden from pickers (scopes `[]`) |
| **Semantic** | `color/bg/surface`, `color/text/secondary`, `color/border/subtle`, `color/action/primary`, `color/feedback/danger`, `space/inset/md`, `radius/control` | Screens and components |
| **Component** (optional) | `button/primary/bg`, `card/radius`, `input/height` | Only that component; add when components need to diverge from semantics |

- **Collections and modes:** colour semantics in one collection with modes (Light/Dark, or Brand A/Brand B); spacing/radius/typography numbers in their own collections. Mode limits depend on the Figma plan; split collections when needed.
- **Naming:** lowercase, slash-separated, from general to specific (`color/text/primary`). Names describe use, not value (`text/secondary`, not `gray-600`).
- **Scopes:** set them so colour tokens appear only in fill/stroke pickers, spacing only in gap/padding, radius only in corner radius.
- **Code syntax:** set the WEB (and iOS/Android if used) code name, so Dev Mode shows `var(--color-text-secondary)`.
- **Descriptions:** one line on when to use the token.

Typical semantic colour set: background (canvas, surface, surface-raised, overlay), text (primary, secondary, tertiary, disabled, inverse, link), border (subtle, default, strong, focus), action (primary bg/fg, secondary, tertiary, destructive), feedback (success, warning, danger, info: each with bg, fg, border), brand accents.

## 3. Styles

- **Text styles** for every type role (see [typography.md](typography.md)): name by role and size (`Title/L`, `Body/M`, `Body/M Strong`, `Label/S`), not by font. Bind font size/line height to variables when the DS uses them.
- **Effect styles** for elevation levels (`Elevation/1`…`/3`) and focus rings.
- **Grid styles** for layout grids per breakpoint/device.
- Paint styles only where the DS predates variables; prefer variables.

## 4. Component design

- **API first:** list the variants (visual axes) and properties (content and toggles) before drawing.
  - Variants: `Type` (Primary, Secondary, Tertiary, Destructive), `Size` (L, M, S), `State` (Default, Pressed, Disabled, Loading; plus Hover/Focus for web).
  - Properties: TEXT for labels, BOOLEAN for optional parts (icon left, badge), INSTANCE_SWAP for icons, SLOT-like nested instances for flexible content.
- **Keep the matrix small:** if variants exceed ~30 combinations, split into separate components (e.g. `Button` and `IconButton`).
- **Auto layout inside every component**, sized to survive long text (HUG width with min/max, or FILL), padding and gaps bound to tokens.
- **States are designed, not implied:** pressed, focused, disabled, loading, error, selected, read-only.
- **Naming:** `Button`, `Input/Text field`, `List/Item`; private building blocks prefixed `_`; variant values in plain words.
- **Descriptions and links:** what it is for, when not to use it, link to code.
- **Test instance:** place each component in a sample layout with long and short content before publishing.

## 5. Component inventory for a mobile finance app

Foundations: colour, type, spacing, radius, elevation, iconography, illustration, motion.

Components (minimum): status bar (device), top bar / navigation header, bottom tab bar, buttons (primary, secondary, tertiary, destructive, icon), text field, amount field, OTP input, PIN pad, dropdown/select (sheet-based), date picker, checkbox, radio, switch, segmented control, chips (filter, choice, status), list item (with variants: navigation, value, toggle, selectable), card (product, policy, transaction), section header, divider, banner (info/warning/error), toast/snackbar, dialog, bottom sheet, action sheet/menu, stepper/progress, tabs, search field, empty state, loading skeleton, avatar, badge, tag, tooltip/coach mark, receipt block, key-value row, timeline/status tracker, document upload tile, rating, carousel indicator.

## 6. Documentation boards

One board per foundation and per component group, in a consistent frame:
- Title, one-paragraph purpose, anatomy (labelled parts), variants grid, states, sizes, spacing specs, do/don't examples (side by side, labelled), accessibility notes (contrast, target size, labels), content guidelines, related components.
- Boards numbered (`00 Overview`, `01 Colour`, `02 Typography` …) and laid out in a grid on the DS page.

## 7. Extending and governing

- Changes to a published component affect every instance: check usages (`getInstancesAsync`) before changing structure; prefer additive changes (new variant/property) over breaking ones.
- Never detach DS instances in product screens to "fix" them; fix the component or request a variant.
- Keep a DS changelog (date, change, reason, impact).
- When two products share a DS with different brands, use modes, not copies.

## 8. Building a DS from a brand guideline or an existing app

1. Inventory: collect colours, type, spacing, radius, shadows, icons and components actually used (from screenshots, the app, or the guideline PDF).
2. Normalize: merge near-duplicates into scales (e.g. 11 greys → a 10-step ramp; 17 spacing values → a 4/8 scale), and note what was merged.
3. Primitives → semantics → styles → components, in that order; build the documentation boards as you go.
4. Rebuild 2–3 real screens from the new DS to prove it covers the product; list gaps.
5. Report decisions and open conflicts (where the source contradicted itself) to the user.
