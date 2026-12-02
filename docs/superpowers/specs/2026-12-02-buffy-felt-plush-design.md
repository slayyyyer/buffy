# Buffy felt-plush redesign

Status: approved by the user, 2026-12-02.

This follows `2026-11-19-buffy-character-redesign.md`, which produced the plush pink robot Buffy that shipped in 3.4.0.

## Intent

The user wants Buffy "cuter and girlier" ("she should slay"): "less little girl, more of the original direction that buffy is now but way cuter and way girlier". They shared a reference image of a plush pink robot and asked to make Buffy look more like it, "same art style". That means a soft felt toy rather than today's flat vector shapes.

A mock-up was built for this conversation: a throwaway copy of the app, drawing new art. The user approved its look on 2026-12-02. That mock is the target for every Buffy drawing.

The mock's renders and the code that drew them are in `2026-12-02-buffy-felt-plush/`, next to this file:
- `mock-closeup.png`: the main view.
- `mock-overlay.png`, `mock-compact.png`, `mock-thumb.png`: the overlay, compact mode and the companion picker thumbnail.

The reference image itself isn't checked in, since we don't know who owns it. The mock stands in for it.

## The approved look

- **Head:** a big felt cloud, about two-thirds of her height.
  - A hot-pink rim with a stepped, pixel-staircase outline.
  - Inside it, light-pink fluff made of soft round bumps, lighter at the crown and shaded toward the chin.
  - The felt finish: fuzzy edges, soft inner shading, fine grain.
- **Headphones:** glossy pink cups with pale centres, one on each side of the head.
- **Screen:** dark plum, with stepped pixel corners and a hot-pink bezel. It sits low in the head and has one soft highlight at the top right.
- **Face:** pixel art on the screen's own grid.
  - Cream eyes that warm to pink at the bottom.
  - Tall pupils that run from dark plum to red-pink.
  - A white "+" sparkle and a catch-light in each eye.
  - A pink "u" mouth, and three blush dashes beside each eye.
  - A soft glow over the whole face.
- **Body:**
  - A small felt torso.
  - Chunky light-pink mitten arms with wavy hot-pink cuffs, coming out from under the sleeves.
  - Hot-pink boots with stepped soles.
- **Blue princess dress:** blue satin with puff sleeves, a lace collar and hem, a heart brooch and a bow.
- **Tiara:** gold, with pink heart gems and pearls.

Two known gaps in the mock can be closed while redrawing:
- The dress is a little narrower than in the reference.
- The rim's edge is a bit hairier than the reference's smooth felt seam.

## Goals

- Redraw every Buffy drawing in this style, so no look a user can pick mixes old and new art:
  - the base
  - all 14 poses
  - all 19 outfits
  - all 12 accessories, plus a new tiara.
- Make her face pixel art, with a pixel version of every expression she has today.
- Keep her no more expensive to run than she is today. She sits on screen all day, so CPU use, battery and fan noise matter.
- Make her read well everywhere she's shown:
  - the overlay at window scale 1 and 1.75
  - compact mode
  - the companion picker thumbnail
  - the wardrobe previews
  - all seven themes.
- Show the new Buffy in the app icon, `docs/buffy.png` and the site screenshots.

## Non-goals

- The other 22 companions, and the wardrobe and settings screens themselves.
- Behaviour:
  - Her states, pose choices, hobbies and animation timing stay as they are.
  - Effects keep their behaviour and timing, but move to fit the new head (see Effects).
- The wardrobe's contents. No outfit or accessory is renamed or removed, so saved looks keep working. The only additions are the tiara and one built-in preset.

## Anti-goals

The work has failed, even if it technically works, if any of these happen:
- She reads as a doll or a little girl. The user rejected that direction: she's a plush robot.
- Any piece looks crude or flat, the way plain code-drawn shapes do. The user disliked rough mock-ups; every piece needs the mock's felt and satin finish.
- Old flat art and new felt art show up together in a look a user can pick.
- She makes the machine work noticeably harder than today.
- Texture turns to noise at small sizes, or her expressions stop reading in compact mode or the thumbnail.

## Constraints

- **Renderer:**
  - Buffy uses the layered renderer (`overlay/character-system.js`): SVG layers on a 512×640 canvas, at the paths `overlay/characters/manifest.js` lists.
  - Manifest keys and wardrobe ids stay as they are. New keys may be added.
- **Self-contained files:**
  - Each SVG is loaded as an image, so it can't use anything from another file.
  - Every file carries its own filters and gradients.
