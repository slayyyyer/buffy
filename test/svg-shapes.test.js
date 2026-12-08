import test from 'node:test';
import assert from 'node:assert/strict';

import { shapesIn } from './helpers/svg-shapes.js';

const drawing = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

test('svg-shapes throws on a tag it cannot read rather than let its shape go unseen', () => {
  assert.throws(() => shapesIn(drawing(`<rect x='10' y='10' width='5' height='5'/>`)), /cannot read/);
});

test('svg-shapes places a <use> at its x and y', () => {
  const [shape] = shapesIn(drawing('<defs><rect id="dot" x="0" y="0" width="2" height="2"/></defs><use href="#dot" x="30" y="40"/>'));
  const xs = shape.outlines.flat().map((p) => p.x);
  const ys = shape.outlines.flat().map((p) => p.y);
  assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], [30, 32, 40, 42]);
});

test('svg-shapes counts nothing drawn at opacity 0 as painted', () => {
  const shapes = shapesIn(drawing('<rect id="seen" x="0" y="0" width="5" height="5"/><rect id="unseen" x="0" y="0" width="5" height="5" opacity="0"/><g opacity="0"><circle id="hidden" cx="5" cy="5" r="2"/></g>'));
  assert.deepEqual(shapes.map(({ ids }) => ids.at(-1)), ['seen']);
});
