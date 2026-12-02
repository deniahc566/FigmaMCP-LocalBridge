# Plugin API rules for `figma_local_use_figma`

Rules for code that runs through the Local Bridge. **[bridge]** marks behaviour specific to this bridge. Sources: [sources.md](sources.md).

## Contents
1. Script shape
2. Pages and dynamic loading
3. Traversal and performance
4. Colours and paints
5. Text and fonts
6. Auto layout
7. Variables
8. Components and instances
9. Images, export, undo, storage
10. Errors and their fixes
11. Limits

## 1. Script shape

1. **Async body with `return`.** A single expression is returned automatically and `console.log` is captured **[bridge]**, but put everything you need in `return`.
2. **Resolve and type-check every target before the first change.** Optional chaining does not protect against setting a property the node type lacks.
   ```js
   const t = await figma.getNodeByIdAsync(ID);
   if (t?.type !== 'TEXT') throw new Error(`expected TEXT at ${ID}, got ${t?.type}`);
   ```
3. **Clean up on failure yourself [bridge].** There is no automatic rollback.
   ```js
   const created = [];
   try { /* build; push every new node id */ }
   catch (e) { for (const id of created) (await figma.getNodeByIdAsync(id))?.remove(); throw e; }
   ```
4. **Check before you create (idempotency).** A timed-out call may still finish, so a re-run must not duplicate. This holds for the first, top-level frame too: look on the page before `createFrame()`.
   ```js
   let sec = wrapper.findChild((n) => n.name === 'Section/Header');
   if (!sec) { sec = figma.createFrame(); sec.name = 'Section/Header'; wrapper.appendChild(sec); }
   // top level: tag it when you create it, find it by the tag next time
   let top = figma.currentPage.findChild((n) => n.type === 'FRAME' && n.getPluginData('wrapper') === 'Checkout');
   if (!top) { top = figma.createFrame(); top.name = 'Checkout'; top.setPluginData('wrapper', 'Checkout'); }
   ```
5. **Tag what you create when cleanup must be exact.** Plugin data is private to the bridge's plugin, travels with the file and is searchable. Never clean up by name prefix: it deletes the user's nodes.
   ```js
   node.setPluginData('run', 'run-2026-12-01a'); // ≤ 100 kB per entry
   const mine = page.findAllWithCriteria({ pluginData: { keys: ['run'] } });
   ```
6. **Await everything; batch independent work with `Promise.all`** (imports, font loads, lookups).
   ```js
   const [btnSet, bg] = await Promise.all([
     figma.importComponentSetByKeyAsync(BTN_KEY),
     figma.variables.importVariableByKeyAsync(BG_KEY),
   ]);
   ```
7. **Place new top-level nodes in clear space**, not at (0,0).
   ```js
   const right = figma.currentPage.children.reduce((m, n) => Math.max(m, n.x + n.width), 0);
   wrapper.x = right + 200; wrapper.y = 0;
   ```
8. **Never `figma.closePlugin()` [bridge]**; avoid `figma.notify()` (a toast to the user, 100 characters).

## 2. Pages and dynamic loading

9. **Async lookups only:** `getNodeByIdAsync`, `getStyleByIdAsync`, `getLocal*StylesAsync`, `variables.get*Async`, `getMainComponentAsync`, `getInstancesAsync`, `setCurrentPageAsync`. Sync versions throw.
10. **Load a page before traversing it.**
    ```js
    const page = await figma.getNodeByIdAsync(PAGE_ID); await page.loadAsync();
    ```
11. **Avoid `figma.root.findAll*` and `loadAllPagesAsync()`**: slow, can run out of memory on large files. Survey one page per call.
12. **The current page persists between calls [bridge]** and switching it moves the user's view. Resolve by ID; switch at most once per call.
13. **Style setters are async:** `setTextStyleIdAsync`, `setFillStyleIdAsync`, `setStrokeStyleIdAsync`, `setEffectStyleIdAsync`, `setGridStyleIdAsync`, `setRangeTextStyleIdAsync`.

## 3. Traversal and performance

14. **`findAllWithCriteria` for type searches, scoped to the smallest known ancestor**; `findAll(fn)` only for name or regex predicates.
    ```js
    const texts = frame.findAllWithCriteria({ types: ['TEXT'] }).filter((t) => t.name === 'Title');
    ```
