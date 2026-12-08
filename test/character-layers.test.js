import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

import { loadClassic } from './helpers/classic.js';
import { recordingContext } from './helpers/recording-context.js';

const SIZE = { width: 512, height: 640 };

function doll(id, extra = {}) {
  return {
    id,
    renderer: 'layered',
    size: SIZE,
    base: `${id}/base.svg`,
    poses: { idle: `${id}/poses/idle.svg`, wave: `${id}/poses/wave.svg` },
    outfitAssets: { gown: `${id}/outfits/gown.svg` },
    accessoryAssets: {
      glasses: { round: `${id}/glasses.svg` },
      hat: { tiara: `${id}/tiara.svg` },
      bow: { pink: `${id}/bow.svg` },
      wand: { star: `${id}/wand.svg` },
    },
    // A character names the pieces it offers; this one offers all it has.
    accessories: { glasses: ['none', 'round'], hat: ['none', 'tiara'], bow: ['none', 'pink'], wand: ['none', 'star'] },
    ...extra,
  };
}

const manifest = {
  characters: [
    doll('doll', {
      head: 'doll/head.svg',
      posesFront: { wave: 'doll/poses/wave-front.svg' },
      compactPose: 'idle',
      bowPivot: { x: 100, y: 50 },
    }),
    doll('plain'),
  ],
};

const code = fs.readFileSync(new URL('../overlay/character-system.js', import.meta.url), 'utf8');

const cacheCode = fs.readFileSync(new URL('../overlay/layer-cache.js', import.meta.url), 'utf8');

function load({ failing = new Set(), legacy = null, cache = false, idleQueue = null, pixelFace = null, requestIdleCallback = null, cancelIdleCallback = null, clock = null } = {}) {
  const requested = [];
  class FakeImage {
    set src(value) {
      this._src = value;
      requested.push(value);
      setTimeout(() => (failing.has(value) ? this.onerror?.() : this.onload?.()), 0);
    }
    get src() {
      return this._src;
    }
  }
  const created = [];
  const sandbox = { console, Image: FakeImage, BUFFY_MANIFEST: manifest, BuffyCharacter: legacy, setTimeout };
  // Warm waits on setTimeout when there is no requestIdleCallback; a test can drive it by hand.
  if (idleQueue) sandbox.setTimeout = (fn) => idleQueue.push(fn);
  if (requestIdleCallback) sandbox.requestIdleCallback = requestIdleCallback;
  if (cancelIdleCallback) sandbox.cancelIdleCallback = cancelIdleCallback;
  if (pixelFace) sandbox.BuffyPixelFace = pixelFace;
  // The layer cache ages its bitmaps on performance.now(); a test can move it.
  if (clock) sandbox.performance = { now: () => clock.time };
  if (cache) {
    sandbox.document = {
      createElement: () => {
        const { ctx, calls } = recordingContext();
        const canvas = { width: 0, height: 0, calls, getContext: () => ctx };
        created.push(canvas);
        return canvas;
      },
    };
  }
  const context = vm.createContext(sandbox);
  let layers = null;
  if (cache) {
    vm.runInContext(cacheCode, context);
    // Keep hold of the cache the character system makes, so a test can count it.
    const { createLayerCache } = context.BuffyLayerCache;
    context.BuffyLayerCache.createLayerCache = (options) => (layers = createLayerCache(options));
  }
  vm.runInContext(code, context);
  return { characters: context.BuffyCharacters, requested, created, layers };
}

const drawn = (calls) => calls.filter((c) => c.name === 'drawImage').map((c) => c.args[0].src);

const LOOK = { outfit: 'gown', bow: 'pink', hat: 'tiara', glasses: 'round', wand: 'star' };

async function render(characterId, options = {}, loadOptions) {
  const { characters, requested } = load(loadOptions);
  await characters.preload(characterId);
  const { ctx, calls } = recordingContext();
  characters.draw(ctx, { characterId, look: LOOK, width: 512, height: 640 / 0.96, ...options });
  return { calls, requested };
}

test('layered characters draw body, arms, outfit, head, front arms, then head accessories', async () => {
  const { calls } = await render('doll', { poseOverride: 'wave' });
  assert.deepEqual(drawn(calls), [
    'characters/doll/base.svg', 'characters/doll/poses/wave.svg', 'characters/doll/outfits/gown.svg',
    'characters/doll/head.svg', 'characters/doll/poses/wave-front.svg',
    'characters/doll/glasses.svg', 'characters/doll/tiara.svg', 'characters/doll/bow.svg',
  ]);
});

test('compact mode keeps the idle arms and skips front parts and the wand', async () => {
  const { calls } = await render('doll', { compact: true, poseOverride: 'wave' });
  assert.deepEqual(drawn(calls), [
    'characters/doll/base.svg', 'characters/doll/poses/idle.svg', 'characters/doll/outfits/gown.svg',
    'characters/doll/head.svg', 'characters/doll/glasses.svg', 'characters/doll/tiara.svg', 'characters/doll/bow.svg',
  ]);
});

