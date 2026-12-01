# Typography

Type carries most of the interface. A small, consistent scale with clear roles beats many sizes.

## Contents
1. Choosing fonts
2. A type scale for mobile apps
3. Platform reference scales
4. Hierarchy techniques
5. Line height, length and spacing
6. Numbers and money
7. Vietnamese text
8. Truncation and wrapping
9. Text styles in Figma

## 1. Choosing fonts

- **Use the product font** from the design system or brand guideline; never default to Inter or the system font because it is convenient. Look up exact style names in the file (`listAvailableFontsAsync`) before building.
- If you must choose: one family (two at most: a display family for large headings and a text family for UI), with Regular, Medium and Semibold/Bold, full Vietnamese support, tabular figures, and a large x-height for small sizes.
- System fonts (SF Pro on iOS, Roboto on Android) are fine for platform-native products and always render well.
- Check that every weight you use renders Vietnamese correctly; a missing weight falls back to another font and breaks diacritics.

## 2. A type scale for mobile apps

A practical default when the DS has none (sizes in px/pt, line height in px):

| Role | Size / line height | Weight | Use |
|---|---|---|---|
| Display | 32 / 40 | Semibold–Bold | Key numbers (balance, amount), result headlines |
| Title L | 24 / 32 | Semibold | Screen titles (large), section heroes |
| Title M | 20 / 28 | Semibold | Screen titles (standard), sheet titles |
| Title S | 18 / 26 | Semibold | Card titles, section headers |
| Body L | 16 / 24 | Regular / Medium | Default reading text, inputs |
| Body M | 14 / 20 | Regular / Medium | Secondary text, list subtitles, helper text |
| Label | 14 / 20 | Medium / Semibold | Buttons, tabs, chips |
| Caption | 12 / 16 | Regular / Medium | Meta info, timestamps, legal notes |

- In use on one screen: about 3 sizes (4 at most), not all of them; vary weight and colour within a size instead.
- Body text for reading is 16; 14 for secondary; 12 only for short meta text; never below 11.
- iOS-native products may follow Apple's scale (17 body) instead; keep one scale per product.

## 3. Platform reference scales

**iOS default (Large) Dynamic Type sizes**

| Style | Size / leading (pt) | Weight |
|---|---|---|
| Large Title | 34 / 41 | Regular (bold in nav bars) |
| Title 1 | 28 / 34 | Regular |
| Title 2 | 22 / 28 | Regular |
| Title 3 | 20 / 25 | Regular |
| Headline | 17 / 22 | Semibold |
| Body | 17 / 22 | Regular |
| Callout | 16 / 21 | Regular |
| Subheadline | 15 / 20 | Regular |
| Footnote | 13 / 18 | Regular |
| Caption 1 | 12 / 16 | Regular |
| Caption 2 | 11 / 13 | Regular |

- Each style also has an emphasized weight (Bold for Large Title–Title 2, Semibold for the rest).
- Default body is 17 pt, the minimum is 11 pt, and text must stay usable at 200 % size (Dynamic Type).
- Avoid Ultralight/Thin/Light weights, especially at small sizes.
- Common iOS roles: large title 34 Bold, inline nav title 17 Semibold, primary text 17, secondary 15, tertiary 13, tab labels 11.

**Material 3 type scale**

| Role | Size / line height (sp) | Weight | Tracking (sp) |
|---|---|---|---|
| Display L / M / S | 57/64, 45/52, 36/44 | 400 | −0.25, 0, 0 |
| Headline L / M / S | 32/40, 28/36, 24/32 | 400 | 0 |
| Title L / M / S | 22/28, 16/24, 14/20 | 400, 500, 500 | 0, 0.15, 0.1 |
| Body L / M / S | 16/24, 14/20, 12/16 | 400 | 0.5, 0.25, 0.4 |
| Label L / M / S | 14/20, 12/16, 11/16 | 500 | 0.1, 0.5, 0.5 |

Use these to sanity-check a custom scale and for platform-native work.

## 4. Hierarchy techniques

In order of preference:
1. **Weight** (Regular → Medium → Semibold) within the same size.
2. **Colour** (primary → secondary → tertiary text tokens).
3. **Size** steps that are clearly different (≥ 2 px apart at small sizes, larger ratios at display sizes).
4. **Space** around headings (more above than below, so the heading belongs to its content).
5. **Case** (uppercase overlines) only if the DS uses it, only for very short labels.

Avoid: many sizes close together (15, 16, 17), bold everywhere, colour as the only difference, underlines except links.

## 5. Line height, length and spacing

- Line height: ~1.4–1.5× for body and small text; ~1.2–1.3× for titles; ~1.1–1.2× for large display numbers. Round to multiples of 4.
- Line length: 45–75 characters for reading text; on phones the screen width handles it, on tablet/web set a max width.
- Paragraph spacing: about the line height or 8–12 px; no indents in UI text.
- Letter spacing: default for body; slightly negative for large display sizes if the font needs it; slightly positive for small uppercase labels.
- Left aligned (ragged right); never justify UI text.

## 6. Numbers and money

- **Tabular (monospaced) figures** for amounts, tables and anything that changes or aligns in columns.
- Amounts users act on are prominent (Display/Title) with the currency in the same or a slightly smaller size and lighter weight.
- Group digits with "." and decimals with "," in Vietnamese ([content-and-ux-writing.md](content-and-ux-writing.md#4-numbers-money-dates-and-other-formats)).
- Right-align numeric columns; align decimal places.
- Negative amounts: a minus sign (and colour by product convention), not only colour.

## 7. Vietnamese text

- Choose fonts with complete Vietnamese glyph coverage in every weight; test strings like "Ưu đãi", "Bảo hiểm", "Sức khỏe", "Đặt lịch", "Hủy", "Tiếp tục", "Quý khách".
- Stacked diacritics need vertical room: keep body line height ≥ 1.4×, avoid tight line heights on multi-line titles, and make sure containers do not clip the top of capital letters with marks (Ắ, Ổ).
- Avoid ALL CAPS for anything longer than a short label; diacritics crowd and readability drops.
- Vietnamese words are short but phrases run long: design buttons and chips to fit the longest real label or to wrap gracefully.
- Normalize text to NFC when comparing or searching names in scripts (composed vs decomposed characters look identical but differ).

## 8. Truncation and wrapping

- Prefer wrapping to truncation. Titles wrap to 2 lines; list titles 2 lines; descriptions 2–3 lines with "Xem thêm".
- Truncate only where the full value is available elsewhere (detail screen, tooltip), with an ellipsis at the end (or middle for IDs/file names).
- Never truncate amounts, dates, names on review/receipt screens, or button labels.
- Test with the longest realistic string and at a larger system font size.

## 9. Text styles in Figma

- Every text layer uses a text style from the DS (`setTextStyleIdAsync`); raw font settings are a defect.
- Style names by role and size (`Title/M`, `Body/L Medium`, `Label/M`), matching code tokens when they exist.
- Text inside auto layout: width FILL (or fixed) with `textAutoResize = 'HEIGHT'` so it wraps; HUG width only for single-word labels.
- Changing a font on a styled text detaches the style; when a style's font is missing on this machine, swap to an available font, edit the characters, then re-apply the style.
- Plugin API font rules: [../plugin-api-rules.md](../plugin-api-rules.md#5-text-and-fonts).