15. **Skip hidden instance children for fast reads, and restore the flag [bridge]** (global and persistent; while on, hidden instance children are invisible to lookups).
    ```js
    const prev = figma.skipInvisibleInstanceChildren; figma.skipInvisibleInstanceChildren = true;
    try { /* fast read */ } finally { figma.skipInvisibleInstanceChildren = prev; }
    ```
16. **Keep broad reads small:** `id`, `name`, `type`, counts; fetch details by ID later. Never map `componentPropertyDefinitions`, `componentProperties` or `valuesByMode` across a whole collection.
17. **Known IDs: `getNodeByIdAsync`**, never `findOne` by ID. Load each font once, outside loops.

## 4. Colours and paints

18. **0–1 range. Paint colours are `{r,g,b}` with `opacity` on the paint; variable colour values are `{r,g,b,a}`.**
    ```js
    node.fills = [{ type: 'SOLID', color: { r: 0.067, g: 0.094, b: 0.153 }, opacity: 0.6 }];
    ```
19. **`fills`, `strokes`, `effects` are immutable: clone, modify, reassign.**
    ```js
    const f = JSON.parse(JSON.stringify(node.fills)); f[0].color = { r: 1, g: 1, b: 1 }; node.fills = f;
    ```
20. **Gradients** need `gradientStops` (colours with `a`) and `gradientTransform`.

## 5. Text and fonts

21. **Load before you change text** (`characters`, `fontSize`, `fontName`, `lineHeight`, `letterSpacing`, `textCase`, `textStyleId`, `setRange*`, text variable bindings). Fills and strokes need no font. Set the font before the characters.
    ```js
    await figma.loadFontAsync({ family: 'Roboto', style: 'Medium' });
    const t = figma.createText(); t.fontName = { family: 'Roboto', style: 'Medium' }; t.characters = 'Pay now';
    ```
22. **Discover style names; never guess** ("Semi Bold" vs "SemiBold" varies by foundry).
    ```js
    const styles = (await figma.listAvailableFontsAsync()).filter((f) => f.fontName.family === FAMILY).map((f) => f.fontName.style);
    ```
23. **Existing text can mix fonts: load all of them; skip missing ones.** The bridge runs in desktop Figma, so locally installed fonts load **[bridge]**; fonts missing on this machine do not (`hasMissingFont`) and their text keeps stale glyphs.
    ```js
    if (t.hasMissingFont) return { skipped: t.id, reason: 'missing font' };
    await Promise.all(t.getRangeAllFontNames(0, t.characters.length).map(figma.loadFontAsync));
    ```
24. **`lineHeight` / `letterSpacing` take objects.**
    ```js
    t.lineHeight = { unit: 'PIXELS', value: 24 }; t.letterSpacing = { unit: 'PERCENT', value: -1 };
    ```
25. **Wrapping text needs a width and HEIGHT auto-resize**, or it collapses into a one-character column.
    ```js
    box.appendChild(t); t.textAutoResize = 'HEIGHT'; t.layoutSizingHorizontal = 'FILL';
    // without an auto-layout parent: t.textAutoResize = 'HEIGHT'; t.resize(327, t.height);
    ```
26. **Truncate on purpose:** `t.maxLines = 2; t.textTruncation = 'ENDING';`
27. **Prefer text styles** (`setTextStyleIdAsync`) over raw font properties. Normalize Vietnamese and other composed text with `.normalize('NFC')` before comparing names or content.

## 6. Auto layout

28. **Order:** `layoutMode` → `resize()` → sizing → padding/gap/alignment → `appendChild` children → child sizing. `resize()` resets both axes to FIXED.
    ```js
    const card = figma.createFrame(); card.layoutMode = 'VERTICAL'; card.resize(343, 100);
    card.layoutSizingHorizontal = 'FIXED'; card.layoutSizingVertical = 'HUG';
    card.itemSpacing = 12; card.paddingTop = card.paddingBottom = card.paddingLeft = card.paddingRight = 16;
    ```
29. **FILL only after appending, only inside an auto-layout parent. HUG only on auto-layout frames and text.**
30. **A HUG parent gives FILL children no room**: make the parent FIXED or FILL on that axis.
31. **Two different enums:** `layoutSizing*` = `FIXED | HUG | FILL`; `primaryAxisSizingMode` / `counterAxisSizingMode` = `FIXED | AUTO`.
32. **No `STRETCH` alignment:** use `MIN` and FILL children on the cross axis. `primaryAxisAlignItems` has `SPACE_BETWEEN`.
33. **Absolute children:** append, then `layoutPositioning = 'ABSOLUTE'`, then `x`/`y` and constraints.
    ```js
    card.appendChild(badge); badge.layoutPositioning = 'ABSOLUTE';
    badge.x = card.width - 28; badge.y = 8; badge.constraints = { horizontal: 'MAX', vertical: 'MIN' };
    ```
