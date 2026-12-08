import test from 'node:test';
import assert from 'node:assert/strict';

import { segmentDistance } from './helpers/buffy-head.js';

test('segmentDistance measures to the point when a segment has no length', () => {
  const a = { x: 10, y: 20 };
  assert.equal(segmentDistance({ x: 13, y: 24 }, a, { ...a }), 5);
  assert.equal(segmentDistance(a, a, { ...a }), 0);
});