test('a character with a head but no compact pose keeps its idle arms in compact, and warming builds them', async () => {
  manifest.characters.push(doll('headed', { head: 'headed/head.svg' }));
  try {
    const { calls } = await render('headed', { compact: true, poseOverride: 'wave' });
    assert.deepEqual(drawn(calls).slice(0, 2), ['characters/headed/base.svg', 'characters/headed/poses/idle.svg']);
    const { characters, created } = load({ cache: true });
    const { ctx } = recordingContext();
    const options = { characterId: 'headed', look: LOOK, width: 512, height: 640 / 0.96, compact: true, poseOverride: 'wave' };
    await characters.warm(ctx, options);
    const built = created.length;
    characters.draw(ctx, options);
    assert.equal(created.length, built, 'the frame builds a layer the warm-up did not');
  } finally {
    manifest.characters.pop();
  }
});

test('the wand still comes after the bow when she idles with a head layer', async () => {
  const { calls } = await render('doll', { poseOverride: 'idle' });
  assert.equal(drawn(calls).at(-1), 'characters/doll/wand.svg');
});

test("characters without a head layer draw in today's order", async () => {
  const { calls } = await render('plain', { poseOverride: 'wave' });
  assert.deepEqual(drawn(calls), [
    'characters/plain/base.svg', 'characters/plain/outfits/gown.svg', 'characters/plain/poses/wave.svg',
    'characters/plain/glasses.svg', 'characters/plain/tiara.svg', 'characters/plain/bow.svg',
  ]);
});

test('the bow swings around the manifest pivot', async () => {
  const { calls } = await render('doll', { poseOverride: 'wave' });
  const bowAt = calls.findIndex((c) => c.name === 'drawImage' && c.args[0].src.endsWith('bow.svg'));
  const translates = calls.slice(0, bowAt).filter((c) => c.name === 'translate');
  assert.deepEqual(translates.at(-2).args, [100, 50]);
  assert.deepEqual(translates.at(-1).args, [-100, -50]);
});

test('without a bowPivot the bow keeps the built-in pivot', async () => {
  const { calls } = await render('plain', { poseOverride: 'wave' });
  const bowAt = calls.findIndex((c) => c.name === 'drawImage' && c.args[0].src.endsWith('bow.svg'));
  const translates = calls.slice(0, bowAt).filter((c) => c.name === 'translate');
  assert.deepEqual(translates.at(-2).args, [389, 160]);
});

test('preload fetches the head and the front arms', async () => {
  const { characters, requested } = load();
  await characters.preload('doll');
  assert.ok(requested.includes('characters/doll/head.svg'));
  assert.ok(requested.includes('characters/doll/poses/wave-front.svg'));
});

test('a missing head layer falls back to the drawn character', async () => {
  const calls = [];
  const spy = { calls, draw: (...args) => calls.push(args) };
  const { calls: recorded } = await render('doll', {}, { failing: new Set(['characters/doll/head.svg']), legacy: spy });
  assert.equal(spy.calls.length, 1);
  assert.equal(drawn(recorded).length, 0);
});

const sizes = (created) => [...new Set(created.map((c) => `${c.width},${c.height}`))];

test('bitmaps are built at device pixels', async () => {
  const { characters, created } = load({ cache: true });
  await characters.preload('doll');
  const { ctx } = recordingContext({ scale: 2 });
  characters.draw(ctx, { characterId: 'doll', look: LOOK, width: 512, height: 640 / 0.96, poseOverride: 'idle' });
  assert.ok(created.length > 0);
  assert.deepEqual(sizes(created), ['1024,1280']);
});

// Her bitmaps are sized from the page's transform, read before her own sway,
// breath and bob scale and turn her: read after them, every frame would build
// every layer again.
test('frames reuse her bitmaps at the device pixel ratio while she breathes, bobs and sways', async () => {
  const { characters, created } = load({ cache: true });
  await characters.preload('doll');
  // The renderer sets the device pixel ratio once, as it sizes the canvas.
  const { ctx } = recordingContext({ scale: 2 });
  const frame = (now, state) => characters.draw(ctx, { characterId: 'doll', look: LOOK, width: 512, height: 640 / 0.96, state, now, stateSince: 0, poseOverride: 'idle' });
  frame(0, 'idle');
  const built = created.length;
  assert.deepEqual(sizes(created), ['1024,1280']);
  for (const state of ['idle', 'hello', 'needs-you', 'error']) {
    for (let now = 37; now < 3000; now += 211) frame(now, state);
  }
  assert.equal(created.length, built, 'a frame built a layer again');
  assert.deepEqual(ctx.getTransform(), { a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }, 'a frame left its transform behind');
});

test('alternating typing poses reuses their bitmaps', async () => {
  const typing = doll('typer', { poses: { idle: 'typer/idle.svg', typingLeft: 'typer/left.svg', typingRight: 'typer/right.svg' } });
  manifest.characters.push(typing);
  try {
    const { characters, created } = load({ cache: true });
    await characters.preload('typer');
    const { ctx } = recordingContext();
    const frame = (now) => characters.draw(ctx, { characterId: 'typer', look: LOOK, state: 'working', now, width: 512, height: 640 / 0.96 });
    frame(0);
    frame(300);
    const afterTwo = created.length;
    frame(600);
    frame(900);
    assert.equal(created.length, afterTwo);
  } finally {
    manifest.characters.pop();
  }
});

