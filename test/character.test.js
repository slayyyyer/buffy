import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadClassic } from './helpers/classic.js';
import * as palette from '../scripts/buffy-art/lib/palette.mjs';

const require = createRequire(import.meta.url);
const catalog = require('../overlay/wardrobe-catalog.cjs');
const { BuffyCharacter } = loadClassic(new URL('../overlay/character.js', import.meta.url));
const { BuffyHobbies } = loadClassic(new URL('../overlay/hobbies.js', import.meta.url));

function stubContext() {
  const gradient = { addColorStop() {} };
  return new Proxy({}, {
    get(_target, property) {
      if (property === 'createLinearGradient' || property === 'createRadialGradient') return () => gradient;
      if (property === 'measureText') return () => ({ width: 0 });
      return () => {};
    },
    set() { return true; },
  });
}

const LOOK = { outfit: 'princess', bow: 'pink', hat: 'beret', glasses: 'none', wand: 'star', theme: 'rose' };

function drawLook(look, hobby = null) {
  return BuffyCharacter.draw(stubContext(), {
    now: 3000,
    state: 'idle',
    look,
    width: 300,
    height: 330,
    hobby,
  });
}

test('draws the placeholder character without throwing', () => {
  assert.ok(BuffyCharacter);
  assert.equal(BuffyCharacter.supports('outfit', 'princess'), true);
  assert.doesNotThrow(() => {
    BuffyCharacter.draw(stubContext(), { now: 1234, state: 'idle', look: LOOK, width: 300, height: 330 });
  });
});

test('draws a custom sprite without touching the procedural layers', () => {
  assert.doesNotThrow(() => {
    BuffyCharacter.draw(stubContext(), {
      now: 1234,
      state: 'idle',
      look: LOOK,
      width: 300,
      height: 330,
      customImage: { naturalWidth: 100, naturalHeight: 120 },
    });
  });
});

test('returns a palette copy for the active theme', () => {
  const colors = BuffyCharacter.colors({ ...LOOK, theme: 'mint' });
  assert.equal(colors.cloudTop, '#d9fff1');
  const sky = BuffyCharacter.paletteFor('sky');
  assert.equal(sky.hue, 205);
  assert.equal(sky.hue2, 265);
});

test('the fallback uses the felt palette', () => {
  const colors = BuffyCharacter.colors({ ...LOOK, theme: 'plum' });
  assert.deepEqual([...colors.fluff], palette.fluff.fill);
  assert.deepEqual([...colors.rim], palette.rim.fill);
  assert.deepEqual([...colors.screenFill], palette.screen.fill);
  assert.equal(colors.screenBezel, palette.screen.bezel);
  assert.deepEqual([...colors.headphoneSide], palette.headphones.side);
  assert.deepEqual([...colors.headphoneCap], palette.headphones.cap);
  assert.equal(colors.screen, palette.screen.fill[0]);
});

test('the felt palette brings no cloud colours, which her felt head never reads, and hands out its colour lists frozen', () => {
  const plum = BuffyCharacter.colors({ ...LOOK, theme: 'plum' });
  const rose = BuffyCharacter.colors({ ...LOOK, theme: 'rose' });
  for (const key of ['cloudTop', 'cloudMid', 'cloudLow', 'cloudShadow']) assert.equal(plum[key], rose[key], `plum brings its own ${key}`);
  const lists = Object.entries(plum).filter(([, value]) => Array.isArray(value));
  assert.ok(lists.length >= 6);
  for (const [key, list] of lists) assert.ok(Object.isFrozen(list), `whoever holds ${key} can change the felt palette`);
});

test('the other themes keep their hues in the fallback, with no felt colours', () => {
  const rose = BuffyCharacter.colors({ ...LOOK, theme: 'rose' });
  assert.equal(rose.cloudTop, '#ffb2d0');
  for (const theme of ['rose', 'lavender', 'mint', 'sky', 'butter', 'midnight']) {
    const colors = BuffyCharacter.colors({ ...LOOK, theme });
    assert.equal(colors.fluff, undefined, `${theme} has no felt fluff`);
    assert.equal(colors.rim, undefined, `${theme} has no felt rim`);
  }
  assert.equal(BuffyCharacter.colors({ ...LOOK, theme: 'mint' }).cloudTop, '#d9fff1');
});

// A canvas that records the colours it fills with.
function recordingCanvas() {
  const gradient = { addColorStop() {} };
  const fills = [];
  let style = null;
  const ctx = new Proxy({}, {
    get(_target, property) {
      if (property === 'createLinearGradient' || property === 'createRadialGradient') return () => gradient;
      if (property === 'measureText') return () => ({ width: 0 });
      if (property === 'fillRect') return () => fills.push(style);
      if (property === 'fillStyle') return style;
      return () => {};
    },
    set(_target, property, value) {
      if (property === 'fillStyle') style = value;
      return true;
    },
  });
  return { ctx, fills };
}

