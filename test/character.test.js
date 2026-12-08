import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadClassic } from './helpers/classic.js';
import * as palette from '../scripts/buffy-art/lib/palette.mjs';

const require = createRequire(import.meta.url);
const catalog = require('../overlay/wardrobe-catalog.cjs');
// The fallback as a page without the pixel face loads it.
const fallback = loadClassic(new URL('../overlay/character.js', import.meta.url));
const { BuffyCharacter } = fallback;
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

// The colours the fallback copies from the art script's palette, by the
// fallback's names for them.
const FELT_COLOURS = {
  rim: palette.rim.fill,
  rimShade: palette.rim.shade,
  fluff: palette.fluff.fill,
  chin: palette.fluff.chin[0],
  headphoneSide: palette.headphones.side,
  headphoneRing: palette.headphones.ring,
  headphoneCap: palette.headphones.cap,
  headphoneRingLine: palette.headphones.ringLine,
  headphoneShade: palette.headphones.shade,
  screenFill: palette.screen.fill,
  screenBezel: palette.screen.bezel,
  screenGlow: palette.screen.glow,
  screenInset: palette.screen.inset,
  screenGlint: palette.screen.glint,
  screen: palette.screen.fill[0],
};

test("the fallback uses the felt palette: each of the 15 colours it brings is the art script's", () => {
  const plum = BuffyCharacter.colors({ ...LOOK, theme: 'plum' });
  const rose = BuffyCharacter.colors({ ...LOOK, theme: 'rose' });
  const brought = Object.keys(plum).filter((key) => key !== 'felt' && plum[key] !== rose[key]);
  assert.deepEqual(brought.sort(), Object.keys(FELT_COLOURS).sort(), 'every colour plum brings is checked');
  assert.equal(brought.length, 15);
  for (const [key, colour] of Object.entries(FELT_COLOURS)) {
    assert.deepEqual(Array.isArray(plum[key]) ? [...plum[key]] : plum[key], colour, key);
  }
});

test('the felt palette brings no cloud colours, which her felt head never reads, and hands out its colour lists frozen', () => {
  const plum = BuffyCharacter.colors({ ...LOOK, theme: 'plum' });
  const rose = BuffyCharacter.colors({ ...LOOK, theme: 'rose' });
  for (const key of ['cloudTop', 'cloudMid', 'cloudLow', 'cloudShadow']) assert.equal(plum[key], rose[key], `plum brings its own ${key}`);
  const lists = Object.entries(plum).filter(([, value]) => Array.isArray(value));
  assert.ok(lists.length >= 6);
  for (const [key, list] of lists) assert.ok(Object.isFrozen(list), `whoever holds ${key} can change the felt palette`);
});

test('the other themes keep their hues in the fallback, and drop the felt colours plum brought', () => {
  const rose = BuffyCharacter.colors({ ...LOOK, theme: 'rose' });
  assert.equal(rose.cloudTop, '#ffb2d0');
  for (const theme of ['rose', 'lavender', 'mint', 'sky', 'butter', 'midnight']) {
    BuffyCharacter.colors({ ...LOOK, theme: 'plum' });
    const colors = BuffyCharacter.colors({ ...LOOK, theme });
    for (const key of ['felt', ...Object.keys(FELT_COLOURS).filter((name) => name !== 'screen')]) {
      assert.equal(colors[key], undefined, `${theme} keeps plum's ${key}`);
    }
  }
  assert.equal(BuffyCharacter.colors({ ...LOOK, theme: 'mint' }).cloudTop, '#d9fff1');
});

// A canvas that records the colours it paints: `fills` holds each rectangle's,
// `rects` each rectangle with where it went, and `shapes` each filled path's.
function recordingCanvas() {
  const gradient = { addColorStop() {} };
  const fills = [];
  const rects = [];
  const shapes = [];
  let style = null;
  const ctx = new Proxy({}, {
    get(_target, property) {
      if (property === 'createLinearGradient' || property === 'createRadialGradient') return () => gradient;
      if (property === 'measureText') return () => ({ width: 0 });
      if (property === 'fillRect') {
        return (x, y, width, height) => {
          fills.push(style);
          rects.push({ style, x, y, width, height });
        };
      }
      if (property === 'fill') return () => shapes.push(style);
      if (property === 'fillStyle') return style;
      return () => {};
    },
    set(_target, property, value) {
      if (property === 'fillStyle') style = value;
      return true;
    },
  });
  return { ctx, fills, rects, shapes };
}

