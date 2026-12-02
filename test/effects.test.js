import test from 'node:test';
import assert from 'node:assert/strict';

import { loadClassic } from './helpers/classic.js';
import { recordingContext } from './helpers/recording-context.js';

class FakeImage {
  set src(value) {
    this._src = value;
  }
}

const sandbox = loadClassic(new URL('../overlay/character-system.js', import.meta.url), {
  Image: FakeImage,
  BUFFY_MANIFEST: { characters: [] },
  setTimeout,
});
const { effectPlacements, drawStateEffects } = sandbox.BuffyCharacters;

function close(actual, expected) {
  if (typeof expected === 'number') {
    assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should be ${expected}`);
  } else if (Array.isArray(expected)) {
    expected.forEach((value, i) => close(actual[i], value));
  } else {
    Object.keys(expected).forEach((key) => close(actual[key], expected[key]));
  }
}

const frame = { x: 0, y: 0, width: 512, height: 640 };
const head = { cx: 256, cy: 278, width: 448, height: 310 };
const screen = { left: 130, right: 382, top: 278, bottom: 404 };
const onScreen = ({ x, y }) => x >= screen.left && x <= screen.right && y >= screen.top && y <= screen.bottom;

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

function ringPoints(ring) {
  return Array.from({ length: 360 }, (_, i) => {
    const a = (i / 360) * Math.PI * 2;
    return { x: ring.cx + Math.cos(a) * ring.rx, y: ring.cy + Math.sin(a) * ring.ry };
  });
}

test("with Buffy's head box, no effect lands on the screen", () => {
  const p = effectPlacements(frame, head);
  const anchors = {
    badge: p.badge,
    sweat: p.sweat,
    clock: p.clock,
    heart: p.heart,
    cheer0: p.cheer[0],
    cheer1: p.cheer[1],
    puffLeft: { x: p.puffs.cx - p.puffs.offset - p.puffs.travel, y: p.puffs.y },
    puffRight: { x: p.puffs.cx + p.puffs.offset + p.puffs.travel, y: p.puffs.y },
  };
  Object.entries(anchors).forEach(([name, point]) => assert.ok(!onScreen(point), `${name} lands on the screen`));
  ringPoints(p.ring).forEach((point) => assert.ok(!onScreen(point), 'the ring crosses the screen'));
  ringPoints({ ...p.orbit }).forEach((point) => assert.ok(!onScreen(point), 'the sparkle orbit crosses the screen'));
  p.stress.forEach((mark) => assert.ok(!onScreen(mark), 'a stress mark lands on the screen'));
  assert.ok(p.cloudTop.dropBottom < screen.top, 'the error cloud drops stay above the screen');
});

test('the needs-you ring stays inside a compact frame', () => {
  // Built the way draw() builds a compact character in a 234x300 window.
  const win = { width: 234, height: 300 };
  const aspect = 512 / 640;
  const drawHeight = Math.min(win.height * 0.98, win.width / aspect);
  const drawWidth = drawHeight * aspect;
  const originX = (win.width - drawWidth) / 2;
  const originY = win.height - drawHeight;
  const headBox = {
    cx: (256 / 512) * drawWidth,
    cy: (278 / 640) * drawHeight,
    width: (448 / 512) * drawWidth,
    height: (310 / 640) * drawHeight,
  };
  const p = effectPlacements({ x: 0, y: 0, width: drawWidth, height: drawHeight }, headBox);
  ringPoints(p.ring).forEach(({ x, y }) => {
    assert.ok(originX + x >= 0 && originX + x <= win.width, `x ${originX + x} leaves the window`);
    assert.ok(originY + y >= 0 && originY + y <= win.height, `y ${originY + y} leaves the window`);
  });
});

test('pixel-face characters leave the tapping hand to the face', () => {
  const draws = (screenEffects) => {
    const { ctx, calls } = recordingContext();
    drawStateEffects(ctx, {
      ...frame,
      state: 'idle',
      pose: 'tapping',
      now: 1000,
      reducedMotion: false,
      pending: 0,
      head,
      screenEffects,
    });
    return calls.filter((c) => c.name === 'arc' || c.name === 'ellipse');
  };
  assert.equal(draws(false).length, 0);
  assert.ok(draws(true).length > 0, 'the old tapping hand still draws by default');
});
