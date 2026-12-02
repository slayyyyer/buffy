/* global globalThis, module */
/**
 * Bitmaps for character layers.
 *
 * A layer is drawn once into a canvas of device pixels (with any colour filter
 * baked in) and that canvas is what every later frame draws. That keeps costly
 * SVG filters out of the frame loop. The cache is a small LRU: a hit is moved
 * to the back, and the front is dropped once there are more than `limit`.
 */
(function layerCache(root) {
  'use strict';

  function createLayerCache({ createCanvas, limit = 16 }) {
    const bitmaps = new Map();

    function bitmap(image, { key, source, width, height, filter = null }) {
      const id = [key, source.x, source.y, source.width, source.height, width, height, filter].join('|');
      const hit = bitmaps.get(id);
      if (hit) {
        bitmaps.delete(id);
        bitmaps.set(id, hit);
        return hit;
      }
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      if (filter) ctx.filter = filter;
      ctx.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, width, height);
      bitmaps.set(id, canvas);
      while (bitmaps.size > limit) bitmaps.delete(bitmaps.keys().next().value);
      return canvas;
    }

    return { bitmap, size: () => bitmaps.size, clear: () => bitmaps.clear() };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { createLayerCache };
  else root.BuffyLayerCache = { createLayerCache };
})(globalThis);