- **Dependencies:** no new runtime dependencies. The art script runs on plain Node.
- **Frame rate:** the overlay redraws every animation frame (`requestAnimationFrame` in `overlay/renderer.js`).
- **Golden screenshots:** the compact and settings-thumb goldens in `test/golden-shots.test.js` will change on purpose. Re-record them once the new look is signed off.
- **Built-in presets:** the presets in `overlay/catalog.cjs` describe outfits in words, for example "cream dress, plum sash, one small bow". Either keep each outfit true to its description or update the words.
- **Uncommitted work:** the user has uncommitted edits in `README.md` and an untracked `RELEASING.md`. Don't overwrite them.

## Approaches

### How the drawings get made

- **An art script in the repo (chosen; my call, since the user left the how to me).**
  - One Node script draws every Buffy SVG from shared parts: the felt recipe, the palette, the head and screen geometry, mirroring, and the anchor points.
  - The mock was made this way, and it matched the reference closely.
  - The shared parts keep about 50 drawings consistent, and a palette or felt tweak reaches every file on the next run.
  - The cost: the art becomes code. A hand edit to a generated SVG is lost on the next run unless it moves into the script.
- **Hand-edited SVG files, as today.**
  - No script to learn.
  - But the felt filters and head geometry would be copied into about 50 files, and the copies would drift as outfits get drawn one by one.

### Keeping her smooth

- **Draw each layer into a bitmap once, then reuse it (chosen; my call).**
  - When her look, theme or size changes, each layer is rendered once at the size it's shown.
  - Every frame after that only copies those bitmaps.
  - The SVGs stay the source, and nothing extra ships.
- **Ready-made PNGs.**
  - Just as fast while she runs.
  - But it needs images for each window scale and pixel density, an extra build step, and much bigger assets.
- **Draw the SVGs live every frame, as today.**
  - The simplest option.
  - But the felt filters (noise, displacement and several blurs) cost many times what today's art does, at up to 60 frames a second, all day.

## Design

### Art script

- **Location (my call):** `scripts/buffy-art/`, with the entry point `scripts/buffy-art/draw.mjs`.
  - `npm run art:buffy` writes every file under `overlay/characters/buffy/`.
  - The generated SVGs are committed, so the app and packaging don't change.
- **Structure:** shared modules for the felt filter recipe, the palette, the head, screen and anchor geometry, and the body, plus one module each for poses, outfits and accessories. The exact split is the builder's call.
- **Repeatable output:**
  - Randomness is seeded, so every run produces byte-identical files.
  - A test runs the script into a temp folder and fails if any committed SVG differs, so a hand edit can't be silently lost.
  - The same test checks that every asset the manifest names exists.
- **Starting point:** `2026-12-02-buffy-felt-plush/mock-art.mjs`.
  - It already draws the body and head (as one base file), the idle arms, the blue princess dress and the tiara.
  - Its `felt()` filter is the approved recipe, and so is its head-building code: the stepped rim, the inset fluff, and the edge bumps sampled along the rim's corners and kept clear of it.
  - It draws in the reference image's coordinates and maps them onto the canvas with `matrix(1.3 0 0 1.3 -110.6 53)`. The builder may keep that or switch to canvas coordinates.

### Anchors

These are on the 512×640 canvas, taken from the mock.

| Part | Where |
|---|---|
| Head with headphones | x ≈ 32–480, y ≈ 123–433; full width down to y ≈ 388, then rounding in to x ≈ 129–383 at the chin |
| Screen and face box | centre (256, 341), 252×126 (today: centre (256, 279), 224×136) |
| Face pixel grid | 56×28 cells, 4.5 px each; the screen's stepped corners are 8, 6, 4, 3, 2, 2, 1, 1 cells |
| Eyes | centres ≈ (190, 350) and (322, 350), each ≈ 49×66 |
| Idle arms | centred ≈ (147, 482) and (365, 482), with the mittens at the outer ends |
| Torso | x ≈ 199–318, y ≈ 426–511 |
| Boots | x ≈ 153–359, y ≈ 518–589 |
| Tiara | x ≈ 151–361, y ≈ 144–226 |

The thumbnail crop (`thumbCrop`, the top 512×512) still frames her head and torso. That was checked in `mock-thumb.png`.

### Layers and draw order

Today's order:
1. base
2. outfit
3. pose (the arms)
4. face
5. glasses, hat, bow, wand
6. effects and the thought bubble.

The new order:
1. **Body:** `base.svg`, which now holds only the torso and boots.
2. **Pose, back part:** the arms, drawn under the outfit so the sleeves cap the shoulders.
3. **Outfit:** tinted by the theme, as today.
4. **Head:** a new layer, `head.svg`, with the head, headphones and screen. A new manifest key, `head`, points to it.
   - Drawing it after the outfit tucks every neckline under her chin. The approved mock drew the head first, and its dress overlapped the chin by about 10 px.
   - It also lets hoods and high collars go behind the head.
5. **Pose, front part (optional):** a new optional file per pose, `poses/<pose>-front.svg`, listed in a new manifest map. It holds:
   - hands and props that cross in front of the dress, such as typing hands, the teacup, the book and the watering can
   - raised mittens (see below).
