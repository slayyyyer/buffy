import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import { loadClassic } from './helpers/classic.js';
import { recordingContext } from './helpers/recording-context.js';
import { screen } from '../scripts/buffy-art/lib/palette.mjs';

const SOURCE = new URL('../overlay/pixel-face.js', import.meta.url);
const { cells, EXPRESSIONS } = loadClassic(SOURCE).BuffyPixelFace;

const at = (face, col, row) => face.pixels[row * face.cols + col];
const PUPILS = new Set(['#4b1227', '#6b1832', '#a0243f', '#d8466d']);
const CREAM = '#f9e6dc';

function pupilCells(face) {
  const found = [];
  face.pixels.forEach((color, index) => {
    if (PUPILS.has(color)) found.push(index);
  });
  return found;
}

test('the idle face matches the approved mock', () => {
  const face = cells(EXPRESSIONS.idle);
  assert.equal(face.pixels.length, face.cols * face.rows);
  assert.equal(at(face, 12, 13), '#ffffff'); // sparkle, left eye
  assert.equal(at(face, 43, 13), '#ffffff'); // mirrored
  assert.equal(at(face, 3, 20), '#f0a6c4'); // blush
  assert.equal(at(face, 24, 18), '#f094b6'); // mouth corners
  assert.equal(at(face, 31, 18), '#f094b6');
});

test('every expression except gaze, tapping, thinking and working is symmetric', () => {
  const lopsided = new Set(['gaze-left', 'gaze-right', 'tapping', 'thinking', 'working']);
  for (const [name, options] of Object.entries(EXPRESSIONS)) {
    if (lopsided.has(name)) continue;
    const face = cells(options);
    for (let row = 0; row < face.rows; row += 1) {
      for (let col = 0; col < face.cols / 2; col += 1) {
        assert.equal(at(face, col, row), at(face, face.cols - 1 - col, row), `${name} at ${col},${row}`);
      }
    }
  }
});

test('the pupils follow the gaze by one cell at most', () => {
  const look = (gaze) => cells({ ...EXPRESSIONS.idle, gaze });
  const ahead = pupilCells(look({ x: 0, y: 0 }));
  const { cols } = look({ x: 0, y: 0 });
  assert.ok(ahead.length > 0);
  assert.deepEqual(pupilCells(look({ x: 1, y: 0 })), ahead.map((index) => index + 1));
  assert.deepEqual(pupilCells(look({ x: 0, y: -1 })), ahead.map((index) => index - cols));
  assert.deepEqual(look({ x: 5, y: 0 }), look({ x: 1, y: 0 }));
  assert.deepEqual(look({ x: -5, y: 9 }), look({ x: -1, y: 1 }));
});

test('blinking closes the eyes', () => {
  const face = cells(EXPRESSIONS.blink);
  assert.deepEqual(pupilCells(face), []);
  // Closed lids are cream lines across both eyes, with nothing above them.
  assert.equal(at(face, 13, 18), CREAM);
  assert.equal(at(face, 42, 18), CREAM);
  assert.equal(at(face, 13, 11), null);
  assert.equal(at(face, 42, 11), null);
});

test('each expression looks different', () => {
  assert.deepEqual(Object.keys(EXPRESSIONS), [
    'idle', 'blink', 'gaze-left', 'gaze-right', 'happy',
    'hello-surprised', 'hello-hearts',
    'sleepy', 'offline', 'flustered', 'error', 'squish', 'waiting', 'tapping',
    'needs-you', 'thinking', 'working',
  ]);
  const looks = new Set(Object.values(EXPRESSIONS).map((options) => cells(options).pixels.join()));
  assert.equal(looks.size, 17);
});

// How many cells two faces paint differently.
const differing = (a, b) => a.pixels.filter((color, index) => color !== b.pixels[index]).length;