test('warming builds the bitmaps a look needs, so the next draw builds none', async () => {
  const { characters, created } = load({ cache: true });
  const { ctx, calls } = recordingContext();
  const options = { characterId: 'doll', look: LOOK, width: 512, height: 640 / 0.96, poseOverride: 'wave' };
  await characters.warm(ctx, options);
  assert.equal(calls.filter((c) => c.name === 'drawImage').length, 0);
  const built = created.length;
  assert.ok(built >= 8);
  characters.draw(ctx, options);
  assert.equal(created.length, built);
});

test('warming a new look while the old one keeps drawing leaves the next draw nothing to build', async () => {
  const big = doll('big', {
    head: 'big/head.svg',
    poses: { idle: 'big/idle.svg', typingLeft: 'big/left.svg', typingRight: 'big/right.svg' },
    posesFront: { typingLeft: 'big/front-left.svg', typingRight: 'big/front-right.svg' },
  });
  manifest.characters.push(big);
  try {
    const idleQueue = [];
    const { characters, created } = load({ cache: true, idleQueue });
    await characters.preload('doll');
    await characters.preload('big');
    const { ctx } = recordingContext();
    const size = { width: 512, height: 640 / 0.96 };
    const lookA = { characterId: 'doll', look: LOOK, poseOverride: 'idle', ...size };
    const lookB = { characterId: 'big', look: LOOK, state: 'working', ...size };

    characters.draw(ctx, lookA);
    const builtForA = created.length;
    let done = false;
    const warming = characters.warm(ctx, lookB).then(() => {
      done = true;
    });
    while (!done) {
      characters.draw(ctx, lookA); // the old look keeps drawing between idle slots
      idleQueue.shift()?.();
      await new Promise((resolve) => setImmediate(resolve));
    }
    await warming;
    const builtAfterWarm = created.length;
    // Both looks together are more than 16 bitmaps, so a 16-entry cache would have dropped some.
    assert.ok(builtAfterWarm > 16);
    assert.ok(builtAfterWarm > builtForA);
    characters.draw(ctx, lookA);
    assert.equal(created.length, builtAfterWarm, 'drawing the old look rebuilt something');
    characters.draw(ctx, lookB);
    assert.equal(created.length, builtAfterWarm, 'the new look was not fully warmed');
  } finally {
    manifest.characters.pop();
  }
});

const turn = () => new Promise((resolve) => setImmediate(resolve));

// Whether a promise settles within `ms`, without waiting for ever on one that never does.
const settles = (promise, ms = 1000) => Promise.race([
  promise.then(() => 'settled', () => 'settled'),
  new Promise((resolve) => setTimeout(resolve, ms, 'still pending')),
]);

// Run a warm-up whose idle slots the test hands out one at a time, and count the slots it used.
async function slotsUsed(warming, slots) {
  let done = false;
  warming.then(() => {
    done = true;
  });
  let used = 0;
  for (let step = 0; step < 100 && !done; step += 1) {
    const slot = slots.shift();
    if (slot) {
      used += 1;
      slot();
    }
    await turn();
  }
  return { done, used };
}

const WAVE = { characterId: 'doll', look: LOOK, width: 512, height: 640 / 0.96, poseOverride: 'wave' };

test('warming finishes when idle callbacks come only on their timeout', async () => {
  // A frame loop that fills every frame leaves no idle time, so an idle
  // callback then runs only when its timeout runs out.
  const timeouts = [];
  const requestIdleCallback = (fn, options) => {
    if (options?.timeout === undefined) return;
    timeouts.push(options.timeout);
    setTimeout(fn, 0);
  };
  const { characters, created } = load({ cache: true, requestIdleCallback });
  const { ctx } = recordingContext();
  assert.equal(await settles(characters.warm(ctx, WAVE)), 'settled');
  assert.ok(created.length >= 8);
  assert.deepEqual([...new Set(timeouts)], [100]);
});

test('warming waits for an idle slot only for a layer the cache does not hold', async () => {
  const slots = [];
  const { characters, created } = load({ cache: true, requestIdleCallback: (fn) => slots.push(fn) });
  await characters.preload('doll');
  const { ctx } = recordingContext();
  characters.draw(ctx, WAVE);
  const built = created.length;
  assert.deepEqual(await slotsUsed(characters.warm(ctx, WAVE), slots), { done: true, used: 0 }, 'a look already drawn');
  assert.equal(created.length, built);
  // A theme change re-tints the outfit alone, so only its layer waits.
  const mint = { ...WAVE, look: { ...LOOK, theme: 'mint' } };
  assert.deepEqual(await slotsUsed(characters.warm(ctx, mint), slots), { done: true, used: 1 }, 'a theme change');
  assert.equal(created.length, built + 1);
});

test('a warm-up a newer one replaced builds nothing more', async () => {
  const slots = [];
  const { characters, created } = load({ cache: true, requestIdleCallback: (fn) => slots.push(fn) });
  await characters.preload('doll');
  const { ctx } = recordingContext();
  const replaced = new AbortController();
  let done = false;
  characters.warm(ctx, WAVE, { signal: replaced.signal }).then(() => {
    done = true;
  });
  await turn();
  for (let step = 0; step < 2; step += 1) {
    slots.shift()();
    await turn();
  }
  assert.equal(created.length, 2);
  replaced.abort();
  for (let step = 0; step < 20 && !done; step += 1) {
    slots.shift()?.();
    await turn();
  }
  assert.equal(done, true, 'the replaced warm-up ends');
  assert.equal(created.length, 2, 'and builds nothing after it was replaced');
});