6. **Face and accessories:** the face, then glasses, hat, bow and wand. Effects and the thought bubble come last.

Pose art never covers the screen, because the face is drawn on top of it.

**Raised arms (my call).** Five of today's poses lift her hands into the space the big head now fills:
- **celebrate:** a V, with the hands at y ≈ 274
- **happy:** hands at y ≈ 298; the stretch hobby uses this pose too
- **wave:** the hand at about (418, 300)
- **tapping:** reaching toward the screen
- **flustered:** hands at the cheeks, (156, 320) and (356, 320), which is on the new screen.

In the new art:
- Raised mittens come up in front of the lower head and its sides, the way a plush toy's stubby arms rest against its head.
- They stay off the screen, so flustered's hands sit beside it rather than on it.
- Each arm is drawn whole, then cut into its back and front parts after the felt filter is applied, so the cut leaves no seam.
- Wave and celebrate are drawn in step 1, so the user sees this treatment before the other poses are drawn.

**Compact mode** now draws the idle pose's back part. Today it skips the pose layer, and the new body looks wrong without arms. Otherwise compact mode is unchanged: no front part, no wand, and effects as today.

### Face

- **Manifest changes:**
  - Buffy's face box moves to centre (256, 341), 252×126.
  - Her entry gains `pixelFace: { cols: 56, rows: 28 }`.
  - When `pixelFace` is set, the renderer draws the pixel face. Characters without it keep today's vector face.
- **How it's drawn:**
  - Each frame's face is drawn cell by cell on a tiny 56×28 bitmap.
  - That bitmap is scaled up nearest-neighbour, so cells stay square and crisp, and then gets a soft glow.
  - One eye is drawn and mirrored, so the face is always symmetric.
  - Start from `drawPixelFace` in `2026-12-02-buffy-felt-plush/mock-renderer-patch.mjs`.
- **Expressions:** every expression today's `drawFace` (in `overlay/character-system.js`) has gets a pixel version:
  - open eyes that follow the cursor, with the pupils shifting up to one cell, plus blinking
  - happy ^ ^ arches for done, wave, hobbies and celebrate
  - the hello sequence: a surprised sparkle, then heart eyes, then the arches
  - sleepy and offline
  - flustered and error, which use spiral eyes today
  - squish, waiting and tapping
  - every mouth: the "u" smile, the open smile, needs-you, flustered's wobble and the rest
  - the screen's blush shimmer, and the working detail.

  Reduced motion follows today's rules.
- **Small sizes:**
  - Her eyes and mouth must still read in compact mode, where a cell is about 2 px, and in the picker thumbnail.
  - Where a one-cell detail vanishes at those sizes, a simpler variant is fine.

### Effects

`drawStateEffects` places its effects at fixed fractions of the frame, sized for the old head. On the new head they land in the wrong places:
- The needs-you ring, which also shows whenever requests are pending, is centred at (256, 218). Its lower arc would cut across the bottom of the new screen and her chin.
- The tapping hand and its ripples would land in the fluff above and to the right of the screen.
- The squish puffs would land on the headphones.

Changes (my call):
- Anchor every effect to the head and screen, using the manifest's face box, instead of to the frame.
- Behaviour and timing stay as they are.
- Anything drawn on the screen becomes pixel art on the face grid, including the little tapping hand.
- Effects around her keep their current look: the ring, the pending badge, sparkles, hearts, confetti and the zzz.
- Check that the thought bubble and the name pill still clear the new head. The pill already places itself from the drawn head (`measureHeadTop` in `overlay/renderer.js`).

### Accessories

- **Tiara:** a new hat, `tiara`.
  - Add it to the manifest's hat list and assets.
  - Add it to `overlay/catalog.cjs` and `overlay/wardrobe-catalog.cjs`, labelled "Tiara" with a gold and pink swatch.
  - Update the tests that list hats.
- **Hats** (beret, party hat, sun hat): redrawn in felt and satin to sit on the new crown.
- **Bows** (pink, lavender, mint, gold): redrawn for the cloud head.
  - The bow swings around a pivot that's hard-coded at (389, 160) in `character-system.js`.
  - That pivot moves into the manifest, so the art and its pivot change together.
- **Glasses** (round, heart, star): redrawn to frame the new eyes on the screen.
- **Wands** (star, heart): redrawn to sit in the new idle hand.

### Default look (my call)

- **New installs** start in the reference's look: the blue princess dress, the tiara, no bow, and the plum theme. Three places spell out that default and must change together:
  - `defaultCharacterPrefs` in `src/prefs.js`, which is the look that gets saved
  - the look `overlay/renderer.js` shows before preferences load. Today it's the dress plus a pink bow, so the old default would flash at startup.
  - the manifest's `defaultLook`, kept in step with the other two.
