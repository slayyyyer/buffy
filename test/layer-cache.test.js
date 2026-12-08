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

test('bitmaps unused for maxIdleMs are dropped', () => {
  let time = 0;
  const made = [];
  const cache = createLayerCache({
    createCanvas: (width, height) => {
      const { ctx } = recordingContext();
      made.push(1);
      return { width, height, getContext: () => ctx };
    },
    maxIdleMs: 1000,
    now: () => time,
  });
  cache.bitmap(image, { ...spec, key: 'old' });
  time = 800;
  cache.bitmap(image, { ...spec, key: 'fresh' });
  time = 1500;
  cache.bitmap(image, { ...spec, key: 'fresh' });
  assert.equal(cache.size(), 1);
  assert.equal(made.length, 2);
  cache.bitmap(image, { ...spec, key: 'old' });
  assert.equal(made.length, 3);
});

// A cache on a clock the test moves, and the canvases it made.
function clocked(maxIdleMs = 1000) {
  const clock = { time: 0 };
  const made = [];
  const cache = createLayerCache({
    createCanvas: (width, height) => {
      const { ctx } = recordingContext();
      made.push(1);
      return { width, height, getContext: () => ctx };
    },
    maxIdleMs,
    now: () => clock.time,
  });
  return { cache, made, clock };
}

test('has() tells whether a layer is cached, without building or refreshing it', () => {
  const { cache: plain } = setup();
  assert.equal(plain.has(spec), false);
  plain.bitmap(image, spec);
  assert.equal(plain.has({ ...spec }), true);
  assert.equal(plain.has({ ...spec, filter: 'saturate(0.5)' }), false, 'another filter is another layer');
  assert.equal(plain.has({ ...spec, width: 512 }), false, 'another size is another layer');

  const { cache, made, clock } = clocked();
  cache.bitmap(image, spec);
  clock.time = 900;
  assert.equal(cache.has(spec), true);
  clock.time = 1500;
  assert.equal(cache.has(spec), false, 'a layer past maxIdleMs is as good as gone');
  assert.equal(made.length, 1);
});

test('time spent paused does not age a bitmap', () => {
  const { cache, made, clock } = clocked();
  cache.bitmap(image, spec);
  clock.time = 800;
  cache.pause();
  clock.time = 60_000;
  assert.equal(cache.has(spec), true, 'nothing ages while paused');
  cache.resume();
  clock.time = 60_100;
  assert.equal(cache.has(spec), true, 'it has been in use for 900 ms of running time');
  cache.bitmap(image, spec);
  assert.equal(made.length, 1);
  clock.time = 61_200;
  assert.equal(cache.has(spec), false, 'it ages again once resumed');
});

test('a sweep drops aged bitmaps without anything being drawn', () => {
  const { cache, clock } = clocked();
  cache.bitmap(image, { ...spec, key: 'old' });
  clock.time = 600;
  cache.bitmap(image, { ...spec, key: 'fresh' });
  clock.time = 1500;
  cache.sweep();
  assert.equal(cache.size(), 1);
  assert.equal(cache.has({ ...spec, key: 'fresh' }), true);
});

test('trim keeps only the layers it is given', () => {
  const { cache, made } = setup();
  for (const key of ['a', 'b', 'c']) cache.bitmap(image, { ...spec, key });
  cache.trim([{ ...spec, key: 'b' }, { ...spec, key: 'z' }]);
  assert.equal(cache.size(), 1);
  assert.equal(cache.has({ ...spec, key: 'b' }), true);
  cache.bitmap(image, { ...spec, key: 'b' });
  assert.equal(made.length, 3, 'a kept layer is not rebuilt');
});

test('a look being drawn survives while another look is warmed', () => {
  const { cache, made } = setup(32);
  const keys = (letter) => Array.from({ length: 13 }, (_, i) => `${letter}${i + 1}`);
  const a = keys('A');
  const b = keys('B');
  a.forEach((key) => cache.bitmap(image, { ...spec, key }));
  b.forEach((key) => {
    a.forEach((k) => cache.bitmap(image, { ...spec, key: k })); // a frame of the old look
    cache.bitmap(image, { ...spec, key }); // one warmed layer
  });
  assert.equal(made.length, 26);
  [...a, ...b].forEach((key) => cache.bitmap(image, { ...spec, key }));
  assert.equal(made.length, 26);
});

test('clear empties the cache', () => {
  const { cache } = setup();
  cache.bitmap(image, spec);
  cache.clear();
  assert.equal(cache.size(), 0);
});