test('a patient warm-up waits for real idle time only, and an abort lets go of its wait', async () => {
  const asked = [];
  const cancelled = [];
  const requestIdleCallback = (fn, options) => asked.push({ fn, options });
  const cancelIdleCallback = (id) => cancelled.push(id);
  const { characters, created } = load({ cache: true, requestIdleCallback, cancelIdleCallback });
  await characters.preload('doll');
  const { ctx } = recordingContext();
  const job = new AbortController();
  let done = false;
  characters.warm(ctx, WAVE, { signal: job.signal, patient: true }).then(() => {
    done = true;
  });
  await turn();
  assert.equal(asked.length, 1);
  assert.equal(asked[0].options?.timeout, undefined, 'no timeout: it waits for idle time however long that takes');
  job.abort();
  await turn();
  assert.equal(done, true, 'an abort ends the wait');
  assert.deepEqual(cancelled, [1], 'and cancels the idle callback it was waiting on');
  assert.equal(created.length, 0);
});

test('drawing a custom sprite still lets aged bitmaps go', async () => {
  const clock = { time: 0 };
  const { characters, layers } = load({ cache: true, clock });
  await characters.preload('doll');
  const { ctx } = recordingContext();
  characters.draw(ctx, WAVE);
  assert.ok(layers.size() >= 8);
  clock.time = 31_000;
  characters.draw(ctx, { ...WAVE, customImage: { naturalWidth: 64, naturalHeight: 80 } });
  assert.equal(layers.size(), 0, 'the custom sprite path touches no layer, yet the aged ones are dropped');
});

test('her bitmaps do not age while aging is paused', async () => {
  const clock = { time: 0 };
  const { characters, created } = load({ cache: true, clock });
  await characters.preload('doll');
  const { ctx } = recordingContext();
  characters.draw(ctx, WAVE);
  const built = created.length;
  characters.pauseAging();
  clock.time = 120_000;
  characters.resumeAging();
  characters.draw(ctx, WAVE);
  assert.equal(created.length, built);
});

test('trimming keeps what the given frames draw, and lets everything else go', async () => {
  const { characters, created, layers } = load({ cache: true });
  await characters.preload('doll');
  const { ctx } = recordingContext();
  const idle = { ...WAVE, poseOverride: 'idle' };
  characters.draw(ctx, WAVE);
  characters.draw(ctx, idle);
  const built = created.length;
  characters.trim(ctx, [idle]);
  assert.equal(layers.size(), 8, 'base, idle arms, gown, head, glasses, tiara, bow and wand');
  characters.draw(ctx, idle);
  assert.equal(created.length, built, 'what the frame draws is kept');
  characters.draw(ctx, WAVE);
  assert.equal(created.length, built + 2, 'the waving arms were let go');
});

test('a pixel-face character hands its face box to the pixel face', async () => {
  const screen = doll('screen', { face: { x: 256, y: 341, width: 252, height: 126 }, pixelFace: { cols: 56, rows: 28 } });
  manifest.characters.push(screen);
  try {
    const faces = [];
    const pixelFace = { draw: (_ctx, options) => faces.push(options) };
    await render('screen', { poseOverride: 'idle' }, { pixelFace });
    assert.equal(faces.length, 1);
    const { x, y, width, height, cols, rows } = faces[0];
    assert.deepEqual([x, y, width, height, cols, rows], [256, 341, 252, 126, 56, 28]);
  } finally {
    manifest.characters.pop();
  }
});

// The real pixel face, drawing its bitmaps on recorded canvases.
function recordedPixelFace() {
  const document = {
    createElement: () => {
      const { ctx, calls } = recordingContext();
      return { width: 0, height: 0, calls, getContext: () => ctx };
    },
  };
  return loadClassic(new URL('../overlay/pixel-face.js', import.meta.url), { document }).BuffyPixelFace;
}

const PUPIL_INKS = new Set(['#4b1227', '#6b1832', '#a0243f', '#d8466d']);

// Where the pupils of the last face drawn on a frame sit, in cells: the mean
// column and row of their cells on the face's crisp bitmap (8 px a cell).
function pupilsOf(calls) {
  const crisp = calls.filter((c) => c.name === 'drawImage' && c.args[0]?.calls).at(-1).args[0];
  const cells = [];
  let ink = null;
  for (const { name, args } of crisp.calls) {
    if (name === 'set:fillStyle') ink = args[0];
    else if (name === 'fillRect' && PUPIL_INKS.has(ink)) cells.push([args[0] / 8, args[1] / 8]);
  }
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { col: mean(cells.map(([col]) => col)), row: mean(cells.map(([, row]) => row)) };
}