- **Upgraded installs** keep their saved look, redrawn in the new style. Preferences store the whole look, so there's no migration.
- **A new built-in preset** with the reference look gives everyone one click to it. The builder names it.
- **The catalog's defaults** stay as the first item of each list. They drive the picker thumbnail and the fallback for invalid values, so the thumbnail shows her without an outfit, like every other companion and like `mock-thumb.png`.

### Themes

These don't change: a theme tints only the outfit, so her body, head and face stay pink. Check all seven themes with the default look.

### Bitmap cache

- **Caching each layer:**
  - The renderer draws each SVG layer into an offscreen canvas at the pixel size it's shown at: layout size × device pixel ratio.
  - Outfits get their theme filter in that same one-time draw.
  - The cache key is the asset, the pixel size, the crop and the filter.
- **Each frame:**
  - Only the cached bitmaps get drawn.
  - The breathe, squish, hop and tilt transforms still apply on top, as today.
- **Keeping it fresh:**
  - Entries for other sizes, themes and looks are dropped.
  - The cache warms up when a look is picked, so switching outfits doesn't stutter.
- **Face glow:** cached per face frame too. The mock blurs it live on every frame.
- **Where it lives:** in the shared renderer, so the overlay, compact mode, the settings thumbnails and the wardrobe previews all benefit.
- **The bar:**
  - Measure renderer CPU and frame time with Buffy idle, before and after, at window scale 1 and 1.75.
  - After must be no worse than today's art drawn live.
  - If the felt can't meet that, simplify the felt (fewer blur passes, cheaper noise) rather than drop the cache.

### Fallback drawing

`overlay/character.js` draws Buffy from code when her art fails to load. It gets the new colours and a simple screen face. It needs no felt.

### Icons and site images

- **App icons:** `overlay/icon.png`, `build/icon.png` and `docs/icon.png` show the new head and face. Felt detail is optional at icon sizes, but the face must read at 16–32 px.
- **Site images:** `docs/buffy.png` and the 12 screenshots in `docs/shots/` are redone with the new look.
- **Alt text:** update it in `docs/index.html` and `README.md` to describe her. Mind the uncommitted `README.md` edits.

### Checking the work

- **Review sheets:** rendered by the real app, the way the mock's renders were. They cover:
  - every pose in the default look
  - every outfit in the idle pose
  - every accessory
  - all seven themes
  - the needs-you, pending and tapping effects
  - compact mode, the picker thumbnail and a wardrobe preview
  - window scales 1 and 1.75.
- **Sign-off:** the user signs off on the sheets before the golden screenshots are re-recorded (`UPDATE_GOLDENS=1 npm run test:shots`).
- **Tests:** `npm test` passes, including the art-script check, the manifest and catalog tests, and the golden shots.
- **Known issue:** in screenshot runs, Buffy can start out asleep. Her idle scheduler starts on the real clock while the screenshot clock is frozen. That's being looked at in its own session. Until it's fixed, review renders need the mock's workaround: no idle hobbies and a long sleep timer, for the render only.

### Rollout

- **One release:** all of this ships in one release, so no release mixes old and new art. Work happens on a branch.
- **Suggested order:**
  1. The art script with the body and head, the face, the idle arms, wave and celebrate, the blue princess dress, the tiara, the re-anchored effects, and the bitmap cache.
  2. The remaining poses.
  3. The remaining outfits.
  4. The remaining accessories.
  5. The fallback drawing, icons, site images and goldens.
- **Reviews:** the user reviews sheets after each of steps 1 to 4.

## Calls I made

Check these while reading:
- The art comes from a script in the repo, and the SVGs it writes are committed.
- Layers are cached as bitmaps, rather than shipped as PNGs or drawn live.
- The head is its own layer, drawn over the outfit.
- Raised mittens rest in front of the lower head and never cover the screen. Wave and celebrate come first so the user can judge them.
- Poses can have a front part, drawn over the dress and head.
- Effects move to fit the new head, and anything on the screen becomes pixel art.
- New installs start in the blue princess dress and tiara. Existing users keep their look, and a new preset offers the reference look.
- The picker thumbnail shows her without an outfit, like the other companions.
- Compact mode shows her idle arms.
- The bow's pivot moves into the manifest.
- The icons and site images are part of this work.
- The reference image stays out of the repo.

## Left to the builder

These are the builder's to settle, within the approved look:
- how the art script is split into modules, and its exact geometry and palette
- which parts of each pose go in front
- the pixel layout of each expression
- how the cache evicts entries and how the face glow is cached
- the name of the new preset
- how the site screenshots get regenerated
- how each existing outfit translates into felt and satin. Each one should still read as itself: the hoodie stays a hoodie, and the Primrose preset's "cream dress, plum sash" stays true.