// The fallback with a stand-in pixel face, which lights one cell in a colour
// no drawing uses and records the frames it is asked for.
function withSpyFace() {
  const calls = [];
  const BuffyPixelFace = {
    cells(options) {
      calls.push(options);
      const pixels = new Array(options.cols * options.rows).fill(null);
      pixels[0] = '#123456';
      return { cols: options.cols, rows: options.rows, pixels };
    },
  };
  const { BuffyCharacter: drawing } = loadClassic(new URL('../overlay/character.js', import.meta.url), { BuffyPixelFace });
  return { calls, drawing };
}

test('the felt fallback paints her face from the pixel face, on her felt screen', () => {
  const { calls, drawing } = withSpyFace();
  const { ctx, fills } = recordingCanvas();
  drawing.draw(ctx, { now: 3000, state: 'idle', look: { ...LOOK, theme: 'plum' }, width: 300, height: 330 });
  assert.equal(calls.length, 1, 'the pixel face is asked for one frame');
  assert.equal(calls[0].cols, 56);
  assert.equal(calls[0].rows, 28);
  assert.equal(calls[0].state, 'idle');
  assert.ok(fills.includes('#123456'), 'its cells are painted');
  assert.ok(fills.includes(palette.screen.glint), "on the felt screen, whose glint is painted");
  assert.ok(!fills.includes('#ffe9f7'), "none of the old face's pixels are");
});

test("every other theme paints the pixel face too, in the cells' own colours, on its own screen", () => {
  const { calls, drawing } = withSpyFace();
  for (const theme of ['rose', 'lavender', 'mint', 'sky', 'butter', 'midnight']) {
    const before = calls.length;
    const { ctx, fills, shapes } = recordingCanvas();
    drawing.draw(ctx, { now: 3000, state: 'idle', look: { ...LOOK, theme }, width: 300, height: 330 });
    assert.equal(calls.length, before + 1, `${theme} asks the pixel face for a frame`);
    assert.ok(fills.includes('#123456'), `${theme} paints its cells`);
    assert.ok(!fills.includes('#ffe9f7'), `${theme} no longer draws the old face`);
    assert.ok(shapes.includes(drawing.colors({ ...LOOK, theme }).screen), `${theme} fills its own screen`);
    assert.ok(!fills.includes(palette.screen.glint), `${theme} draws no felt screen`);
  }
  assert.equal(drawing.colors({ ...LOOK, theme: 'mint' }).cloudTop, '#d9fff1', 'and keeps its hues');
});

test('with the real pixel face, the felt fallback paints exactly the cells it gives for her frame', () => {
  const { BuffyPixelFace } = loadClassic(new URL('../overlay/pixel-face.js', import.meta.url));
  const { BuffyCharacter: felt } = loadClassic(new URL('../overlay/character.js', import.meta.url), { BuffyPixelFace });
  const { ctx, rects } = recordingCanvas();
  felt.draw(ctx, { now: 3000, state: 'idle', look: { ...LOOK, theme: 'plum' }, width: 300, height: 330 });
  // The felt screen's cells are 50/56 wide, each painted 0.3 wider to close the seams.
  const painted = rects.filter(({ width }) => width === 50 / 56 + 0.3).map(({ style }) => style);
  const frame = { cols: 56, rows: 28, state: 'idle', blink: false, gaze: { x: 0, y: 0 }, hobby: null, reducedMotion: true, now: 3000, stateSince: 0 };
  const lit = [...BuffyPixelFace.cells(frame).pixels].filter(Boolean);
  assert.ok(lit.length > 100, 'her idle face lights its cells');
  assert.deepEqual(painted, lit);
});

test('the fallback hands the pixel face her hobby, as her real face is handed it, so it grins through every hobby', () => {
  const { calls, drawing: felt } = withSpyFace();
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
  assert.equal(fallback.BuffyPixelFace, undefined, 'the fallback sees no pixel face');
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