test('a pixel face looks as many cells aside at every window scale, and its tapping wiggle moves its eyes', async () => {
  // Buffy's screen, in a doll's 512x640 canvas, drawn in her 380x650 window.
  manifest.characters.push(doll('screen', { face: { x: 256, y: 341, width: 252, height: 126 }, pixelFace: { cols: 56, rows: 28 } }));
  try {
    const { characters } = load({ pixelFace: recordedPixelFace() });
    await characters.preload('screen');
    const pupils = (windowScale, options) => {
      const { ctx, calls } = recordingContext();
      const width = 380 * windowScale;
      const height = 650 * windowScale;
      characters.draw(ctx, { characterId: 'screen', look: LOOK, width, height, windowScale, poseOverride: 'idle', now: 1000, ...options });
      return pupilsOf(calls);
    };
    // How far the pupils move, in cells, for a cursor far off each side, and
    // between the two ends of the tapping wiggle (sin(now / 240) = 1, then -1).
    const moves = (windowScale) => {
      const width = 380 * windowScale;
      const height = 650 * windowScale;
      const rest = pupils(windowScale, {});
      // The pupils move whole cells: a mean differs from a whole number only by rounding.
      const toward = (cursor) => {
        const at = pupils(windowScale, { cursor });
        return [Math.round(at.col - rest.col), Math.round(at.row - rest.row)];
      };
      const tapping = (now) => pupils(windowScale, { state: 'needs-you', poseOverride: 'tapping', now });
      return {
        left: toward({ x: -1e4, y: height / 2 }),
        right: toward({ x: 1e4, y: height / 2 }),
        up: toward({ x: width / 2, y: -1e4 }),
        down: toward({ x: width / 2, y: 1e4 }),
        wiggle: Math.round(tapping(240 * (Math.PI / 2)).col - tapping(240 * ((3 * Math.PI) / 2)).col),
      };
    };
    const atScale1 = moves(1);
    assert.deepEqual(atScale1, { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1], wiggle: 2 }, 'scale 1 as signed off');
    for (const windowScale of [1.75, 3.5]) {
      assert.deepEqual(moves(windowScale), atScale1, `at window scale ${windowScale}`);
    }
  } finally {
    manifest.characters.pop();
  }
});

test('warming skips an image that failed to load, and still builds every layer after it', async () => {
  const { characters, created } = load({ cache: true, failing: new Set(['characters/doll/tiara.svg']) });
  const { ctx } = recordingContext();
  await characters.warm(ctx, { characterId: 'doll', look: LOOK, width: 512, height: 640 / 0.96, poseOverride: 'wave' });
  const built = created.map((canvas) => canvas.calls.find((c) => c.name === 'drawImage').args[0].src);
  assert.deepEqual(built, [
    'characters/doll/base.svg', 'characters/doll/poses/wave.svg', 'characters/doll/outfits/gown.svg',
    'characters/doll/head.svg', 'characters/doll/poses/wave-front.svg', 'characters/doll/glasses.svg', 'characters/doll/bow.svg',
  ]);
});

// Today's theme filters (THEMES in character-system.js), tuned for her pink outfits.
const THEME_FILTERS = {
  plum: null,
  rose: 'hue-rotate(-6deg) saturate(1.04)',
  lavender: 'hue-rotate(-26deg) saturate(0.95)',
  mint: 'hue-rotate(58deg) saturate(0.82)',
  sky: 'hue-rotate(128deg) saturate(0.86)',
  butter: 'hue-rotate(24deg) saturate(1.08)',
  midnight: 'hue-rotate(186deg) saturate(0.82) brightness(0.9)',
};

const { BUFFY_MANIFEST: realManifest } = loadClassic(new URL('../overlay/characters/manifest.js', import.meta.url));
const real = loadClassic(new URL('../overlay/character-system.js', import.meta.url), { BUFFY_MANIFEST: realManifest, Image: class {} }).BuffyCharacters;

test("each theme gives Buffy's blue princess dress its own colour, and plum keeps it as drawn", () => {
  const filter = (theme) => real.outfitFilter('buffy', { outfit: 'blue-princess', theme });
  assert.equal(filter('plum'), null);
  const tinted = Object.keys(THEME_FILTERS).filter((theme) => theme !== 'plum').map((theme) => {
    const own = filter(theme);
    assert.ok(typeof own === 'string' && own.length > 0, `${theme} tints the dress`);
    assert.notEqual(own, THEME_FILTERS[theme], `${theme} still tints the dress as it tints the pink outfits`);
    return own;
  });
  assert.equal(new Set(tinted).size, tinted.length, 'two themes give the dress the same colour');
});

test('every Buffy outfit but the blue princess keeps its colours under all seven of her themes', () => {
  const buffy = realManifest.characters.find((character) => character.id === 'buffy');
  assert.deepEqual([...buffy.themes], Object.keys(THEME_FILTERS));
  let checked = 0;
  for (const outfit of buffy.outfits) {
    if (outfit === 'blue-princess') continue;
    for (const theme of buffy.themes) {
      assert.equal(real.outfitFilter('buffy', { outfit, theme }), null, `${outfit} under ${theme}`);
      checked += 1;
    }
  }
  assert.equal(checked, (buffy.outfits.length - 1) * 7);
});

test('a layered character without the keep-colours setting takes the theme filter', () => {
  manifest.characters.push(doll('plainfilter', { outfits: ['gown'] }));
  try {
    const { characters } = load();
    for (const [theme, today] of Object.entries(THEME_FILTERS)) {
      assert.equal(characters.outfitFilter('plainfilter', { outfit: 'gown', theme }), today);
    }
  } finally {
    manifest.characters.pop();
  }
});

