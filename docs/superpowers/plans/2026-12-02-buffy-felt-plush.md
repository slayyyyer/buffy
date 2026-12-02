# Buffy Felt-Plush Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redraw every Buffy drawing in the approved felt-plush style, with a pixel-art face, while keeping her as cheap to run as she is today.

**Architecture:**
- A plain-Node art script (`scripts/buffy-art/`) generates every SVG under `overlay/characters/buffy/` from shared parts, ported from the approved mock.
- The layered renderer gains a head layer, optional front pose parts, a pixel face, head-anchored effects and a bitmap cache. Each is switched on by a new optional manifest key, so other companions are untouched.
- A dev-only Electron sheet tool renders review sheets and measures frame cost with the real renderer.

**Tech Stack:**
- Art script: plain Node ESM, with no dependencies.
- Renderer: classic browser scripts with UMD exports, and Canvas 2D.
- Electron, for the sheet tool and golden shots.
- Tests: `node --test`.

**Spec:**
- `docs/superpowers/specs/2026-12-02-buffy-felt-plush-design.md`, approved 2026-12-02.
- The approved look and the mock's source are in `docs/superpowers/specs/2026-12-02-buffy-felt-plush/`.

## Global Constraints

- **Canvas and manifest:**
  - The canvas is 512×640, and Buffy stays `renderer: 'layered'`.
  - Existing manifest keys, asset paths and wardrobe ids stay as they are. New keys may be added.
- **Self-contained SVGs:** every SVG has its own filters and gradients, viewBox `0 0 512 640`, and no reference to another file.
- **Dependencies and packaging:**
  - No new runtime dependencies. The art script is plain Node.
  - `scripts/` and `docs/` aren't packaged: `electron-builder.yml` ships only `overlay/`, `src/` and `bin/`.
- **Porting the mock:**
  - The approved look is `mock-closeup.png`.
  - Port `felt()` and the head-building code from `mock-art.mjs` verbatim before changing anything.
  - Port the idle face from `drawPixelFace` in `mock-renderer-patch.mjs`.
  - Never import from `docs/`.
- **Geometry**, on the 512×640 canvas:
  - face box: centre (256, 341), 252×126
  - pixel grid: 56×28 cells of 4.5 px
  - head box: centre (256, 278), 448×310
  - eyes: ≈ (190, 350) and (322, 350)
  - idle arms: ≈ (147, 482) and (365, 482).
- **Default look for new installs:** `{ outfit: 'blue-princess', bow: 'none', hat: 'tiara', glasses: 'none', wand: 'none', theme: 'plum' }`.
- **Unchanged:**
  - A theme tints only the outfit.
  - Other companions, the wardrobe and settings screens, and her behaviour and timing stay as they are.