// A face's lit cells in blobs of touching cells (corners count, as pixel-art
// lines touch), largest first, each with its size and its box.
function blobs(face) {
  const seen = new Set();
  const found = [];
  face.pixels.forEach((color, start) => {
    if (!color || seen.has(start)) return;
    const cells = [];
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const index = queue.pop();
      const [col, row] = [index % face.cols, Math.floor(index / face.cols)];
      cells.push({ col, row });
      for (const [c, r] of [-1, 0, 1].flatMap((dc) => [-1, 0, 1].map((dr) => [col + dc, row + dr]))) {
        const next = r * face.cols + c;
        if (c >= 0 && c < face.cols && r >= 0 && r < face.rows && face.pixels[next] && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    const [cols, rows] = [cells.map((c) => c.col), cells.map((c) => c.row)];
    found.push({ size: cells.length, left: Math.min(...cols), right: Math.max(...cols), top: Math.min(...rows), bottom: Math.max(...rows) });
  });
  return found.sort((a, b) => b.size - a.size);
}

// An open-eyed face's marks: what it paints wholly above the middle of its
// eyes (its two largest blobs), apart from the eyes. Cheeks and mouth sit lower.
function marks(face) {
  const [eye, ...rest] = blobs(face);
  return rest.slice(1).filter((blob) => blob.bottom < (eye.top + eye.bottom) / 2);
}

// The middle of the pupils' cells, as a column and a row.
function pupilsAt(face) {
  const found = pupilCells(face);
  const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
  return { col: mean(found.map((i) => i % face.cols)), row: mean(found.map((i) => Math.floor(i / face.cols))) };
}

// WCAG contrast between two colours.
function contrast(a, b) {
  const luminance = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('no plain open-eyed face carries a mark', () => {
  for (const name of ['idle', 'gaze-left', 'gaze-right', 'tapping', 'working']) {
    assert.deepEqual(marks(cells(EXPRESSIONS[name])), [], name);
  }
});

test('thinking glances up to one side, with a little "…" there', () => {
  const idle = cells(EXPRESSIONS.idle);
  const face = cells(EXPRESSIONS.thinking);
  assert.ok(differing(face, idle) >= 40, `thinking paints only ${differing(face, idle)} cells unlike idle`);
  const [ahead, glance] = [pupilsAt(idle), pupilsAt(face)];
  assert.ok(glance.row <= ahead.row - 1.5, `her pupils look up from row ${ahead.row.toFixed(1)} to ${glance.row.toFixed(1)}`);
  assert.ok(Math.abs(glance.col - ahead.col) >= 1, `and off to one side, from column ${ahead.col.toFixed(1)} to ${glance.col.toFixed(1)}`);
  const side = Math.sign(glance.col - ahead.col);
  // Three dots the same size in an even row, above her eyes on the side she glances to.
  const dots = marks(face).sort((a, b) => a.left - b.left);
  assert.equal(dots.length, 3, 'three dots');
  for (const dot of dots) {
    assert.deepEqual([dot.size, dot.top, dot.bottom], [dots[0].size, dots[0].top, dots[0].bottom], 'the same size, in a row');
    assert.equal(Math.sign(dot.left + dot.right - (face.cols - 1)), side, 'on the side she glances to');
  }
  assert.equal(dots[1].left - dots[0].right, dots[2].left - dots[1].right, 'evenly spaced');
});

test('needs-you opens her eyes wide under a "!", clearly unlike idle and tapping', () => {
  const face = cells(EXPRESSIONS['needs-you']);
  for (const name of ['idle', 'tapping']) {
    const other = cells(EXPRESSIONS[name]);
    assert.ok(differing(face, other) >= 40, `needs-you paints only ${differing(face, other)} cells unlike ${name}`);
  }
  // A bar with a dot under it, in the middle of her screen.
  const [bar, dot, ...more] = marks(face).sort((a, b) => a.top - b.top);
  assert.ok(bar && dot && !more.length, `a "!" is two parts, not ${marks(face).length}`);
  for (const part of [bar, dot]) assert.equal(part.left + part.right, face.cols - 1, 'centred');
  assert.ok(bar.bottom - bar.top >= 3 && bar.bottom - bar.top > bar.right - bar.left, 'a tall bar');
  assert.ok(dot.top > bar.bottom + 1 && dot.bottom - dot.top < bar.bottom - bar.top, 'and a dot under it, apart');
});

test("working's >_ prompt is bright, in the same place", () => {
  const idle = cells(EXPRESSIONS.idle);
  const face = cells(EXPRESSIONS.working);
  const added = [];
  face.pixels.forEach((color, index) => {
    if (color !== idle.pixels[index]) added.push({ col: index % face.cols, row: Math.floor(index / face.cols), color });
  });
  // A ">" and a "_" at the lower left, where it has always been.
  assert.deepEqual(added.map(({ col, row }) => [col, row]), [[7, 23], [8, 24], [7, 25], [10, 25], [11, 25], [12, 25]]);
  // Bright against every shade of her dark screen: 7:1 or more (it was about 5:1).
  for (const { color } of added) {
    for (const fill of screen.fill) assert.ok(contrast(color, fill) >= 7, `the prompt's ${color} on ${fill} is ${contrast(color, fill).toFixed(1)}:1`);
  }
});

test('the hello sequence goes sparkle, hearts, then the happy arches', () => {
  const hello = (age) => cells({ ...EXPRESSIONS['hello-surprised'], stateSince: 5000, now: 5000 + age });
  assert.deepEqual(hello(0), cells(EXPRESSIONS['hello-surprised']));
  assert.deepEqual(hello(179), cells(EXPRESSIONS['hello-surprised']));
  assert.deepEqual(hello(180), cells(EXPRESSIONS['hello-hearts']));
  assert.deepEqual(hello(759), cells(EXPRESSIONS['hello-hearts']));
  assert.deepEqual(hello(760), cells(EXPRESSIONS.happy));
  assert.deepEqual(hello(1000), cells(EXPRESSIONS.happy));
});

test('reduced motion holds the face still', () => {
  const tap = (reducedMotion, now) => cells({ ...EXPRESSIONS.tapping, reducedMotion, now });
  assert.deepEqual(tap(true, 0), tap(true, 500));
  assert.notDeepEqual(tap(false, 0), tap(false, 500));
});

test('drawing a face again reuses its scaled bitmap and glow', () => {
  const made = [];
  const document = {
    createElement: () => {
      const { ctx, calls } = recordingContext();
      const canvas = { width: 0, height: 0, calls, getContext: () => ctx };
      made.push(canvas);
      return canvas;
    },
  };
  const { draw } = loadClassic(SOURCE, { document }).BuffyPixelFace;
  const { ctx, calls } = recordingContext();
  const face = {
    x: 256, y: 341, width: 252, height: 126, cols: 56, rows: 28,
    state: 'idle', pose: 'idle', blink: false, gazeX: 0, gazeY: 0, hobby: null, reducedMotion: false, now: 0, stateSince: 0,
  };

  draw(ctx, face);
  const built = made.length;
  assert.ok(built > 0);
  draw(ctx, { ...face, now: 2000 });
  draw(ctx, { ...face, gazeX: 1 }); // round(1 / (4.5 × 0.6)) is 0 cells
  assert.equal(made.length, built);
  draw(ctx, { ...face, gazeX: 2.6 }); // one cell to the right is a new face
  const looking = made.length;
  assert.ok(looking > built);
  draw(ctx, { ...face, gazeX: 40 }); // still one cell
  assert.equal(made.length, looking);

  // Each frame is a soft glow added under the face, then the face in its box.
  const images = calls.filter((c) => c.name === 'drawImage');
  assert.equal(images.length, 10);
  assert.deepEqual(images.at(-1).args.slice(1), [130, 278, 252, 126]);
  const glowAt = calls.indexOf(images.at(-2));
  const settings = calls.slice(0, glowAt).filter((c) => c.name.startsWith('set:'));
  assert.equal(settings.findLast((c) => c.name === 'set:globalCompositeOperation').args[0], 'lighter');
  assert.equal(settings.findLast((c) => c.name === 'set:globalAlpha').args[0], 0.32);
});

// The real pixel face on recorded canvases, and the vm it runs in.
function recordedFace() {
  const made = [];
  const document = {
    createElement: () => {
      const { ctx, calls } = recordingContext();
      const canvas = { width: 0, height: 0, calls, getContext: () => ctx };
      made.push(canvas);
      return canvas;
    },
  };
  const context = loadClassic(SOURCE, { document });
  return { draw: context.BuffyPixelFace.draw, made, context };
}

// The picture on the crisp bitmap the frame drew last, cell by cell.
function drawnPicture(calls, cols, rows) {
  const crisp = calls.filter((c) => c.name === 'drawImage').at(-1).args[0];
  const pixels = new Array(cols * rows).fill(null);
  let ink = null;
  for (const { name, args } of crisp.calls) {
    if (name === 'set:fillStyle') ink = args[0];
    else if (name === 'fillRect') pixels[(args[1] / 8) * cols + args[0] / 8] = ink;
  }
  return pixels;
}

const BOX = { x: 256, y: 341, width: 252, height: 126, cols: 56, rows: 28 };
// One cell is 4.5 px here, so a gaze of 2.7 px (4.5 × 0.6) is one cell.
const ONE_CELL = 2.7;

test('a frame whose face is cached neither paints its cells again nor joins them into a key', () => {
  const { draw, context } = recordedFace();
  const grid = BOX.cols * BOX.rows;
  const work = { painted: 0, joined: 0 };
  const arrays = vm.runInContext('Array.prototype', context);
  const { fill, join } = arrays;
  arrays.fill = function countedFill(...args) {
    if (this.length === grid) work.painted += 1;
    return fill.apply(this, args);
  };
  arrays.join = function countedJoin(...args) {
    if (this.length === grid) work.joined += 1;
    return join.apply(this, args);
  };
  const { ctx } = recordingContext();
  const face = { ...BOX, state: 'idle', pose: 'idle', blink: false, gazeX: 0, gazeY: 0, hobby: null, reducedMotion: false, now: 0, stateSince: 0 };
  draw(ctx, face);
  assert.ok(work.painted > 0, 'the first frame paints its face');
  const first = { ...work };
  draw(ctx, { ...face, now: 2000 });
  draw(ctx, { ...face, gazeX: 1 }); // under one cell
  assert.deepEqual(work, first, 'frames of a face already drawn paint and join nothing');
});

test('every frame draws the face cells() paints for it, whatever was drawn before', () => {
  const { draw } = recordedFace();
  const { ctx, calls } = recordingContext();
  // Runs of frames that share a state but differ in what moves: the gaze,
  // a blink, the tap's step, the hello's age, a hobby and reduced motion.
  const frames = [];
  for (const [state, pose] of [['idle', 'idle'], ['working', null], ['thinking', null], ['needs-you', 'idle'], ['needs-you', 'tapping'], ['working', 'waiting'], ['done', null]]) {
    for (const gaze of [[0, 0], [1, 0], [-1, 1], [0, -1]]) {
      for (const blink of [false, true]) frames.push({ state, pose, gaze, blink, now: 1000 });
    }
  }
  for (const now of [0, 200, 400, 600, 800, 1000]) {
    frames.push({ state: 'needs-you', pose: 'tapping', gaze: [1, 0], now });
    frames.push({ state: 'needs-you', pose: 'tapping', gaze: [1, 0], now, reducedMotion: true });
  }
  for (const now of [50, 300, 900]) frames.push({ state: 'hello', pose: null, gaze: [0, 0], now, stateSince: 0 });
  frames.push({ state: 'idle', pose: 'idle', gaze: [0, 0], hobby: { id: 'tea' }, now: 1000 });
  frames.push({ state: 'idle', pose: 'idle', gaze: [0, 0], now: 1000 });
  for (const { gaze: [gx, gy], ...look } of frames) {
    const options = { blink: false, hobby: null, reducedMotion: false, stateSince: 0, ...look };
    draw(ctx, { ...BOX, ...options, gazeX: gx * ONE_CELL, gazeY: gy * ONE_CELL });
    const painted = cells({ cols: BOX.cols, rows: BOX.rows, ...options, gaze: { x: gx, y: gy } });
    assert.deepEqual(drawnPicture(calls, BOX.cols, BOX.rows), [...painted.pixels], JSON.stringify(look));
  }
});