test("a layered character that keeps its outfits' colours still honours an outfit's own filters", () => {
  manifest.characters.push(doll('keeper', { outfitFilterDefault: null, outfitThemeFilters: { gown: { mint: 'sepia(1)' } } }));
  try {
    const { characters } = load();
    assert.equal(characters.outfitFilter('keeper', { outfit: 'gown', theme: 'mint' }), 'sepia(1)');
    assert.equal(characters.outfitFilter('keeper', { outfit: 'gown', theme: 'rose' }), null);
    assert.equal(characters.outfitFilter('keeper', { outfit: 'cape', theme: 'rose' }), null);
  } finally {
    manifest.characters.pop();
  }
});

test("every other companion's outfits keep today's theme filters", () => {
  let checked = 0;
  for (const character of realManifest.characters) {
    if (character.id === 'buffy') continue;
    for (const outfit of character.outfits) {
      for (const [theme, today] of Object.entries(THEME_FILTERS)) {
        // An atlas companion's outfit is drawn as it is.
        const expected = character.renderer === 'atlas' ? null : today;
        assert.equal(real.outfitFilter(character.id, { outfit, theme }), expected, `${character.id} in ${outfit}, ${theme}`);
        checked += 1;
      }
    }
  }
  assert.ok(checked > 0);
});

// A layered doll with its own filters for one outfit: mint and sky are its own,
// rose keeps the gown as drawn, and every other theme is the theme's.
const tinted = doll('tinted', {
  outfitAssets: { gown: 'tinted/outfits/gown.svg', cape: 'tinted/outfits/cape.svg' },
  outfitThemeFilters: { gown: { rose: null, mint: 'grayscale(1)', sky: 'sepia(1)' } },
});

// The filter a live draw sets on the canvas for one layer: between that
// layer's save and its drawImage.
function liveFilter(calls, file) {
  const at = calls.findIndex((c) => c.name === 'drawImage' && c.args[0].src.endsWith(file));
  assert.ok(at >= 0, `${file} is drawn`);
  const saved = calls.slice(0, at).findLastIndex((c) => c.name === 'save');
  return calls.slice(saved, at).find((c) => c.name === 'set:filter')?.args[0] ?? null;
}

// The filter baked into a cached bitmap.
const bakedFilter = (canvas) => canvas.calls.find((c) => c.name === 'set:filter')?.args[0] ?? null;

test("an outfit's own filter for a theme replaces the theme's", async () => {
  manifest.characters.push(tinted);
  try {
    const drawnIn = async (outfit, theme) => {
      const { calls } = await render('tinted', { poseOverride: 'idle', look: { ...LOOK, outfit, theme } });
      return liveFilter(calls, `outfits/${outfit}.svg`);
    };
    assert.equal(await drawnIn('gown', 'mint'), 'grayscale(1)');
    assert.equal(await drawnIn('gown', 'sky'), 'sepia(1)');
    assert.equal(await drawnIn('gown', 'rose'), null, 'a null filter draws the outfit as it is');
    assert.equal(await drawnIn('gown', 'lavender'), THEME_FILTERS.lavender);
    assert.equal(await drawnIn('cape', 'mint'), THEME_FILTERS.mint);
  } finally {
    manifest.characters.pop();
  }
});

test('changing only the theme rebuilds the outfit with its own filter, and nothing else', async () => {
  manifest.characters.push(tinted);
  try {
    const { characters, created } = load({ cache: true });
    await characters.preload('tinted');
    const { ctx } = recordingContext();
    const frame = (theme) => characters.draw(ctx, { characterId: 'tinted', look: { ...LOOK, theme }, width: 512, height: 640 / 0.96, poseOverride: 'idle' });
    frame('mint');
    const built = created.length;
    assert.equal(bakedFilter(created.find((canvas) => bakedFilter(canvas))), 'grayscale(1)');
    frame('sky');
    assert.equal(created.length, built + 1, 'only the outfit is rebuilt');
    assert.equal(bakedFilter(created.at(-1)), 'sepia(1)');
    frame('mint');
    assert.equal(created.length, built + 1, 'the first outfit bitmap is reused');
  } finally {
    manifest.characters.pop();
  }
});

test("warming a look builds its outfit with the outfit's own filter, so the next draw builds none", async () => {
  manifest.characters.push(tinted);
  try {
    const { characters, created } = load({ cache: true });
    const { ctx } = recordingContext();
    const options = { characterId: 'tinted', look: { ...LOOK, theme: 'sky' }, width: 512, height: 640 / 0.96, poseOverride: 'idle' };
    await characters.warm(ctx, options);
    const built = created.length;
    assert.deepEqual(created.map(bakedFilter).filter(Boolean), ['sepia(1)']);
    characters.draw(ctx, options);
    assert.equal(created.length, built);
  } finally {
    manifest.characters.pop();
  }
});

// A layered doll that offers only the tiara: its bow, glasses and wand are in
// its asset table but hidden, as Buffy's are.
const shy = doll('shy', {
  head: 'shy/head.svg',
  accessories: { bow: ['none'], hat: ['none', 'tiara'], glasses: ['none'], wand: ['none'] },
});