- **Performance bar:**
  - Measure renderer frame time and CPU with Buffy idle, at window scale 1 and 1.75.
  - They must be no worse than the baseline (today's art drawn live), plus 10% for noise.
- **Correction to the spec:** the old wardrobe window (`overlay/wardrobe.html`, `overlay/wardrobe-catalog.cjs`) is never opened by the app. The live wardrobe is in Settings, and it already draws with `character-system.js`. Leave the old window alone; the tiara goes in `overlay/catalog.cjs` only.
- **The user's uncommitted work:** never overwrite their uncommitted `README.md` edits or the untracked `RELEASING.md`.
- **Branch and release:**
  - Work on a feature branch.
  - Nothing merges until Task 14 is signed off.
  - No release mixes old and new art.
- **Commit messages:** follow the repo's style, one plain sentence ending in a period.
- **Ledger:** record perf numbers and user sign-offs in `docs/superpowers/plans/2026-12-02-buffy-felt-plush-ledger.md`.

## Review Focus

1. **Typing.** Typing alternates `typingLeft` and `typingRight` every 260 ms. If their bitmaps are rebuilt on each switch, she stutters while working. Test: Task 3, `alternating typing poses reuses their bitmaps`.
2. **A head layer that fails to load.** If `head.svg` fails but `base.svg` loads, she'd be drawn headless; she should get the drawn fallback instead. Test: Task 1, `a missing head layer falls back to the drawn character`.
3. **Pending requests in compact mode.** The ring around her head must stay inside the 234×300 window. Test: Task 5, `the needs-you ring stays inside a compact frame`.
4. **High-DPI screens and scale 1.75.** Bitmaps must be built at device pixels, or she goes blurry. Test: Task 3, `bitmaps are built at device pixels`.
5. **Upgraded installs.** There's no migration, so a saved v3 look must survive untouched. Test: Task 7, `an upgraded install keeps its saved look`.

---

## File Structure

- **Renderer:**
  - `overlay/character-system.js`: layer order, head layer, front parts, compact arms, bow pivot, cache use, warm-up, pixel-face hand-off, `effectPlacements`.
  - `overlay/layer-cache.js` (new): `createLayerCache`, an LRU of device-pixel bitmaps.
  - `overlay/pixel-face.js` (new): `cells`, `draw` and `EXPRESSIONS` for the screen face.
  - `overlay/index.html` and `overlay/settings.html`: load both new scripts before `character-system.js`.
- **Manifest, catalog and defaults:**
  - `overlay/characters/manifest.js`: Buffy's new keys, the tiara and `defaultLook`.
  - `overlay/catalog.cjs`: the tiara item and the reference-look preset.
  - `src/prefs.js`: the default look.
  - `overlay/renderer.js`: the look before preferences arrive, and warm-up on look changes.
- **Art script** (`scripts/buffy-art/`):
  - `draw.mjs`: `drawAll()` and the CLI.
  - `lib/`: `svg.mjs`, `felt.mjs`, `geometry.mjs`, `palette.mjs`, `arms.mjs`.
  - `parts/`: `body.mjs`, `head.mjs`.
  - `poses/<pose>.mjs`, `outfits/<id>.mjs` and `accessories/<file>.mjs`, each folder with an `index.mjs`.
- **Sheet tool** (`scripts/buffy-art/`):
  - `sheets.mjs`: `sheetCells`, which is pure.
  - `sheet.html` and `sheet-page.js`: the page.
  - `sheet.cjs`: the Electron runner.
- **Generated:** every SVG under `overlay/characters/buffy/`, plus the new `head.svg` and `poses/*-front.svg`.
- **Tests:**
  - `test/helpers/recording-context.js`
  - `test/character-layers.test.js`, `test/layer-cache.test.js`, `test/pixel-face.test.js`, `test/effects.test.js`
  - `test/buffy-art.test.js`, `test/buffy-sheets.test.js`, `test/buffy-look.test.js`
  - script lists in `test/overlay-dom.test.js`.
- **Brand:**
  - `overlay/icon.png`, `build/icon.png`, `docs/icon.png`, `docs/buffy.png`
  - `docs/shots/{buffy,overlay,compose,settings}.png`, `docs/index.html`.

---

### Task 1: Renderer layers

**Files:**
- Modify: `overlay/character-system.js`, in `assetList`, the `hasArt` check in `draw()`, and the layered branch of `draw()`.
- Create: `test/helpers/recording-context.js`, `test/character-layers.test.js`.

**Interfaces:**
- Produces:
  - **Optional manifest keys** for layered characters:
    - `head: string`
    - `posesFront: { [pose]: string }`
    - `compactPose: string`
    - `bowPivot: { x, y }`
  - **Draw order when `head` is set**, at full size: base → `poses[pose]` → outfit → head → `posesFront[pose]` → face → glasses → hat → bow → wand → effects → thought.
  - **Draw order when `head` is set**, in compact mode: base → `poses[compactPose]` → outfit → head → face → glasses → hat → bow → effects.
  - **Without `head`**, today's order is unchanged.
  - **`recordingContext({ scale = 1 } = {}) → { ctx, calls }`:**
    - `calls` holds `{ name, args }` for every method call.
    - Property writes are recorded as `{ name: 'set:<prop>', args: [value] }`.
    - Gradient factories return stubs.
    - `getTransform()` returns `{ a: scale, b: 0, c: 0, d: scale, e: 0, f: 0 }`.

- [ ] **Step 1: Write the failing tests** in `test/character-layers.test.js`.
  - Load a custom manifest with `loadClassic`. It holds two layered characters: `doll`, with every new key and `bowPivot: { x: 100, y: 50 }`, and `plain`, with none of them.
  - Supply a `FakeImage` whose `src` setter calls `onload` on the next tick, or `onerror` for any src in a `failing` set.
  - Define `drawn(calls)`, which maps each `drawImage` call to `args[0].src`.
  - Draw with `width: 512, height: 640 / 0.96`, so the canvas maps 1:1.

```js
test('layered characters draw body, arms, outfit, head, front arms, then head accessories', async () => {
  // doll, poseOverride 'wave', look: gown + pink bow + tiara + round glasses + star wand
  assert.deepEqual(drawn(calls), [
    'characters/doll/base.svg', 'characters/doll/poses/wave.svg', 'characters/doll/outfits/gown.svg',
    'characters/doll/head.svg', 'characters/doll/poses/wave-front.svg',
    'characters/doll/glasses.svg', 'characters/doll/tiara.svg', 'characters/doll/bow.svg',
  ]);
});
test('compact mode keeps the idle arms and skips front parts and the wand', async () => {
  assert.deepEqual(drawn(calls), [
    'characters/doll/base.svg', 'characters/doll/poses/idle.svg', 'characters/doll/outfits/gown.svg',
    'characters/doll/head.svg', 'characters/doll/glasses.svg', 'characters/doll/tiara.svg', 'characters/doll/bow.svg',
  ]);
});
test("characters without a head layer draw in today's order", async () => {
  assert.deepEqual(drawn(calls), ['characters/plain/base.svg', 'characters/plain/outfits/gown.svg', 'characters/plain/poses/wave.svg']);
});
test('the bow swings around the manifest pivot', async () => {
  const bowAt = calls.findIndex((c) => c.name === 'drawImage' && c.args[0].src.endsWith('bow.svg'));
  const translates = calls.slice(0, bowAt).filter((c) => c.name === 'translate');
  assert.deepEqual(translates.at(-2).args, [100, 50]);
  assert.deepEqual(translates.at(-1).args, [-100, -50]);
});
test('preload fetches the head and the front arms', async () => {
  // the FakeImage srcs requested by preload('doll') include head.svg and poses/wave-front.svg
});
test('a missing head layer falls back to the drawn character', async () => {
  // failing = { 'characters/doll/head.svg' }; sandbox BuffyCharacter = { draw: spy }
  assert.equal(spy.calls.length, 1);
  assert.equal(drawn(calls).length, 0);
});
```

- [ ] **Step 2: Run them.** Run `node --test test/character-layers.test.js`. Expected: FAIL. The order assertions fail, and the head is never requested.
- [ ] **Step 3: Implement it in `overlay/character-system.js`.**
  - `assetList` adds `head` and every `posesFront` value.
  - When `head` is set, `hasArt` requires the head image too.
  - When `character.head` is set, the layered branch uses the order above.
  - The bow pivot is `character.bowPivot || { x: 389, y: 160 }`.
- [ ] **Step 4: Run the tests.** Run `node --test test/character-layers.test.js test/poses.test.js test/overlay-dom.test.js`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Let a layered character keep her head and front arms on layers of their own."`

### Task 2: Review sheets and the frame-cost probe

**Files:**
- Create:
  - `scripts/buffy-art/sheets.mjs`
  - `scripts/buffy-art/sheet.html`
  - `scripts/buffy-art/sheet-page.js`
  - `scripts/buffy-art/sheet.cjs`
  - `test/buffy-sheets.test.js`
- Modify: `package.json`, adding `"art:sheet": "electron scripts/buffy-art/sheet.cjs"`.

**Interfaces:**
- Produces:
  - **`SHEET_NAMES`:** `['poses', 'outfits', 'accessories', 'themes', 'effects', 'faces', 'sizes', 'fallback', 'icon']`.
  - **`sheetCells(name, { manifest, expressions = {} }) → Cell[]`:**
    - `Cell` is `{ label, width, height, options, fallback?: boolean }`.
    - `options` goes to `BuffyCharacters.draw`, or to `BuffyCharacter.draw` when `fallback` is true.
  - **Defaults:** cells use `now: 1000` and `reducedMotion: true`, except where an expression needs time.
  - **`POSE_STATE`:** copied from `overlay/settings.js`, lines 33–48.
  - **`npm run art:sheet -- --sheet <name> [--scale n] [--no-cache] [--out file]`:** writes a PNG. The default path is `artifacts/sheets/<name>.png`; `artifacts/` is gitignored.
  - **`npm run art:sheet -- --perf --seconds 10 --scale n [--no-cache]`:**
    - It animates one 380×650×scale overlay cell.
    - It prints `{"scale":n,"cache":bool,"medianMs":…,"p95Ms":…,"cpuPercent":…}`.

- [ ] **Step 1: Write the failing tests.** Load the manifest with `loadClassic`.

```js
test('the poses sheet shows every Buffy pose', () => {
  assert.deepEqual(sheetCells('poses', { manifest }).map((c) => c.label).sort(), [...buffy.supportedPoses].sort());
});
test('the outfits sheet shows every outfit', () => { /* labels equal buffy.outfits */ });
test('the accessories sheet shows every accessory', () => {
  // every non-'none' value of every slot in buffy.accessories appears once, labelled `${slot}:${value}`
});
test('every sheet dresses Buffy in a look she can wear', () => {
  for (const name of SHEET_NAMES) for (const cell of sheetCells(name, { manifest })) {
    if (!cell.fallback) assert.equal(catalog.isLookAvailable(cell.options.look, 'buffy'), true, `${name}/${cell.label}`);
  }
});
```

- [ ] **Step 2: Run them.** Run `node --test test/buffy-sheets.test.js`. Expected: FAIL, because the module isn't found.
- [ ] **Step 3: Implement `sheetCells`.**
  - **Cell sizes:** the poses, outfits, accessories and themes cells are 190×260.
  - **The `sizes` sheet:**
    - compact, 234×300
    - the thumbnail, 150×64, with `crop: buffy.thumbCrop, compact: true`
    - the settings preview, 300×300
    - the full overlay, at 380×650 and 665×1138.
  - **The `effects` sheet:** covers needs-you, `pending: 3`, error, done, wave, sleepy and each reaction pose, plus one cell with thought bubbles on.
  - **The `faces` sheet:** one head crop per entry in `expressions`.
  - **The `icon` sheet:** a single 512×512 head crop.
  - **The `fallback` sheet:** cells set `fallback: true`.
- [ ] **Step 4: Implement the page and the runner.**
  - **`sheet.html`:**
    - It sets `<base href="../../overlay/">`.
    - It loads `characters/manifest.js`, then `layer-cache.js` (skipped when the query has `cache=off`), then `pixel-face.js`, `character.js`, `character-system.js`, and `../scripts/buffy-art/sheet-page.js`.
    - A script that's missing is fine; its global is just absent.
  - **`sheet-page.js`** defines two functions:
    - `window.renderSheet(cells, { columns = 5 })`. It preloads Buffy, draws the labelled grid on one canvas, and resolves to `{ width, height }`.
    - `window.runPerf(cell, seconds)`. It animates the cell with `requestAnimationFrame` using the real `now`, times each draw, and resolves to `{ frames, medianMs, p95Ms }`.
  - **`sheet.cjs`:**
    - It forces device scale factor 1 and opens a hidden window with `webPreferences: { offscreen: true }`.
    - It reads `{ manifest: BUFFY_MANIFEST, expressions: BuffyPixelFace?.EXPRESSIONS || {} }` from the page, then builds the cells with `sheetCells`.
    - For a sheet, it sizes the window to the grid, calls `capturePage()` and writes the PNG.
    - For a perf run, it samples `app.getAppMetrics()` CPU for the page's process once a second.
- [ ] **Step 5: Run it.**
  - Run `node --test test/buffy-sheets.test.js`. Expected: PASS.
  - Run `npm run art:sheet -- --sheet poses`. `artifacts/sheets/poses.png` should show today's 14 poses.
- [ ] **Step 6: Commit.** `git commit -m "Add review sheets and a frame-cost probe that draw with the real renderer."`

### Task 3: Bitmap cache and warm-up

**Files:**
- Create: `overlay/layer-cache.js`, `test/layer-cache.test.js`.
- Modify:
  - `overlay/character-system.js`: the `drawImage` helper inside `draw()`, and a new `warm`.
  - `overlay/renderer.js`: `applyPrefs`.
  - `overlay/index.html` and `overlay/settings.html`: load `layer-cache.js` before `character-system.js`.
  - `test/overlay-dom.test.js`: add `'layer-cache.js'` before `'character-system.js'` in both `run(...)` lists.
  - `test/character-layers.test.js`.

**Interfaces:**
- Produces, as UMD (`module.exports`, else `globalThis.BuffyLayerCache`): `createLayerCache({ createCanvas, limit = 16 })`, which returns:
  - `bitmap(image, { key, source: { x, y, width, height }, width, height, filter = null })`, which returns a canvas of `width`×`height` device pixels
  - `size()`
  - `clear()`.
- **In `character-system.js`:**
  - It builds one cache per page when `globalThis.BuffyLayerCache` and `document` both exist.
  - Bitmap size is `round(drawWidth × r)` × `round(drawHeight × r)`, where `r = max(1, hypot(t.a, t.b))` and `t = ctx.getTransform()` is read before the character's own transforms.
  - Outfit bitmaps have the theme filter baked in.
  - Pivot, rotation and scale handling stays as it is today.
- **`BuffyCharacters.warm(options) → Promise<void>`:**
  - `options` are the same as `draw()`'s.
  - It builds the bitmaps `draw(options)` would need (base, head, outfit, and the pose's parts) at most one layer per idle callback. Where `requestIdleCallback` is missing, it uses `setTimeout(…, 0)`.
  - `applyPrefs` in `renderer.js` calls it when the look changes, and keeps drawing the previous look until it resolves.

- [ ] **Step 1: Record the baseline.** Run `npm run art:sheet -- --perf --seconds 10 --scale 1` and the same with `--scale 1.75`, on today's art. Write both into the ledger under "Baseline".
- [ ] **Step 2: Write the failing tests.**
  - In `test/layer-cache.test.js`, use a fake `createCanvas` that returns `{ width, height, getContext: () => recording ctx }`.

```js
test('draws a layer once and reuses it', () => { /* same args twice → same canvas; createCanvas once; one drawImage(image, sx, sy, sw, sh, 0, 0, w, h) */ });
test('a new size, crop or filter makes a new bitmap', () => { /* three variants → three canvases */ });
test('the theme filter is baked into the bitmap', () => { /* 'set:filter' = 'hue-rotate(58deg) saturate(0.82)' precedes drawImage */ });
test('the oldest bitmap is dropped past the limit, and a hit keeps one fresh', () => {
  // limit 2: a, b, a (hit), c → size 2; asking for a reuses it; asking for b builds a new canvas
});
```

  - In `test/character-layers.test.js`, give the sandbox `BuffyLayerCache` and a `document.createElement('canvas')` stub.

```js
test('bitmaps are built at device pixels', async () => {
  // recordingContext({ scale: 2 }); doll drawn at width 512 → every createCanvas call is (1024, 1280)
});
test('alternating typing poses reuses their bitmaps', async () => {
  // doll with typingLeft/typingRight art: draw L, R, L, R → createCanvas count after the 4th draw equals the count after the 2nd
});
test('warming builds the bitmaps a look needs, so the next draw builds none', async () => {
  // await warm(options); then draw(options) → no createCanvas calls during the draw
});
```

- [ ] **Step 3: Run them.** Run `node --test test/layer-cache.test.js test/character-layers.test.js`. Expected: FAIL.
- [ ] **Step 4: Implement it.**
  - Build `createLayerCache` as an LRU on a `Map`: a hit is deleted and re-set.
  - Wire it into `draw()`, add `warm`, update `applyPrefs`, add the script tags, and update the test lists.
- [ ] **Step 5: Run and measure.**
  - Run `npm test`. Expected: PASS.
  - Run the perf probe at both scales and record it in the ledger as "Old art, cached".
- [ ] **Step 6: Commit.** `git commit -m "Draw each character layer once into a bitmap and reuse it every frame."`

### Task 4: Pixel face

**Files:**
- Create: `overlay/pixel-face.js`, `test/pixel-face.test.js`.
- Modify:
  - `overlay/character-system.js`: when `character.pixelFace` is set and `globalThis.BuffyPixelFace` exists, call it instead of `drawFace`.
  - `overlay/index.html`, `overlay/settings.html` and `test/overlay-dom.test.js`: load `pixel-face.js` before `character-system.js`.
  - `test/character-layers.test.js`.

**Interfaces:**
- Produces, as UMD (`module.exports`, else `globalThis.BuffyPixelFace`):
  - **`cells({ cols, rows, state, pose, blink, gaze: { x, y }, hobby, reducedMotion, now, stateSince }) → { cols, rows, pixels: (string|null)[] }`:**
    - `pixels` is row-major, of length `cols × rows`, holding hex colours.
    - `gaze` is in cells, and each component is clamped to −1..1.
  - **`draw(ctx, { x, y, width, height, cols, rows, state, pose, blink, gazeX, gazeY, hobby, reducedMotion, now, stateSince })`:**
    - `x` and `y` are the face centre in draw coordinates.
    - `gazeX` and `gazeY` are in draw pixels. They're converted with `round(g / (cell × 0.6))`, where `cell = width / cols`.
  - **`EXPRESSIONS: { [name]: cellsOptions }`,** with 17 entries:
    - `idle`, `blink`, `gaze-left`, `gaze-right`, `happy`
    - `hello-surprised` (age 100 ms), `hello-hearts` (age 400 ms)
    - `sleepy`, `offline`, `flustered`, `error`, `squish`, `waiting`, `tapping`
    - `needs-you`, `thinking`, `working`.
- **Values from the mock:**
  - eye centre: column `cols/2 − cols×0.262`, row `rows/2 + rows×0.068`
  - eye radii: `cols×0.098` × `rows×0.26`
  - cream: `#f9e6dc`
  - pupils: `#4b1227`, `#6b1832`, `#a0243f`, `#d8466d`
  - sparkle: `#ffffff`
  - mouth: `#f094b6`
  - blush: `#f0a6c4`, at columns 3, 5 and 7 on rows 20–21, mirrored.
- **Scaling and glow:**
  - Scale nearest-neighbour ×8, then do one smooth resample to the box.
  - The glow is `lighter` at alpha 0.32, with `blur(max(1, cell×0.9)px)`.
  - Cache the scaled face and its glow per `pixels` signature.
- **Expressions:**
  - They follow `drawFace`'s branch order.
  - The hello sequence depends on age: surprised under 180 ms, hearts from 180 to 760 ms, then happy.
  - `working` draws a pixel `>_` at the lower left.
  - `tapping` draws a pixel mitten and ripples at the lower right.
  - The idle face is pinned to the mock. Every other expression's pixel layout is the builder's.

- [ ] **Step 1: Write the failing tests.** `at(face, col, row)` reads one pixel.

```js
test('the idle face matches the approved mock', () => {
  const face = cells(EXPRESSIONS.idle);
  assert.equal(at(face, 12, 13), '#ffffff');   // sparkle, left eye
  assert.equal(at(face, 43, 13), '#ffffff');   // mirrored
  assert.equal(at(face, 3, 20), '#f0a6c4');    // blush
  assert.equal(at(face, 24, 18), '#f094b6');   // mouth corners
  assert.equal(at(face, 31, 18), '#f094b6');
});
test('every expression except gaze and tapping is symmetric', () => { /* pixel (i, j) equals pixel (cols-1-i, j) */ });
test('the pupils follow the gaze by one cell at most', () => {
  // pupil cells of gaze {x:1} are those of gaze {x:0} moved one column right; gaze {x:5} equals gaze {x:1}
});
test('blinking closes the eyes', () => { /* no pupil colours; cream cells on the eye row */ });
test('each expression looks different', () => { /* 17 distinct pixel arrays */ });
test('the hello sequence goes sparkle, hearts, then the happy arches', () => { /* age 1000 equals EXPRESSIONS.happy */ });
test('reduced motion holds the face still', () => { /* tapping at now 0 and now 500 is identical */ });
```

  - Add one test to `test/character-layers.test.js`:

```js
test('a pixel-face character hands its face box to the pixel face', async () => {
  // doll with pixelFace {cols:56, rows:28}; sandbox BuffyPixelFace.draw spy → called once with x 256, y 341, width 252, height 126, cols 56, rows 28
});
```

- [ ] **Step 2: Run them.** Run `node --test test/pixel-face.test.js test/character-layers.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - Implement `cells`, `draw` and `EXPRESSIONS`.
  - Hand the face off from `draw()`.
  - Add the script tags and the test-list entries.
- [ ] **Step 4: Run.** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Draw a pixel-art face on the screen for characters that ask for one."`

### Task 5: Effects anchored to the head

**Files:**
- Modify: `overlay/character-system.js`, in `drawStateEffects` and its callers.
- Create: `test/effects.test.js`.

**Interfaces:**
- Produces **`effectPlacements(frame: { x, y, width, height }, head: { cx, cy, width, height } | null)`**, which returns one named entry per effect:
  - `ring: { cx, cy, rx, ry }`
  - `badge`, `sweat`, `clock` and `heart`, each `{ x, y }`
  - `cloudTop`, `orbit`, `stress`, `tap`, `puffs`, `confetti` and `cheer`.
  - When there's a head, sizes that scale with the frame width today scale with the head width.
- Produces **`drawStateEffects(ctx, { …today's options, head = null, screenEffects = true })`**:
  - It draws from `effectPlacements`.
  - `screenEffects: false` skips the tapping hand and its ripples.
- **In `draw()`:**
  - It passes Buffy's `headBox`, mapped to draw coordinates the way the face box is.
  - It passes `screenEffects: !character.pixelFace`.
- Export `effectPlacements` and `drawStateEffects` on `BuffyCharacters`.

- [ ] **Step 1: Write the failing tests.** Use `close(a, b)` to compare every number within 1e-9.

```js
const frame = { x: 0, y: 0, width: 512, height: 640 };
const head = { cx: 256, cy: 278, width: 448, height: 310 };
test('without a head box, effects land where they do today', () => {
  const p = effectPlacements(frame, null);
  close(p.ring, { cx: 256, cy: 217.6, rx: 245.76, ry: 192 });
  close(p.badge, { x: 399.36, y: 89.6 });
  close(p.sweat, { x: 368.64, y: 128 });
});
test("with Buffy's head box, the needs-you ring circles the head", () => {
  const p = effectPlacements(frame, head);
  close([p.ring.cx, p.ring.cy], [256, 278]);
  assert.ok(p.ring.rx > 224 && p.ring.ry > 155);
});
test("with Buffy's head box, no effect lands on the screen", () => {
  // badge, sweat, clock, heart, every cheer sparkle and both puffs lie outside x 130–382 × y 278–404
});
test('the needs-you ring stays inside a compact frame', () => {
  // frame 234×300, head box scaled the way draw() scales it: ring stays within [0,234]×[0,300]
});
test('pixel-face characters leave the tapping hand to the face', () => {
  // drawStateEffects(recording ctx, { pose: 'tapping', state: 'idle', screenEffects: false, … }) records no arc or ellipse calls
});
```

- [ ] **Step 2: Run them.** Run `node --test test/effects.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - Move each effect's coordinates into `effectPlacements`. The no-head branch keeps today's formulas exactly.
  - In `draw()`, map `character.headBox` (a centre, like `face`) into draw coordinates.
- [ ] **Step 4: Run.** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Place her effects around her head instead of fixed spots in the frame."`

### Task 6: Art script, body and head

**Files:**
- Create:
  - `scripts/buffy-art/draw.mjs`
  - `scripts/buffy-art/lib/{svg,felt,geometry,palette,arms}.mjs`
  - `scripts/buffy-art/parts/{body,head}.mjs`
  - `scripts/buffy-art/poses/{index,idle}.mjs`
  - `scripts/buffy-art/outfits/{index,blue-princess}.mjs`
  - `scripts/buffy-art/accessories/index.mjs`
  - `test/buffy-art.test.js`
- Modify:
  - `overlay/characters/manifest.js`, in Buffy's entry.
  - `package.json`, adding `"art:buffy": "node scripts/buffy-art/draw.mjs"`.
- Generated, in `overlay/characters/buffy/`:
  - `base.svg`, now only the torso and boots
  - `head.svg`, which is new
  - `poses/idle.svg`
  - `outfits/blue-princess.svg`.

**Interfaces:**
- Produces:
  - **`drawAll() → Promise<Map<string, string>>`:** maps each path relative to `overlay/characters/buffy/` to its SVG text. `node scripts/buffy-art/draw.mjs [--out dir]` writes them out.
  - **`lib/geometry.mjs`** exports:
    - `REF`, `C`, `MIRROR`, `CELL`
    - `FACE_BOX = { x: 256, y: 341, width: 252, height: 126 }`
    - `HEAD_BOX = { x: 256, y: 278, width: 448, height: 310 }`
    - `PIXEL_GRID = { cols: 56, rows: 28 }`
    - `EYES`, `IDLE_HANDS`, `CROWN`, `SCREEN`, `headOutline()`.
  - **`lib/felt.mjs`** exports `felt(id, options)`, ported verbatim.
  - **`lib/arms.mjs`** exports:
    - `arm({ shoulder, hand, seed }) → { markup, mitten: { x, y, r } }`
    - `cut(markup, frontClipPath) → { back, front }`. The filter goes inside and the clip outside, so the two halves meet without a seam.
  - **Pose modules** default-export `{ back(): string, front?(): string, mittens: { x, y, r }[] }`.
  - **Outfit and accessory modules** default-export `draw(): string`.
  - **Index modules:** `poses/index.mjs`, `outfits/index.mjs` and `accessories/index.mjs` each export a map from name to module. The name is the pose name, the outfit id, or the file path under `accessories/`. `drawAll()` walks these three maps.
  - **Buffy's manifest entry gains:**
    - `head: 'buffy/head.svg'`
    - `face` set to `FACE_BOX`
    - `pixelFace` set to `PIXEL_GRID`
    - `headBox` set to `HEAD_BOX`
    - `compactPose: 'idle'`
    - `posesFront: {}`.

- [ ] **Step 1: Write the failing tests.** Load the manifest with `loadClassic`.

```js
test('the art script reproduces every drawing it owns', async () => {
  for (const [rel, svg] of await drawAll()) {
    assert.equal(fs.readFileSync(new URL(`../overlay/characters/buffy/${rel}`, import.meta.url), 'utf8'), svg, rel);
  }
});
test('the art script is repeatable', async () => { assert.deepEqual([...await drawAll()], [...await drawAll()]); });
test('every drawing is self-contained', async () => {
  // starts with '<svg', has viewBox="0 0 512 640", every href/xlink:href value starts with '#', every url( is url(#
});
test("Buffy's manifest matches the art geometry", () => {
  assert.deepEqual(buffy.face, FACE_BOX);
  assert.deepEqual(buffy.headBox, HEAD_BOX);
  assert.deepEqual(buffy.pixelFace, PIXEL_GRID);
});
test('the art script draws her body, head, idle arms and the blue princess dress', async () => {
  const all = await drawAll();
  for (const rel of ['base.svg', 'head.svg', 'poses/idle.svg', 'outfits/blue-princess.svg']) assert.ok(all.has(rel), rel);
});
test('every front part is in the manifest, and every manifest front part is drawn', async () => {
  // the *-front.svg keys of drawAll() equal the values of buffy.posesFront
});
```

- [ ] **Step 2: Run them.** Run `node --test test/buffy-art.test.js`. Expected: FAIL.
- [ ] **Step 3: Port `mock-art.mjs` into the modules, keeping its numbers.**
  - The mock's base splits in two: `parts/body.mjs` (torso and boots) and `parts/head.mjs` (rim, fluff, headphones and screen).
  - The mock's idle arms become `poses/idle.mjs`, with a back part only.
- [ ] **Step 4: Generate and wire up.** Run `npm run art:buffy`, then update Buffy's manifest entry.
- [ ] **Step 5: Run.** Run `npm test`. Expected: PASS.
- [ ] **Step 6: Look.**
  - Run `npm run art:sheet -- --sheet sizes` and `--sheet faces`.
  - Compare the full-size cell with `mock-closeup.png`. The other poses and outfits are still old art, so ignore them. Any other difference is a porting bug.
- [ ] **Step 7: Commit.** `git commit -m "Draw Buffy's felt body and head from an art script, starting from the approved mock."`

### Task 7: The tiara and the new default look

**Files:**
- Create: `scripts/buffy-art/accessories/hat-tiara.mjs`, `test/buffy-look.test.js`.
- Modify:
  - `overlay/characters/manifest.js`: the `hat` list and assets, and `defaultLook`.
  - `overlay/catalog.cjs`: the tiara slot item, and a `BUILTIN_PRESETS` entry `builtin-tiara`.
  - `src/prefs.js`: `defaultCharacterPrefs`.
  - `overlay/renderer.js`: `characterPrefs()` falls back to `BuffyCharacters.getCharacter(id).defaultLook`.
  - `test/overlay-dom.test.js`.
- Generated: `overlay/characters/buffy/accessories/hat-tiara.svg`.

**Interfaces:**
- Consumes: `drawAll()` from Task 6. The accessories index maps `accessories/hat-tiara.svg` to its module.
- Produces:
  - **The catalog item:** `{ id: 'tiara', label: 'Tiara', swatch: ['#f9d25a', '#ff5fa8'] }`.
  - **The preset `builtin-tiara`:** `characterId: 'buffy'`, wearing the reference look. Its name and description are the builder's.

- [ ] **Step 1: Write the failing tests.**

```js
const REFERENCE_LOOK = { outfit: 'blue-princess', bow: 'none', hat: 'tiara', glasses: 'none', wand: 'none', theme: 'plum' };
test('Buffy can wear the tiara', () => {
  const buffy = catalog.getCharacter('buffy');
  assert.ok(catalog.allowedItems(buffy, 'hat').includes('tiara'));
  assert.equal(catalog.assetFor(buffy, 'hat', 'tiara'), 'buffy/accessories/hat-tiara.svg');
});
test('new installs start in the reference look', () => { assert.deepEqual(defaultCharacterPrefs().look, REFERENCE_LOOK); });
test('the manifest agrees with the saved default', () => { assert.deepEqual(manifestBuffy.defaultLook, REFERENCE_LOOK); });
test('a built-in preset offers the reference look', () => {
  assert.ok(catalog.looksFor('buffy', { looks: [] }).some((p) => JSON.stringify(p.look) === JSON.stringify(REFERENCE_LOOK)));
});
test('an upgraded install keeps its saved look', () => {
  // normalizePrefs on v3 prefs whose buffy look is { outfit: 'dress', bow: 'pink', hat: 'none', glasses: 'none', wand: 'none', theme: 'plum' } returns that look unchanged
});
```

  - In `test/overlay-dom.test.js`, add `the overlay draws the default look before preferences arrive`:
    - Boot the overlay with preferences that never arrive.
    - Wrap `BuffyCharacters.draw` after `character-system.js` loads.
    - Assert that the first drawn look deep-equals the manifest's Buffy `defaultLook`.
- [ ] **Step 2: Run them.** Run `node --test test/buffy-look.test.js test/overlay-dom.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - Port the mock's tiara into `hat-tiara.mjs`: gold, heart gems and pearls.
  - Make the manifest, catalog, prefs and renderer edits.
  - Run `npm run art:buffy`.
- [ ] **Step 4: Run.**
  - Run `npm test`. Expected: PASS.
  - The legacy-migration test in `test/companion.test.js` still expects `'dress'`. Leave it alone.
- [ ] **Step 5: Commit.** `git commit -m "Give Buffy a gold heart tiara and start new installs in her princess look."`

### Task 8: Raised arms (wave and celebrate), then checkpoint 1

**Files:**
- Create: `scripts/buffy-art/poses/{wave,celebrate}.mjs`.
- Modify: `overlay/characters/manifest.js` (`posesFront`), `test/buffy-art.test.js`.
- Generated: `poses/wave.svg`, `poses/celebrate.svg`, and their `-front.svg` parts.

**Interfaces:**
- Consumes: `arm()` and `cut()` from Task 6, and `FACE_BOX` and `HEAD_BOX`.
- The rule for raised arms:
  - Raised mittens rest in front of the lower head and its sides, never on the screen.
  - The upper arms stay under the sleeves.

- [ ] **Step 1: Write the failing tests.**

```js
test('no pose puts a mitten on the screen', async () => {
  for (const [name, pose] of Object.entries(poses)) for (const m of pose.mittens) {
    assert.ok(distanceToBox(m, FACE_BOX) > m.r, `${name} mitten at ${m.x},${m.y}`);
  }
});
test('the art script draws wave and celebrate', async () => { /* drawAll() has poses/wave.svg and poses/celebrate.svg */ });
```

- [ ] **Step 2: Run them.** Run `node --test test/buffy-art.test.js`. Expected: FAIL.
- [ ] **Step 3: Draw the two poses.** Run `npm run art:buffy`, and add their front parts to `posesFront`.
- [ ] **Step 4: Run.** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Checkpoint 1.**
  - Render the `poses`, `faces`, `effects`, `sizes` and `themes` sheets.
  - Take one real overlay shot to check the name pill clears the head. Use the approach from commit 44b9d7c: seeded preferences, `--shot-fixture`, `--shot-mode full`. If she comes out asleep, use the workaround described in Task 14, Step 2.
  - Run the perf probe at both scales and record it as "Felt base, cached".
  - Show the user the sheets and the numbers.
  - **Stop until they sign off.** Record their sign-off and any changes they ask for in the ledger, and make those changes in this task.
- [ ] **Step 6: Commit.** `git commit -m "Let her raise her mittens in front of her head to wave and cheer."`

### Task 9: The other eleven poses, then checkpoint 2

**Files:**
- Create: `scripts/buffy-art/poses/{typingLeft,typingRight,happy,sleepy,reading,tea,gardening,flustered,tapping,squish,waiting}.mjs`.
- Modify: `overlay/characters/manifest.js` (`posesFront`), `test/buffy-art.test.js`.
- Generated: those 11 poses and their front parts.

Notes:
- Redraw the props in felt: the book, the teacup, the watering can and the plant.
- Flustered's hands sit beside the screen.
- Tapping reaches toward the screen's edge. The pixel face draws the tap itself.

- [ ] **Step 1: Write the failing test.**

```js
test('the art script draws every pose', async () => {
  const all = await drawAll();
  for (const pose of buffy.supportedPoses) assert.ok(all.has(`poses/${pose}.svg`), pose);
});
```

- [ ] **Step 2: Run it.** Run `node --test test/buffy-art.test.js`. Expected: FAIL, with eleven poses missing.
- [ ] **Step 3: Draw the poses.**
  - Run `npm run art:buffy`, then `npm test`.
  - Expected: PASS. The mitten test now covers all 14 poses.
- [ ] **Step 4: Checkpoint 2.**
  - Render the `poses` and `effects` sheets and show the user.
  - **Stop until they sign off,** and record it in the ledger.
- [ ] **Step 5: Commit.** `git commit -m "Redraw the rest of her poses and props in felt."`

### Task 10: Everyday outfits

**Files:**
- Create: `scripts/buffy-art/outfits/{dress,cozy,hoodie,pinafore,pajamas,rainy,overalls,cherry-sundress,tulip-skirt}.mjs`.
- Generated: those 9 outfits.

Notes:
- Each outfit keeps its theme and colour.
- Every built-in preset's description in `BUILTIN_PRESETS` (`overlay/catalog.cjs`) must stay true. For example, Primrose is "cream dress, plum sash, one small bow".
- The hoodie's hood is in the outfit layer, so it sits behind the head.
- Sleeves cap the shoulders.

- [ ] **Step 1: Write the failing test.** Add `the art script draws the everyday outfits`, listing these 9 ids.
- [ ] **Step 2: Run it.** Run `node --test test/buffy-art.test.js`. Expected: FAIL.
- [ ] **Step 3: Draw the outfits.** Run `npm run art:buffy`, then `npm test`. Expected: PASS.
- [ ] **Step 4: Look.** Render the `outfits` and `themes` sheets, and fix anything that clashes with the head or arms.
- [ ] **Step 5: Commit.** `git commit -m "Redraw her everyday outfits in felt and satin."`

### Task 11: Gowns, then checkpoint 3

**Files:**
- Create: `scripts/buffy-art/outfits/{pink-princess,fairy-dress,ballet-tutu,rosebud-ballgown,lavender-lace,moonlit-tulle,starlight,pearl-party,cranberry-bow-dress}.mjs`.
- Generated: those 9 outfits.

- [ ] **Step 1: Write the failing test.** Replace the everyday-outfits test with `the art script draws every outfit`, which covers every entry in `buffy.outfits` except `'none'`.
- [ ] **Step 2: Run it.** Run `node --test test/buffy-art.test.js`. Expected: FAIL.
- [ ] **Step 3: Draw the gowns.** Run `npm run art:buffy`, then `npm test`. Expected: PASS.
- [ ] **Step 4: Checkpoint 3.**
  - Render the `outfits` and `themes` sheets and show the user.
  - **Stop until they sign off,** and record it in the ledger.
- [ ] **Step 5: Commit.** `git commit -m "Redraw her gowns in felt and satin."`

### Task 12: Hats, bows, glasses and wands, then checkpoint 4

**Files:**
- Create: `scripts/buffy-art/accessories/{hat-beret,hat-party,hat-sunhat,bow-pink,bow-lavender,bow-mint,bow-gold,glasses-round,glasses-heart,glasses-star,wand-star,wand-heart}.mjs`.
- Modify: `overlay/characters/manifest.js` (`bowPivot`), `test/buffy-art.test.js`.
- Generated: those 12 accessories.

**Interfaces:**
- Glasses modules export `lenses: { x, y }[]`.
- Bow modules export `pivot: { x, y }`.
- Wand modules export `grip: { x, y }`.

- [ ] **Step 1: Write the failing tests.**

```js
test('every Buffy drawing comes from the art script', async () => {
  // the *.svg files under overlay/characters/buffy (recursive) deep-equal the sorted keys of drawAll()
});
test('glasses frame her eyes', () => { /* every lens is within 3 px of an EYES centre */ });
test('every bow swings around the manifest pivot', () => { /* each bow's pivot deep-equals buffy.bowPivot */ });
test('wands sit in her idle hand', () => { /* grip is within the left idle mitten's radius of IDLE_HANDS[0] */ });
```

- [ ] **Step 2: Run them.** Run `node --test test/buffy-art.test.js`. Expected: FAIL.
- [ ] **Step 3: Draw the accessories.**
  - Set `bowPivot` in the manifest.
  - Run `npm run art:buffy`, then `npm test`. Expected: PASS.
- [ ] **Step 4: Checkpoint 4.**
  - Render every sheet and show the user.
  - **Stop until they sign off,** and record it in the ledger.
- [ ] **Step 5: Commit.** `git commit -m "Redraw her hats, bows, glasses and wands, so every drawing comes from the art script."`

### Task 13: The drawn fallback

**Files:**
- Modify: `overlay/character.js`, in the plum palette, `drawCloudHead`, `drawHeadphones` and `drawPixelFace`.
- Modify: `test/character.test.js`.

This fallback is drawn when her art fails to load.
- Match the felt palette by copying the hex values from `scripts/buffy-art/lib/palette.mjs`. Don't import them.
- It needs no felt texture.
- Other themes keep their hues.

- [ ] **Step 1: Write the failing test.** Add `the fallback uses the felt palette`. It asserts that `BuffyCharacter.colors({ ...LOOK, theme: 'plum' })` returns the fluff, rim and screen colours from `palette.mjs`.
- [ ] **Step 2: Run it.** Run `node --test test/character.test.js`. Expected: FAIL.
- [ ] **Step 3: Update the fallback.**
  - Update the colours and the screen face.
  - Run `npm test`. Expected: PASS.
  - Check the `fallback` sheet.
- [ ] **Step 4: Commit.** `git commit -m "Bring the drawn fallback in line with the felt Buffy."`

### Task 14: Icons, site images, goldens and the final check

**Files:**
- Modify:
  - `overlay/icon.png`, `build/icon.png` and `docs/icon.png`, which stay identical at 512×512
  - `docs/buffy.png`, at 300×314
  - `docs/shots/{buffy,overlay,compose,settings}.png`
  - `docs/index.html`
  - `test/goldens/win32/{compact,settings-thumb}.png`.

- [ ] **Step 1: The icons.**
  - Render the `icon` sheet, and check that her face reads when it's scaled down to 16, 24 and 32 px.
  - Copy it to all three icon paths.
- [ ] **Step 2: The site images.**
  - `docs/buffy.png` is a 300×314 cell of the default look.
  - `docs/shots/buffy.png` is an 880×1120 cell.
  - Re-shoot `overlay.png`, `compose.png` and `settings.png` the way commit 44b9d7c did: seeded preferences, `--shot-fixture`, and the default look.
  - If the screenshot fixture still sends her to sleep, use the mock's workaround for these captures only: no idle hobbies and a long sleep timer.
- [ ] **Step 3: Update `docs/index.html`.**
  - Bump the `?v=` value on every image that changed, and update the alt text that describes her.
  - If `git status` shows `README.md` with the user's edits, leave it alone and list the README alt-text changes for the user instead.
- [ ] **Step 4: The goldens.** Run `UPDATE_GOLDENS=1 npm run test:shots`, then `npm test`. Expected: PASS.
- [ ] **Step 5: Final perf.**
  - Run the probe at both scales and record it as "Final".
  - Both must be within the bar in Global Constraints.
  - If either isn't, simplify the felt (fewer blur passes, cheaper noise), then regenerate and measure again.
- [ ] **Step 6: Final sign-off.**
  - Show the user the brand images and the perf table.
  - **Stop until they sign off.**
- [ ] **Step 7: Commit.** `git commit -m "Show the felt Buffy in her icon, the site and the golden shots."`