34. **min/max sizes** only on auto-layout frames and their direct children; `null` clears.
35. **Wrapping rows:** `layoutWrap = 'WRAP'` (horizontal) + `counterAxisSpacing`. `layoutGrow = 1` needs a fixed primary size on the parent.
36. **Reparenting keeps old x/y**: reset after moving into a non-auto-layout parent. Sections don't resize themselves.
37. **Strokes don't take layout space by default.** When a bordered frame must keep its content inside, check `strokesIncludedInLayout`.

## 7. Variables

38. **Bind instead of hardcoding.** `setBoundVariableForPaint` returns a new paint to assign back; only SOLID paints bind. Pass the variable's resolved colour as the paint colour, so instances nested in swapped instances never show the fallback.
    ```js
    frame.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: resolved }, 'color', bgVar)];
    ```
39. **Numeric fields:** `setBoundVariable(field, variable)` with the Variable object. Bindable: width/height, padding, `itemSpacing`, `counterAxisSpacing`, each corner radius, min/max sizes, stroke weights, opacity, visible.
    ```js
    for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) card.setBoundVariable(k, radiusMd);
    ```
40. **Text fields are bindable too** (`fontFamily`, `fontSize`, `fontStyle`, `fontWeight`, `lineHeight`, `letterSpacing`, `paragraphSpacing`, `paragraphIndent`), after loading the fonts.
41. **Creating tokens:** rename "Mode 1"; set `scopes` explicitly (`[]` hides primitives); alias semantic tokens to primitives; set WEB code syntax.
    ```js
    const c = figma.variables.createVariableCollection('Color'); c.renameMode(c.modes[0].modeId, 'Light');
    const v = figma.variables.createVariable('color/bg/surface', c, 'COLOR'); v.scopes = ['FRAME_FILL', 'SHAPE_FILL'];
    v.setValueForMode(c.modes[0].modeId, figma.variables.createVariableAlias(gray50));
    v.setVariableCodeSyntax('WEB', 'var(--color-bg-surface)');
    ```
42. **Preview a mode on a subtree:** `screen.setExplicitVariableModeForCollection(collection, modeId)`.
43. **Library variables:** import by key (`importVariableByKeyAsync`) or list with `figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync()` (available in the bridge).

## 8. Components and instances

44. **`addComponentProperty` returns the real key: keep it and link it.**
    ```js
    const k = comp.addComponentProperty('Label', 'TEXT', 'Button'); label.componentPropertyReferences = { characters: k };
    ```
45. **Definitions live on the set** (or a non-variant component); reading them on a variant throws.
    ```js
    const owner = node.type === 'COMPONENT' && node.parent?.type === 'COMPONENT_SET' ? node.parent : node;
    ```
46. **Variants:** name components `Prop=Value, Prop=Value`, add properties before combining, then lay the set out (auto layout + wrap or a grid).
47. **Instances: `setProperties`** for variants and properties (TEXT/BOOLEAN/INSTANCE_SWAP keys carry `#id`); re-read `componentProperties` afterwards. Set `characters` directly only on text no property manages.
    ```js
    inst.setProperties({ State: 'Disabled', 'Label#4:0': 'Continue' });
    ```
48. **`swapComponent(c)` keeps overrides**; assigning `mainComponent` clears them; `resetOverrides()` reverts.
49. **Avoid `detachInstance()`**: instance ancestors are detached too and get new IDs. Re-resolve everything after it. You cannot append into an instance's sublayers.
50. **Icons:** one INSTANCE_SWAP property, not a variant per icon. New icons as SVG (`figma.createNodeFromSvg` or `upload_assets`); `currentColor` imports as black, so recolour or bind. Never draw icons from rotated lines.
51. **Repeated elements become a local component** on the first pass; keep the main component off the screen.

## 9. Images, export, undo, storage

52. **New images: `figma_local_upload_assets`** with file paths **[bridge]**. It returns `imageHash`; reuse it:
    ```js
    rect.fills = [{ type: 'IMAGE', imageHash: HASH, scaleMode: 'FILL' }];
    ```
    `figma.createImage` accepts PNG, JPEG and GIF up to 4096 px per side. Reuse hashes already in the file (`getImageByHash(hash).getBytesAsync()` reads their bytes, even while renders are paused).
