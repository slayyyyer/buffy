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

function load({ failing = new Set(), legacy = null } = {}) {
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
  const context = vm.createContext({ console, Image: FakeImage, BUFFY_MANIFEST: manifest, BuffyCharacter: legacy });
  vm.runInContext(code, context);
  return { characters: context.BuffyCharacters, requested };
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
