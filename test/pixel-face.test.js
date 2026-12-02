import test from 'node:test';
import assert from 'node:assert/strict';

import { loadClassic } from './helpers/classic.js';
import { recordingContext } from './helpers/recording-context.js';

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

test('every expression except gaze, tapping and working is symmetric', () => {
  const lopsided = new Set(['gaze-left', 'gaze-right', 'tapping', 'working']);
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
