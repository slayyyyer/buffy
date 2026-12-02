import test from 'node:test';
import assert from 'node:assert/strict';

import { loadClassic } from './helpers/classic.js';
import { recordingContext } from './helpers/recording-context.js';

const { createLayerCache } = loadClassic(new URL('../overlay/layer-cache.js', import.meta.url)).BuffyLayerCache;

function setup(limit) {
  const made = [];
  const createCanvas = (width, height) => {
    const { ctx, calls } = recordingContext();
    const canvas = { width, height, calls, getContext: () => ctx };
    made.push(canvas);
    return canvas;
  };
  return { cache: createLayerCache({ createCanvas, limit }), made };
}

const image = { name: 'layer' };
const spec = { key: 'a', source: { x: 0, y: 0, width: 512, height: 640 }, width: 1024, height: 1280 };
const drawCalls = (canvas) => canvas.calls.filter((c) => c.name === 'drawImage');

test('draws a layer once and reuses it', () => {
  const { cache, made } = setup();
  const first = cache.bitmap(image, spec);
  const second = cache.bitmap(image, { ...spec });
  assert.equal(first, second);
  assert.equal(made.length, 1);
  assert.equal(first.width, 1024);
  assert.equal(first.height, 1280);
  assert.equal(drawCalls(first).length, 1);
  assert.deepEqual(drawCalls(first)[0].args, [image, 0, 0, 512, 640, 0, 0, 1024, 1280]);
});

test('a new size, crop or filter makes a new bitmap', () => {
  const { cache, made } = setup();
  const base = cache.bitmap(image, spec);
  const bigger = cache.bitmap(image, { ...spec, width: 512, height: 640 });
  const cropped = cache.bitmap(image, { ...spec, source: { x: 0, y: 0, width: 512, height: 300 } });
  const tinted = cache.bitmap(image, { ...spec, filter: 'saturate(0.5)' });
  assert.equal(new Set([base, bigger, cropped, tinted]).size, 4);
  assert.equal(made.length, 4);
});

test('the theme filter is baked into the bitmap', () => {
  const { cache } = setup();
  const canvas = cache.bitmap(image, { ...spec, filter: 'hue-rotate(58deg) saturate(0.82)' });
  const names = canvas.calls.map((c) => c.name);
  assert.deepEqual(canvas.calls[names.indexOf('set:filter')].args, ['hue-rotate(58deg) saturate(0.82)']);
  assert.ok(names.indexOf('set:filter') < names.indexOf('drawImage'));
});

test('the oldest bitmap is dropped past the limit, and a hit keeps one fresh', () => {
  const { cache, made } = setup(2);
  const a = cache.bitmap(image, { ...spec, key: 'a' });
  cache.bitmap(image, { ...spec, key: 'b' });
  cache.bitmap(image, { ...spec, key: 'a' });
  cache.bitmap(image, { ...spec, key: 'c' });
  assert.equal(cache.size(), 2);
  assert.equal(cache.bitmap(image, { ...spec, key: 'a' }), a);
  assert.equal(made.length, 3);
  cache.bitmap(image, { ...spec, key: 'b' });
  assert.equal(made.length, 4);
});

test('clear empties the cache', () => {
  const { cache } = setup();
  cache.bitmap(image, spec);
  cache.clear();
  assert.equal(cache.size(), 0);
});
