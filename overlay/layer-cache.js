/* global globalThis, module, performance */
/**
 * Bitmaps for character layers.
 *
 * A layer is drawn once into a canvas of device pixels (with any colour filter
 * baked in) and that canvas is what every later frame draws. That keeps costly
 * SVG filters out of the frame loop. The cache is an LRU: a hit is moved to the
 * back, entries unused for more than `maxIdleMs` are dropped from the front,
 * and the front is dropped again once there are more than `limit`.
 */
(function layerCache(root) {
  'use strict';

  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function createLayerCache({ createCanvas, limit = 16, maxIdleMs = Infinity, now = clock }) {
    const bitmaps = new Map();

    function bitmap(image, { key, source, width, height, filter = null }) {
      const time = now();
      for (const [oldId, old] of bitmaps) {
        if (time - old.used <= maxIdleMs) break;
        bitmaps.delete(oldId);
      }
      const id = [key, source.x, source.y, source.width, source.height, width, height, filter].join('|');
      const hit = bitmaps.get(id);
      if (hit) {
        bitmaps.delete(id);
        hit.used = time;
        bitmaps.set(id, hit);
        return hit.canvas;
      }
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      if (filter) ctx.filter = filter;
      ctx.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, width, height);
      bitmaps.set(id, { canvas, used: time });
      while (bitmaps.size > limit) bitmaps.delete(bitmaps.keys().next().value);
      return canvas;
    }

    return { bitmap, size: () => bitmaps.size, clear: () => bitmaps.clear() };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { createLayerCache };
  else root.BuffyLayerCache = { createLayerCache };
})(globalThis);
