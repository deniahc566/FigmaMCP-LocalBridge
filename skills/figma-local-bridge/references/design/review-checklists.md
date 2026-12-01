# Review checklists

Run these before reporting a design as done, and use them when the user asks for a review. Report only real findings, ranked by severity, each with the screen code, the problem, why it matters and a concrete fix.

## Contents
1. Severity scale and report format
2. Flow and UX review
3. Visual QA
4. Content review
5. Accessibility review
6. Design-system and file hygiene
7. Automated audit snippets (use_figma)
8. Handoff readiness

## 1. Severity scale and report format

| Severity | Meaning |
|---|---|
| **Critical** | Users cannot finish the task, could lose money or data, or a legal/compliance requirement is missed |
| **Major** | Users struggle, make errors or lose trust; clear accessibility failure |
| **Minor** | Inconsistency or friction that does not block |
| **Polish** | Visual detail |

Format per finding: `[Severity] P-03 Nhập thông tin — Problem. Why it matters. Fix.` End with the top 3 fixes by impact. A clean area gets no finding; never pad the list.

## 2. Flow and UX review

- [ ] The flow's goal is clear on its first screen; the user knows what they get and roughly how long it takes.
- [ ] Every screen has one main question/decision and one primary action.
- [ ] The user always knows where they are (title, step indicator) and can go back without losing data.
- [ ] Unhappy paths exist: validation errors, network failure, rejection, timeout, empty results, session expiry, permission denied.
- [ ] Irreversible actions are confirmed with the consequence; money actions show totals and fees before confirming.
- [ ] Defaults and prefill reduce typing; no field asks for something the system already knows.
- [ ] The result screen states outcome, key numbers, next steps and where to find it later.
- [ ] Offers and promotions do not block or slow the main task and are easy to decline.
- [ ] Platform conventions followed (navigation, back, sheets, keyboard types).
- [ ] Each of the 10 heuristics checked ([process-and-principles.md](process-and-principles.md#3-usability-heuristics)).

## 3. Visual QA

- [ ] One focal point per screen; blurred screenshot still shows the reading order.
- [ ] Spacing only from the scale; inner gaps smaller than outer gaps; screen margins consistent.
- [ ] Alignment: a consistent left edge/grid; no element off by a few pixels.
- [ ] Type: only DS text styles; hierarchy by size/weight/colour; no orphan lines in titles where avoidable; no clipped diacritics.
- [ ] Colour: only tokens; semantic colours used for meaning; no pure black on pure white unless the DS says so.
- [ ] Elevation: one language (borders for structure, shadows for floating layers); no stacked border + heavy shadow + tint.
- [ ] Icons: one set, consistent size and stroke, optically centred; no emoji as icons; no black `currentColor` leftovers.
- [ ] Images: correct crop, no stretching, consistent radius.
- [ ] Components consistent across screens (same header, same button sizes, same list rows).
- [ ] No overlaps, no text overflow, no truncated labels on buttons; long content tested.
- [ ] Safe areas respected (status bar, home indicator); sticky bottom actions not hidden by the keyboard.
- [ ] Nothing from the "looks generated" table ([process-and-principles.md](process-and-principles.md#6-anti-patterns-that-make-a-design-look-generated)).

## 4. Content review

- [ ] Real content everywhere; no Lorem, "Title", "Button", "John Doe"; realistic Vietnamese names and amounts.
- [ ] One term per concept; matches the product glossary; status names from the agreed set.
- [ ] Buttons are verbs that name the outcome; destructive buttons name the action.
- [ ] Errors say what happened and what to do; no codes alone; no blame.
- [ ] Formats consistent: money, dates, times, phone numbers, percentages ([content-and-ux-writing.md](content-and-ux-writing.md#4-numbers-money-dates-and-other-formats)).
- [ ] Sentence case; consistent address ("bạn" or "Quý khách"); consistent spelling style.
- [ ] Legal and consent text present where required, with plain-language summaries.

## 5. Accessibility review

- [ ] Text contrast ≥ 4.5:1 (≥ 3:1 for large text: 24 px, or 18.66 px bold); UI component boundaries, icons and focus indicators ≥ 3:1; ratios not rounded.
- [ ] Touch targets ≥ 44 × 44 pt (iOS) / 48 × 48 dp (Android), with enough spacing between adjacent targets.
- [ ] No meaning by colour alone (status chips have text, errors have an icon and message).
- [ ] Labels visible for every input; placeholders are not labels.
- [ ] Focus order and screen-reader labels annotated for custom components and icon-only buttons.
- [ ] Text can grow (Dynamic Type / font scale): containers wrap rather than clip; test at least 1 step larger.
- [ ] Motion has a reduced-motion alternative; nothing flashes.
- [ ] Details: [accessibility.md](accessibility.md).

## 6. Design-system and file hygiene

- [ ] Repeated elements are DS instances, not copies; nothing detached without a reason.
- [ ] No raw hex/px where tokens exist; text styles applied; effect styles for shadows.
- [ ] Layer names meaningful (no "Frame 123"); frames named with screen codes.
- [ ] Auto layout on containers with more than one child; no absolute positioning except overlays.
- [ ] No hidden leftovers, empty groups or off-canvas scraps; temporary/probe nodes removed.
- [ ] Old versions archived, not deleted; nothing outside the request changed.

## 7. Automated audit snippets (use_figma)

Run one read-only audit call on the wrapper/flow section, return compact results.

```js
const root = await figma.getNodeByIdAsync(ROOT_ID);
const all = root.findAll(() => true);
const out = {};
// Default layer names
out.defaultNames = all.filter((n) => /^(Frame|Rectangle|Group|Ellipse|Vector|Text|Line|Polygon|Star)( \d+)?$/.test(n.name)).map((n) => n.id).slice(0, 50);
// Containers without auto layout
out.noAutoLayout = root.findAllWithCriteria({ types: ['FRAME'] }).filter((f) => f.layoutMode === 'NONE' && f.children.length > 1).map((f) => f.id).slice(0, 50);
// Unbound solid fills (no variable, no style)
out.rawFills = all.filter((n) => 'fills' in n && Array.isArray(n.fills) && n.fills.some((p) => p.type === 'SOLID' && p.visible !== false && !p.boundVariables?.color) && !n.fillStyleId).map((n) => n.id).slice(0, 50);
// Text without a text style, missing fonts, collapsed text
const texts = root.findAllWithCriteria({ types: ['TEXT'] });
out.textNoStyle = texts.filter((t) => !t.textStyleId).map((t) => t.id).slice(0, 50);
out.missingFont = texts.filter((t) => t.hasMissingFont).map((t) => t.id);
out.collapsedText = texts.filter((t) => t.width < 4 || t.height > 2000).map((t) => t.id);
// Placeholder copy
out.placeholder = texts.filter((t) => /lorem|ipsum|john doe|^title$|^button$|^label$/i.test(t.characters)).map((t) => t.id);
// Small touch targets among instances that look interactive
out.smallTargets = root.findAllWithCriteria({ types: ['INSTANCE'] }).filter((i) => /button|icon|chip|tab|switch|checkbox|radio/i.test(i.name) && (i.width < 44 || i.height < 44)).map((i) => `${i.id} ${Math.round(i.width)}x${Math.round(i.height)}`).slice(0, 50);
return out;
```

Contrast check for a text-on-fill pair (colours as 0–1 RGB):
```js
const L = (c) => { const f = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
const ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
```

The small-target heuristic flags candidates only: an icon may sit inside a larger hit area. Check before reporting.

## 8. Handoff readiness

- [ ] Frames marked Ready for dev; work in progress clearly separated.
- [ ] Every screen state present; annotations for behaviour, data and business rules.
- [ ] Responsive rules stated (what stretches, min/max, truncation).
- [ ] Assets exportable (icons SVG, images at needed scales).
- [ ] Open questions listed separately from decisions.
- [ ] A short report: what was built (IDs), what was reused, raw values or assumptions left in, what is not done.