test('a look that wears a hidden piece draws without it, and without fetching it', async () => {
  manifest.characters.push(shy);
  try {
    for (const options of [{ poseOverride: 'idle' }, { poseOverride: 'idle', compact: true }, { poseOverride: 'wave' }]) {
      const { calls, requested } = await render('shy', options);
      const files = drawn(calls);
      assert.ok(files.includes('characters/shy/tiara.svg'), 'the piece she offers is drawn');
      for (const hidden of ['bow', 'glasses', 'wand']) {
        assert.ok(!files.some((file) => file.endsWith(`/${hidden}.svg`)), `${hidden} is not drawn`);
        assert.ok(!requested.some((file) => file.endsWith(`/${hidden}.svg`)), `${hidden} is not fetched`);
      }
    }
  } finally {
    manifest.characters.pop();
  }
});

test('a hidden piece is hidden in the layers a warm-up builds too', async () => {
  manifest.characters.push(shy);
  try {
    const { characters, created } = load({ cache: true });
    const { ctx } = recordingContext();
    const options = { characterId: 'shy', look: LOOK, width: 512, height: 640 / 0.96, poseOverride: 'idle' };
    await characters.warm(ctx, options);
    const built = created.length;
    characters.draw(ctx, options);
    assert.equal(created.length, built, 'the draw builds nothing the warm-up did not');
    const bare = load({ cache: true });
    await bare.characters.warm(ctx, { ...options, look: { ...LOOK, bow: 'none', glasses: 'none', wand: 'none' } });
    assert.equal(bare.created.length, built, 'the same bitmaps as a look that wears none of them');
  } finally {
    manifest.characters.pop();
  }
});

test("another companion's accessories are all drawn", async () => {
  const pip = realManifest.characters.find((character) => character.id === 'pip');
  manifest.characters.push(pip);
  try {
    const look = { outfit: 'comet', bow: 'gold', hat: 'beret', glasses: 'star', wand: 'heart', theme: 'butter' };
    const { calls } = await render('pip', { look, poseOverride: 'idle' });
    const files = drawn(calls);
    for (const rel of ['accessories/bow-gold.svg', 'accessories/hat-beret.svg', 'accessories/glasses-star.svg', 'accessories/wand-heart.svg']) {
      assert.ok(files.includes(`characters/pip/${rel}`), `${rel} is drawn`);
    }
  } finally {
    manifest.characters.pop();
  }
});

// A warm-up builds, and a trim keeps, the layers layersFor() lists, so a frame
// must ask the cache for those layers and no others. Typing alternates between
// its two poses, and the list holds both, so its frames draw both.
test('in every pose, compact and full, with a hobby and without, frames ask the cache for the layers a warm-up lists', async () => {
  const companions = [
    { id: 'buffy', look: { outfit: 'blue-princess', hat: 'tiara', theme: 'mint' } },
    { id: 'pip', look: { outfit: 'comet', bow: 'gold', hat: 'beret', glasses: 'star', wand: 'heart', theme: 'butter' } },
  ];
  let checked = 0;
  for (const { id, look } of companions) {
    const character = realManifest.characters.find((one) => one.id === id);
    manifest.characters.push(character);
    try {
      const { characters, layers } = load({ cache: true });
      await characters.preload(id);
      const asked = new Set();
      const bitmap = layers.bitmap;
      layers.bitmap = (image, spec) => {
        asked.add(`${spec.key} ${spec.filter}`);
        return bitmap(image, spec);
      };
      const askedBy = async (run) => {
        asked.clear();
        await run();
        return [...asked].sort();
      };
      const { ctx } = recordingContext();
      const poses = character.renderer === 'atlas' ? character.order : Object.keys(character.poses);
      for (const pose of poses) {
        const frames = pose === 'typingLeft' || pose === 'typingRight' ? ['typingLeft', 'typingRight'] : [pose];
        for (const compact of [false, true]) {
          for (const hobby of [null, 'reading']) {
            const options = { characterId: id, look, width: 512, height: 640 / 0.96, compact, hobby, poseOverride: pose };
            const listed = await askedBy(() => characters.warm(ctx, options));
            const drawnKeys = await askedBy(() => frames.forEach((one) => characters.draw(ctx, { ...options, poseOverride: one })));
            assert.deepEqual(drawnKeys, listed, `${id} ${pose}, ${compact ? 'compact' : 'full'}, ${hobby ?? 'no hobby'}`);
            checked += 1;
          }
        }
      }
    } finally {
      manifest.characters.pop();
    }
  }
  assert.equal(checked, 4 * (14 + 9), 'every pose of both companions was checked');
});