test('the felt fallback paints her screen face from the pixel face, and the other themes keep the old face', () => {
  const calls = [];
  const spy = {
    cells(options) {
      calls.push(options);
      const pixels = new Array(options.cols * options.rows).fill(null);
      pixels[0] = '#123456';
      return { cols: options.cols, rows: options.rows, pixels };
    },
  };
  const { BuffyCharacter: felt } = loadClassic(new URL('../overlay/character.js', import.meta.url), { BuffyPixelFace: spy });
  const draw = (theme) => {
    const { ctx, fills } = recordingCanvas();
    felt.draw(ctx, { now: 3000, state: 'idle', look: { ...LOOK, theme }, width: 300, height: 330 });
    return fills;
  };
  const plum = draw('plum');
  assert.equal(calls.length, 1, 'the pixel face is asked for one frame');
  assert.equal(calls[0].cols, 56);
  assert.equal(calls[0].rows, 28);
  assert.equal(calls[0].state, 'idle');
  assert.ok(plum.includes('#123456'), 'its cells are painted');
  assert.ok(!plum.includes('#ffe9f7'), "none of the old face's pixels are");
});

test('every other theme paints the pixel face too, in the cells own colours, on its own screen', () => {
  const calls = [];
  const spy = {
    cells(options) {
      calls.push(options);
      const pixels = new Array(options.cols * options.rows).fill(null);
      pixels[0] = '#123456';
      return { cols: options.cols, rows: options.rows, pixels };
    },
  };
  const { BuffyCharacter: other } = loadClassic(new URL('../overlay/character.js', import.meta.url), { BuffyPixelFace: spy });
  for (const theme of ['rose', 'lavender', 'mint', 'sky', 'butter', 'midnight']) {
    const before = calls.length;
    const { ctx, fills } = recordingCanvas();
    other.draw(ctx, { now: 3000, state: 'idle', look: { ...LOOK, theme }, width: 300, height: 330 });
    assert.equal(calls.length, before + 1, `${theme} asks the pixel face for a frame`);
    assert.ok(fills.includes('#123456'), `${theme} paints its cells`);
    assert.ok(!fills.includes('#ffe9f7'), `${theme} no longer draws the old face`);
  }
  assert.equal(other.colors({ ...LOOK, theme: 'mint' }).cloudTop, '#d9fff1', 'and keeps its hues');
});

test('the fallback hands the pixel face her hobby, as her real face is handed it, so it grins through every hobby', () => {
  const calls = [];
  const spy = {
    cells(options) {
      calls.push(options);
      return { cols: options.cols, rows: options.rows, pixels: new Array(options.cols * options.rows).fill(null) };
    },
  };
  const { BuffyCharacter: felt } = loadClassic(new URL('../overlay/character.js', import.meta.url), { BuffyPixelFace: spy });
  for (const id of ['reading', 'coffee', 'stretch']) {
    const hobby = { id, startedAt: 1000, endsAt: 30000 };
    felt.draw(stubContext(), { now: 3000, state: 'idle', look: { ...LOOK, theme: 'plum' }, width: 300, height: 330, hobby });
    assert.equal(calls.at(-1).hobby?.id, id, id);
  }
});

test('without the pixel face, every theme draws the old face', () => {
  for (const theme of ['rose', 'mint', 'midnight']) {
    const { ctx, fills } = recordingCanvas();
    BuffyCharacter.draw(ctx, { now: 3000, state: 'idle', look: { ...LOOK, theme }, width: 300, height: 330 });
    assert.ok(fills.includes('#ffe9f7'), theme);
  }
});

test('without the pixel face, the felt fallback still draws a face', () => {
  const { ctx, fills } = recordingCanvas();
  assert.equal(typeof globalThis.BuffyPixelFace, 'undefined');
  BuffyCharacter.draw(ctx, { now: 3000, state: 'idle', look: { ...LOOK, theme: 'plum' }, width: 300, height: 330 });
  assert.ok(fills.includes('#ffe9f7'));
});

test('every catalog item has a drawing manifest entry', () => {
  for (const slot of catalog.SLOTS) {
    for (const item of slot.items) {
      assert.equal(BuffyCharacter.supports(slot.id, item.id), true, `${slot.id}/${item.id} has no drawing entry`);
    }
  }
});

test('draws every outfit, accessory, and theme without throwing', () => {
  for (const slot of catalog.SLOTS) {
    for (const item of slot.items) {
      assert.doesNotThrow(() => drawLook({ ...LOOK, [slot.id]: item.id }), `${slot.id}/${item.id}`);
    }
  }
});

test('every scheduled hobby has a drawing entry and a pose', () => {
  assert.equal(
    [...BuffyCharacter.HOBBIES].sort().join(','),
    BuffyHobbies.HOBBIES.map((hobby) => hobby.id).sort().join(','),
  );
  for (const hobby of BuffyHobbies.HOBBIES) {
    assert.doesNotThrow(() => drawLook(LOOK, { id: hobby.id, startedAt: 1000, endsAt: 30000 }), hobby.id);
  }
});
