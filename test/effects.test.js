import test from 'node:test';
import assert from 'node:assert/strict';

import { RIM, clearOfHead, inside } from './helpers/buffy-head.js';
import { loadClassic } from './helpers/classic.js';
import { recordingContext } from './helpers/recording-context.js';
import poses from '../scripts/buffy-art/poses/index.mjs';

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
  close(p.heart, { x: 471.04, y: 185.6 });
  close(p.confetti, { cx: 256, spread: 225.28, top: 25.6, fall: 473.6 });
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

// The points along every path the effects drew: each moveTo and lineTo, and
// each cubic curve sampled along its length.
function pathPoints(calls) {
  const points = [];
  let at = null;
  for (const { name, args } of calls) {
    if (name === 'moveTo' || name === 'lineTo') {
      at = { x: args[0], y: args[1] };
      points.push(at);
    } else if (name === 'bezierCurveTo') {
      const [c1x, c1y, c2x, c2y, x, y] = args;
      for (let k = 1; k <= 20; k += 1) {
        const [t, u] = [k / 20, 1 - k / 20];
        points.push({
          x: u ** 3 * at.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * x,
          y: u ** 3 * at.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * y,
        });
      }
      at = { x, y };
    }
  }
  return points;
}

test("with Buffy's head box, the wave heart sits off her head, on her waving side", () => {
  const { heart } = effectPlacements(frame, head);
  assert.ok(!inside(heart, RIM), `the wave heart's centre at ${heart.x},${heart.y} is on her head`);
  const { ctx, calls } = recordingContext();
  drawStateEffects(ctx, { ...frame, state: 'wave', pose: 'wave', now: 1000, reducedMotion: true, pending: 0, head });
  const drawn = pathPoints(calls);
  assert.ok(drawn.length > 0, 'the wave heart is drawn');
  for (const p of drawn) {
    // Clear of her rim and headphones, with a little air for their felt fuzz.
    assert.ok(clearOfHead(p) > 2, `the wave heart reaches ${p.x.toFixed(1)},${p.y.toFixed(1)}, on her head`);
    assert.ok(p.x >= 0 && p.x <= frame.width && p.y >= 0 && p.y <= frame.height, `the wave heart reaches ${p.x.toFixed(1)},${p.y.toFixed(1)}, off the frame`);
  }
  // Her waving mitten is the raised one, the higher of the two.
  const waving = poses.wave.default.mittens.reduce((a, b) => (b.y < a.y ? b : a));
  assert.equal(Math.sign(heart.x - head.cx), Math.sign(waving.x - head.cx), 'the wave heart is on the side of her head she waves on');
});

test("with Buffy's head box, confetti falls round her head and never crosses her screen", () => {
  const headTop = head.cy - head.height / 2;
  // How far a point lies outside the screen box (0 on it).
  const offScreen = ({ x, y }) => Math.hypot(Math.max(0, screen.left - x, x - screen.right), Math.max(0, screen.top - y, y - screen.bottom));
  for (const reducedMotion of [false, true]) {
    const pieces = [];
    // Each piece falls once every 1100 ms: sample every millisecond of that.
    for (let now = 0; now < 1100; now += 1) {
      const { ctx, calls } = recordingContext();
      drawStateEffects(ctx, { ...frame, state: 'done', pose: 'celebrate', celebration: true, now, reducedMotion, pending: 0, head });
      // Each piece is a little rectangle drawn about its centre, moved there by
      // a translate: neither its centre nor any corner, however it turns, may
      // reach the screen.
      calls.forEach(({ name, args }, k) => {
        if (name !== 'translate') return;
        const [x, y] = args;
        const [, , w, h] = calls.slice(k).find((c) => c.name === 'fillRect').args;
        const reach = Math.hypot(w / 2, h / 2);
        assert.ok(offScreen({ x, y }) > reach, `a piece at ${x.toFixed(1)},${y.toFixed(1)} reaches her screen at ${now} ms${reducedMotion ? ', reduced motion' : ''}`);
        pieces.push({ x, y });
      });
    }
    // Still all round her head: either side of her screen, and above her head.
    assert.ok(pieces.some((p) => p.x < screen.left) && pieces.some((p) => p.x > screen.right), 'confetti falls either side of her screen');
    assert.ok(pieces.some((p) => p.y < headTop), 'confetti falls from above her head');
  }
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