test('Buffy draws only the tiara out of every piece a stored look could hold', async () => {
  const buffy = realManifest.characters.find((character) => character.id === 'buffy');
  manifest.characters.push(buffy);
  try {
    const look = { outfit: 'dress', bow: 'gold', hat: 'tiara', glasses: 'heart', wand: 'star', theme: 'plum' };
    const { calls, requested } = await render('buffy', { look, poseOverride: 'idle' });
    const files = drawn(calls);
    assert.ok(files.includes('characters/buffy/accessories/hat-tiara.svg'));
    assert.ok(!files.some((file) => /accessories\/(bow|glasses|wand)-/.test(file)));
    assert.deepEqual(requested.filter((file) => /accessories\//.test(file)), ['characters/buffy/accessories/hat-tiara.svg']);
    const beret = await render('buffy', { look: { ...look, hat: 'beret' }, poseOverride: 'idle' });
    assert.ok(!drawn(beret.calls).some((file) => /accessories\//.test(file)), 'a stored beret draws as no hat');
  } finally {
    manifest.characters.pop();
  }
});

const catalogCjs = createRequire(import.meta.url)('../overlay/catalog.cjs');

// What the drawn fallback is handed: the look the renderer's own gate would draw.
async function legacyLook(characterId, look, failing) {
  const calls = [];
  const spy = { draw: (_ctx, options) => calls.push(options) };
  await render(characterId, { look, poseOverride: 'idle' }, { failing: new Set(failing), legacy: spy });
  assert.equal(calls.length, 1, 'the fallback is drawn');
  return calls[0].look;
}

test('the drawn fallback is handed none for every hidden piece, and keeps the piece she offers', async () => {
  manifest.characters.push(shy);
  try {
    const look = await legacyLook('shy', LOOK, ['characters/shy/head.svg']);
    assert.equal(look.bow, 'none');
    assert.equal(look.glasses, 'none');
    assert.equal(look.wand, 'none');
    assert.equal(look.hat, 'tiara');
    assert.equal(look.outfit, 'princess', 'the outfit is still mapped for the old drawing');
  } finally {
    manifest.characters.pop();
  }
});

test('the drawn fallback keeps every piece another companion has', async () => {
  const pip = realManifest.characters.find((character) => character.id === 'pip');
  manifest.characters.push(pip);
  try {
    const look = { outfit: 'comet', bow: 'gold', hat: 'beret', glasses: 'star', wand: 'heart', theme: 'butter' };
    const fed = await legacyLook('pip', look, [`characters/${pip.atlas}`]);
    for (const slot of ['bow', 'hat', 'glasses', 'wand']) assert.equal(fed[slot], look[slot], slot);
  } finally {
    manifest.characters.pop();
  }
});

test('a character with no accessories list offers nothing, in the catalog and in the renderer', async () => {
  const bare = doll('bare', { accessories: undefined });
  for (const slot of ['bow', 'hat', 'glasses', 'wand']) {
    assert.deepEqual(catalogCjs.allowedItems(bare, slot), ['none'], `${slot} offered`);
  }
  assert.equal(catalogCjs.isHiddenAccessory(bare, 'bow', 'pink'), true);
  manifest.characters.push(bare);
  try {
    const { calls, requested } = await render('bare', { poseOverride: 'idle' });
    assert.ok(!drawn(calls).some((file) => /\/(bow|glasses|tiara|wand)\.svg$/.test(file)), 'no piece is drawn');
    assert.ok(!requested.some((file) => /\/(bow|glasses|tiara|wand)\.svg$/.test(file)), 'no piece is fetched');
  } finally {
    manifest.characters.pop();
  }
});

// Dolls whose lists the catalog and the renderer could read apart: one whose
// only piece in each slot is not 'none', and one that lists, and has art for,
// a crown the catalog does not know.
const ACCESSORY_SLOTS = ['bow', 'hat', 'glasses', 'wand'];
const choosy = doll('choosy', { head: 'choosy/head.svg', accessories: { bow: ['pink'], hat: ['tiara'], glasses: ['round'], wand: ['star'] } });
const stranger = doll('stranger', {
  accessories: Object.fromEntries(ACCESSORY_SLOTS.map((slot) => [slot, [...doll('stranger').accessories[slot], 'crown']])),
  accessoryAssets: Object.fromEntries(Object.entries(doll('stranger').accessoryAssets).map(([slot, art]) => [slot, { ...art, crown: `stranger/${slot}-crown.svg` }])),
});

// Every piece a table of a character's slot runs through: those the catalog
// knows, those the character lists or has art for, and a crown.
function piecesFor(character, slot) {
  const known = catalogCjs.CATALOG.slots.find((one) => one.id === slot).items.map((item) => item.id);
  return [...new Set([...known, ...(character.accessories?.[slot] ?? []), ...Object.keys(character.accessoryAssets?.[slot] ?? {}), 'crown'])];
}

test("for every companion and piece, the renderer draws the piece exactly when it has art and the catalog's isHiddenAccessory does not hide it", async () => {
  const everyone = [...realManifest.characters, choosy, stranger, doll('bare', { accessories: undefined })];
  let checked = 0;
  for (const character of everyone) {
    manifest.characters.push(character);
    try {
      const { characters } = load();
      // As the overlay and the settings window do once the catalog arrives.
      characters.knowItems(catalogCjs.CATALOG.slots);
      await characters.preload(character.id);
      for (const slot of ACCESSORY_SLOTS) {
        for (const value of piecesFor(character, slot)) {
          const art = character.accessoryAssets?.[slot]?.[value];
          const shows = Boolean(art) && !catalogCjs.isHiddenAccessory(character, slot, value);
          const look = { outfit: 'none', bow: 'none', hat: 'none', glasses: 'none', wand: 'none', theme: 'plum', [slot]: value };
          const { ctx, calls } = recordingContext();
          characters.draw(ctx, { characterId: character.id, look, width: 512, height: 640 / 0.96, poseOverride: 'idle' });
          assert.equal(drawn(calls).includes(`characters/${art}`), shows, `${character.id}'s ${slot} ${value}`);
          checked += 1;
        }
      }
    } finally {
      manifest.characters.pop();
    }
  }
  // Each slot's table holds at least none, two pieces the catalog knows and the crown.
  assert.ok(checked >= everyone.length * ACCESSORY_SLOTS.length * 4, `only ${checked} pieces were checked`);
});