53. **Inline visual check:** `return await mcp.exportAsync(frame, { format: 'PNG', constraint: { type: 'SCALE', value: 1 } })` returns the image (max 5 per call), drawn from an SVG export while Figma is hidden (background blur and some blend modes may differ) **[bridge]**.
54. **Undo [bridge]:** each call ends with `figma.commitUndo()`, also when it fails, so one Ctrl+Z reverts one call. Call `figma.commitUndo()` mid-script for finer steps.
55. **Storage:**
    - Helper code and reference data: library files loaded with `libs` **[bridge]**.
    - `clientStorage`: 5 MB per plugin, this machine only; scratch data between calls.
    - `setPluginData`: ≤ 100 kB per entry, saved in the file, private to the plugin; use for agent tags.

## 10. Errors and their fixes

| Error (abridged) | Cause | Fix |
|---|---|---|
| `Cannot write to node with unloaded font` | font not loaded (also when appending an instance that uses it) | load every font (rule 23); check `hasMissingFont` |
| `FILL can only be set on children of auto-layout frames` | set before `appendChild`, or parent has no auto layout | append first; enable auto layout on the parent |
| `HUG can only be set on auto-layout frames or text children` | HUG on a rectangle or plain frame child | FIXED/FILL, or give the child auto layout |
| `Expected 'FIXED' \| 'AUTO', received 'FILL'` | mixed sizing enums | rule 31 |
| `no such property 'X' on TEXT node` / `object is not extensible` | wrong node type or invented property | narrow the type; check the typings |
| `Can only get/set component property definitions of a component set or non-variant component` | read on a variant | rule 45 |
| `Unrecognized key(s) in object: 'a'` / value out of range | `a` in a paint colour, or 0–255 values | rule 18 |
| `Cannot read properties of null` | stale ID or a node the user deleted | re-resolve from a stable parent; ask before recreating |
| `The node with id X does not exist` after a detach | ancestor instance re-created | rule 49 |
| `in addMode: Limited to N modes` | plan limit | split collections |
| sync API throws / `Setting figma.currentPage is not supported` | dynamic page loading | rules 9–10 |
| SyntaxError in a big script | unbalanced template literals | smaller scripts; move helpers into a library file |
| `Code timed out … still running … as job <id>` **[bridge]** | slow code or long queue | `get_job` with `waitMs`; don't re-run |
| `Figma is hidden, minimized or covered…` / `export … is stuck` **[bridge]** | Figma not rendering and the plugin is older than 0.3.0 (or a PDF export) | user re-runs the plugin / brings Figma to the front |
| `The SVG export did not finish within 20s while Figma is not rendering` **[bridge]** | even the SVG export is blocked | user brings Figma to the front |
| `… is an older build without …` **[bridge]** | old plugin still open in Figma | user closes and re-runs the plugin |
| `No helper library matches "…"` **[bridge]** | wrong library name | check `whoami` → `libs.names` |

## 11. Limits

| Item | Limit |
|---|---|
| `code` per call | 50,000 characters (libraries excluded; up to 32 MB of libraries per call) |
| Result | cut at 100,000 characters; max 5 inline images; JSON depth 12; arrays 5,000 items |
| `use_figma` timeout | 60 s default, 300 s max; queue waiting counts toward it |
| `use_figma_batch` | 20 jobs per call; 5 images per call in all; each job's result cut at 100,000 characters / number of jobs (at least 10,000); the server keeps the results of its last 50 batch jobs for `get_job` |
| Plugin reads / renders | 90 s / 25 s; while Figma is hidden or an export is stuck > 20 s, renders are drawn from SVG exports (20 s limit); older plugins refuse them at once |
| Jobs kept | last 40 (results of the last 10), until the plugin is closed |
| `upload_assets` | 60 files per call, 20 MB each, bitmaps ≤ 4096 px per side |
| `get_design_context` | > 2,500 layers returns metadata unless `forceCode` |
| `clientStorage` / `setPluginData` | 5 MB per plugin / 100 kB per entry |
| Variable modes per collection | Starter 1, Professional 10, Organization 20, Enterprise unlimited |
| Recommended script size | about 250 lines |
| Bulk-edit budget | 2 change attempts + 1 check, then report |
