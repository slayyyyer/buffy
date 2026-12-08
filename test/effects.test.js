import test from 'node:test';
import assert from 'node:assert/strict';

import { RIM, clearOfHead, inside, segmentDistance } from './helpers/buffy-head.js';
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

function ringPoints({ cx, cy, rx, ry, rotation = 0 }) {
  return Array.from({ length: 360 }, (_, i) => {
    const a = (i / 360) * Math.PI * 2;
    const [x, y] = [Math.cos(a) * rx, Math.sin(a) * ry];
    return { x: cx + x * Math.cos(rotation) - y * Math.sin(rotation), y: cy + x * Math.sin(rotation) + y * Math.cos(rotation) };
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

// Buffy's frame in her 380x650 window at a window scale, as draw() lays it out
// (the frame keeps her canvas's 512:640 and fills the window's width), with
// her manifest head box; `toArt` takes a frame point to her 512x640 canvas.
function buffyFrame(scale, { compact = false } = {}) {
  // Compact's window is 234x300 and its frame fills 98% of its height.
  const [winWidth, winHeight, fill] = compact ? [234, 300, 0.98] : [380, 650, 0.96];
  const drawHeight = Math.min(winHeight * scale * fill, (winWidth * scale) / (512 / 640));
  const drawWidth = drawHeight * (512 / 640);
  return {
    frame: { x: 0, y: 0, width: drawWidth, height: drawHeight },
    head: { cx: (256 / 512) * drawWidth, cy: (278 / 640) * drawHeight, width: (448 / 512) * drawWidth, height: (310 / 640) * drawHeight },
    toArt: ({ x, y }) => ({ x: (x / drawWidth) * 512, y: (y / drawHeight) * 640 }),
  };
}

// The error cloud as drawn: its box, its three drops (top and bottom ends)
// and its line width, in frame units.
function errorCloud({ frame, head }) {
  const { ctx, calls } = recordingContext();
  drawStateEffects(ctx, { ...frame, state: 'error', pose: null, now: 1000, reducedMotion: true, pending: 0, head });
  const paths = [];
  for (const { name, args } of calls) {
    if (name === 'beginPath') paths.push([]);
    else if (name === 'moveTo' || name === 'lineTo') paths.at(-1).push({ x: args[0], y: args[1] });
    else if (name === 'arcTo') paths.at(-1).push({ x: args[0], y: args[1] }, { x: args[2], y: args[3] });
  }
  const [cloud, ...drops] = paths;
  const xs = cloud.map((p) => p.x);
  const ys = cloud.map((p) => p.y);
  return {
    box: { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) },
    drops: drops.map(([top, bottom]) => ({ top, bottom })),
    lineWidth: calls.filter((c) => c.name === 'set:lineWidth').at(-1).args[0],
  };
}

// How deep a point on her canvas lies inside her rim (0 outside it).
const intoHead = (p) => (inside(p, RIM) ? Math.min(...RIM.map((a, i) => segmentDistance(p, a, RIM[(i + 1) % RIM.length]))) : 0);

test('at window scale 1 the error cloud is drawn as it was signed off', () => {
  const at1 = buffyFrame(1);
  const { frame, head } = at1;
  const top = head.cy - head.height / 2 - 56;
  const drawn = errorCloud(at1);
  close(drawn.box, { left: head.cx - 20, right: head.cx + 20, top, bottom: top + 18 });
  close(drawn.drops.map((drop) => [drop.top.x, drop.top.y, drop.bottom.x, drop.bottom.y]), [0, 1, 2].map((i) => [
    head.cx - 12 + i * 12, top + frame.height * 0.06, head.cx - 12 + i * 12 - 4, top + frame.height * 0.12,
  ]));
  assert.equal(drawn.lineWidth, 2);
});

test('at every size of her head the error cloud grows with it, and its drops stay between the cloud and her head', () => {
  const at1 = buffyFrame(1);
  const signedOff = errorCloud(at1);
  const deepest = Math.max(...signedOff.drops.map((drop) => intoHead(at1.toArt(drop.bottom))));
  // Her larger window scales, and her compact frame, whose head is 0.62 of
  // the signed-off one's.
  const sizes = [
    ['window scale 1.75', buffyFrame(1.75), 1.75],
    ['window scale 3.5', buffyFrame(3.5), 3.5],
    ['compact', buffyFrame(1, { compact: true }), 292.5 / 475],
  ];
  for (const [name, sized, grown] of sizes) {
    const drawn = errorCloud(sized);
    const headTop = sized.head.cy - sized.head.height / 2;
    for (const [i, drop] of drawn.drops.entries()) {
      assert.ok(drop.top.y > drawn.box.bottom, `at ${name}, drop ${i} starts below the cloud`);
      assert.ok(Math.abs(drop.bottom.y - headTop) < 0.01 * sized.head.height, `at ${name}, drop ${i} ends ${(drop.bottom.y - headTop).toFixed(1)} px from the top of her head`);
      for (const end of [drop.top, drop.bottom]) {
        const art = sized.toArt(end);
        assert.ok(intoHead(art) <= deepest + 1e-6, `at ${name}, drop ${i} reaches ${(intoHead(art) - deepest).toFixed(1)} px further into her head than at scale 1`);
      }
    }
    // The same picture as at scale 1, on her canvas.
    const toArtBox = (cloud, toArt) => [toArt({ x: cloud.box.left, y: cloud.box.top }), toArt({ x: cloud.box.right, y: cloud.box.bottom })];
    close(toArtBox(drawn, sized.toArt), toArtBox(signedOff, at1.toArt));
    assert.ok(Math.abs(drawn.lineWidth - 2 * grown) < 1e-6, `at ${name} the drops are ${drawn.lineWidth} px wide`);
  }
});

// Buffy as the overlay draws her: her manifest, and art that loads.
const { BUFFY_MANIFEST: realManifest } = loadClassic(new URL('../overlay/characters/manifest.js', import.meta.url));
class LoadingImage {
  set src(value) {
    this._src = value;
    setTimeout(() => this.onload?.(), 0);
  }
  get src() {
    return this._src;
  }
}
const overlay = loadClassic(new URL('../overlay/character-system.js', import.meta.url), {
  Image: LoadingImage,
  BUFFY_MANIFEST: realManifest,
  setTimeout,
}).BuffyCharacters;

// Where a point drawn under a canvas transform lands in the window.
const through = ({ a, b, c, d, e, f }, { x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f });

test('the needs-you ring and its badge stay inside a compact frame', async () => {
  // Compact Buffy with a request waiting, drawn by draw() in her 234x300
  // window frame by frame while she bobs and tilts. The ring and the badge
  // are all a compact frame draws of her effects.
  const win = { width: 234, height: 300 };
  await overlay.preload('buffy');
  for (let now = 0; now <= 6000; now += 250) {
    const { ctx, calls } = recordingContext();
    overlay.draw(ctx, { characterId: 'buffy', compact: true, state: 'needs-you', pending: 1, now, width: win.width, height: win.height });
    // The ring is stroked in her attention pink, and the badge follows it.
    const pink = calls.findIndex((c) => c.name === 'set:strokeStyle' && String(c.args[0]).startsWith('rgba(255, 126, 178'));
    assert.ok(pink >= 0, `at ${now} ms the ring is drawn`);
    const ring = calls.slice(pink).find((c) => c.name === 'ellipse');
    const badge = calls.slice(pink).find((c) => c.name === 'arc');
    const [cx, cy, rx, ry, rotation] = ring.args;
    const [bx, by, radius] = badge.args;
    const drawn = [
      ['the ring', ring.at, ringPoints({ cx, cy, rx, ry, rotation })],
      ['the badge', badge.at, ringPoints({ cx: bx, cy: by, rx: radius, ry: radius })],
    ];
    for (const [name, at, points] of drawn) {
      for (const { x, y } of points.map((point) => through(at, point))) {
        assert.ok(x >= 0 && x <= win.width, `at ${now} ms ${name} leaves the window at x ${x}`);
        assert.ok(y >= 0 && y <= win.height, `at ${now} ms ${name} leaves the window at y ${y}`);
      }
    }
  }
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
