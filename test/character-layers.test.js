import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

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

function load({ failing = new Set(), legacy = null, cache = false, idleQueue = null, pixelFace = null } = {}) {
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
  if (pixelFace) sandbox.BuffyPixelFace = pixelFace;
  if (cache) {
    sandbox.document = {
      createElement: () => {
        const { ctx } = recordingContext();
        const canvas = { width: 0, height: 0, getContext: () => ctx };
        created.push(canvas);
        return canvas;
      },
    };
  }
  const context = vm.createContext(sandbox);
  if (cache) vm.runInContext(cacheCode, context);
  vm.runInContext(code, context);
  return { characters: context.BuffyCharacters, requested, created };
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

test('warming skips an image that failed to load', async () => {
  const { characters, created } = load({ cache: true, failing: new Set(['characters/doll/tiara.svg']) });
  const { ctx } = recordingContext();
  await characters.warm(ctx, { characterId: 'doll', look: LOOK, width: 512, height: 640 / 0.96, poseOverride: 'wave' });
  assert.ok(created.length > 0);
});
