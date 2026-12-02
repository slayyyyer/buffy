// REFERENCE ONLY, kept with docs/superpowers/specs/2026-12-02-buffy-felt-plush-design.md.
// How the mock changed the renderer: the new face box, the tiara, idle arms under the
// outfit, and drawPixelFace (the pixel-art face). Applied to a copy, never to overlay/.
// It was written for a throwaway copy of the app during brainstorming. Nothing
// in the app or the tests runs it, and the real art script replaces it.

// Patch the scratch app copy for the plush-robot mockup:
//  - manifest: the screen-sized face box, a pixel face grid, a front (head)
//    layer, and a tiara hat
//  - catalog: allow the tiara
//  - renderer: draw arms under the outfit and the head over both, keep the
//    idle arms in compact, and draw the face as crisp pixel art.
// Always starts from pristine copies, so it can be re-run.
import fs from 'node:fs';
import path from 'node:path';

const S = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const OVERLAY = path.join(S, 'mock', 'overlay');

function pristine(rel) {
  const live = path.join(OVERLAY, rel);
  const keep = path.join(S, 'pristine', rel);
  if (!fs.existsSync(keep)) {
    fs.mkdirSync(path.dirname(keep), { recursive: true });
    fs.copyFileSync(path.join(path.resolve('overlay'), rel), keep);
  }
  return { live, text: fs.readFileSync(keep, 'utf8').replace(/\r\n/g, '\n') };
}

function patcher(text) {
  let code = text;
  return {
    swap(from, to) {
      if (!code.includes(from)) throw new Error(`patch target missing:\n${from}`);
      code = code.replace(from, to);
    },
    get code() {
      return code;
    },
  };
}

{
  const { live, text } = pristine('characters/manifest.js');
  const p = patcher(text);
  p.swap(
    'face: { x: 256, y: 279, width: 224, height: 136 },',
    'face: { x: 256, y: 341, width: 252, height: 126 },\n        pixelFace: { cols: 56, rows: 28 },',
  );
  p.swap(
    "sunhat: 'buffy/accessories/hat-sunhat.svg',",
    "sunhat: 'buffy/accessories/hat-sunhat.svg',\n      tiara: 'buffy/accessories/hat-tiara.svg',",
  );
  p.swap("hat: ['none', 'beret', 'party', 'sunhat'],", "hat: ['none', 'beret', 'party', 'sunhat', 'tiara'],");
  fs.writeFileSync(live, p.code);
}

{
  const { live, text } = pristine('catalog.cjs');
  const p = patcher(text);
  p.swap(
    "{ id: 'sunhat', label: 'Sun hat', swatch: ['#f3dfb6', '#c9a15f'] },",
    "{ id: 'sunhat', label: 'Sun hat', swatch: ['#f3dfb6', '#c9a15f'] },\n      { id: 'tiara', label: 'Tiara', swatch: ['#f9d25a', '#ff5fa8'] },",
  );
  fs.writeFileSync(live, p.code);
}

// The frozen shot clock (now = 600000) can put the hobby scheduler to sleep
// before prefs arrive, and the pose smoother then never leaves 'sleepy'.
// Mockups want her awake every time.
{
  const { live, text } = pristine('renderer.js');
  const p = patcher(text);
  p.swap(
    `    now: performance.now(),
    idleHobbies: true,
    sleepAfterMs: 120000,`,
    `    now: performance.now(),
    idleHobbies: false,
    sleepAfterMs: 86400000,`,
  );
  fs.writeFileSync(live, p.code);
}

const PIXEL_FACE = String.raw`
  const pixelBuffers = new Map();
  function pixelBuffer(key, w, h) {
    let buf = pixelBuffers.get(key);
    if (!buf || buf.canvas.width !== w || buf.canvas.height !== h) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      buf = { canvas, ctx: canvas.getContext('2d') };
      pixelBuffers.set(key, buf);
    }
    return buf;
  }

  // The screen face as pixel art: drawn cell by cell on the same coarse grid
  // as the screen's stepped corners, then scaled up crisp with a soft glow.
  // Everything is drawn for the left eye and mirrored, so it is symmetric.
  function drawPixelFace(ctx, { pixel, x, y, width, height, state, pose = null, blink, gazeX = 0, gazeY = 0, hobby, now = 0, stateSince = 0 }) {
    const cols = pixel.cols;
    const rows = pixel.rows;
    const low = pixelBuffer('low', cols, rows);
    const g = low.ctx;
    g.clearRect(0, 0, cols, rows);
    const put = (i, j, color) => {
      g.fillStyle = color;
      g.fillRect(i, j, 1, 1);
    };
    const both = (i, j, color) => {
      put(i, j, color);
      put(cols - 1 - i, j, color);
    };
    const cellsIn = (ecx, ecy, rx, ry, visit) => {
      for (let j = Math.floor(ecy - ry); j <= Math.ceil(ecy + ry); j += 1) {
        for (let i = Math.floor(ecx - rx); i <= Math.ceil(ecx + rx); i += 1) {
          const dx = (i + 0.5 - ecx) / rx;
          const dy = (j + 0.5 - ecy) / ry;
          if (dx * dx + dy * dy <= 1) visit(i, j, dy);
        }
      }
    };

    const cell = width / cols;
    const gx = Math.max(-1, Math.min(1, Math.round(gazeX / (cell * 0.6))));
    const gy = Math.max(-1, Math.min(1, Math.round(gazeY / (cell * 0.6))));
    const ex = cols / 2 - cols * 0.262;
    const ey = rows / 2 + rows * 0.068;
    const erx = cols * 0.098;
    const ery = rows * 0.26;
    const cream = '#f9e6dc';
    const happy = state === 'done' || state === 'hello' || state === 'wave' || hobby || pose === 'celebrate';
    const closed = blink || state === 'sleepy' || state === 'offline';

    if (happy) {
      // ^ ^ arches
      const c = Math.round(ex);
      for (const [di, dj] of [[-4, 2], [-4, 1], [-3, 0], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, 0], [3, 1], [3, 2]]) {
        both(c + di, Math.round(ey) + dj, cream);
      }
    } else if (closed) {
      const c = Math.round(ex);
      for (const [di, dj] of [[-4, 0], [-3, 1], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 0]]) {
        both(c + di, Math.round(ey) + 1 + dj, cream);
      }
    } else {
      // A cream ring that warms to pink at the bottom, a tall dark pupil that
      // glows red-pink at its base, a pixel sparkle and a catch-light.
      const pcx = ex + 0.65;
      const pcy = ey + 0.45;
      const prx = erx * 0.5;
      const pry = ery * 0.66;
      const ring = [];
      cellsIn(ex, ey, erx, ery, (i, j, dy) => ring.push([i, j, dy > 0.62 ? '#f2b4c6' : dy > 0.34 ? '#f6cdd0' : cream]));
      const pupil = [];
      cellsIn(pcx, pcy, prx, pry, (i, j, dy) => pupil.push([i, j, dy > 0.74 ? '#d8466d' : dy > 0.42 ? '#a0243f' : dy > 0.1 ? '#6b1832' : '#4b1227']));
      const sx = Math.floor(pcx - 1.05);
      const sy = Math.floor(pcy - pry * 0.5);
      const sparkle = [[sx, sy], [sx - 1, sy], [sx + 1, sy], [sx, sy - 1], [sx, sy + 1]];
      const dot = [[Math.floor(pcx + 0.35), Math.floor(pcy + 1.05)]];
      for (const side of [-1, 1]) {
        const mx = (i) => (side < 0 ? i : cols - 1 - i);
        const shift = (i) => mx(i) + gx;
        for (const [i, j, color] of ring) put(mx(i), j, color);
        for (const [i, j, color] of pupil) put(shift(i), j + gy, color);
        for (const [i, j] of sparkle) put(shift(i), j + gy, '#ffffff');
        for (const [i, j] of dot) put(shift(i), j + gy, '#ffffff');
      }
    }

    // Three little blush dashes beside each eye.
    for (const i of [3, 5, 7]) {
      both(i, 20, '#f0a6c4');
      both(i, 21, '#f0a6c4');
    }

    // Mouth
    const mouth = '#f094b6';
    const mc = Math.floor(cols / 2);
    if (happy) {
      for (let i = mc - 4; i < mc + 4; i += 1) put(i, 18, mouth);
      for (let i = mc - 3; i < mc + 3; i += 1) put(i, 19, '#7a1f3c');
      both(mc - 4, 19, mouth);
      for (let i = mc - 2; i < mc + 2; i += 1) put(i, 20, '#ff8fb8');
      both(mc - 3, 20, mouth);
      for (let i = mc - 2; i < mc + 2; i += 1) put(i, 21, mouth);
    } else if (state === 'needs-you' || state === 'error') {
      for (const [i, j] of [[-1, 18], [-2, 19], [-2, 20], [-1, 21]]) both(mc + i, j, mouth);
    } else {
      both(mc - 4, 18, mouth);
      both(mc - 4, 19, mouth);
      both(mc - 3, 20, mouth);
      both(mc - 2, 21, mouth);
      both(mc - 1, 21, mouth);
    }

    // Scale up crisp: nearest-neighbour to a whole multiple first, then one
    // smooth resample to the screen, so every cell comes out the same size.
    const k = 8;
    const mid = pixelBuffer('mid', cols * k, rows * k);
    mid.ctx.clearRect(0, 0, cols * k, rows * k);
    mid.ctx.imageSmoothingEnabled = false;
    mid.ctx.drawImage(low.canvas, 0, 0, cols * k, rows * k);
    const left = x - width / 2;
    const top = y - height / 2;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.32;
    ctx.filter = 'blur(' + Math.max(1, cell * 0.9).toFixed(1) + 'px)';
    ctx.drawImage(mid.canvas, left, top, width, height);
    ctx.restore();
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mid.canvas, left, top, width, height);
    ctx.restore();
  }
`;

{
  const { live, text } = pristine('character-system.js');
  const p = patcher(text);
  p.swap(
    'if (character.base) list.push(character.base);',
    'if (character.base) list.push(character.base);\n      if (character.front) list.push(character.front);',
  );
  p.swap(
    `      drawImage(imageFor(character.id, character.base), character.base);
      if (clothing.outfit !== false && look.outfit && look.outfit !== 'none') {
        const outfitRel = character.outfitAssets?.[look.outfit];
        drawImage(imageFor(character.id, outfitRel), outfitRel, { filter: theme.filter });
      }
      if (!compact) {
        const poseRel = character.poses?.[pose];
        drawImage(imageFor(character.id, poseRel), poseRel);
      }`,
    `      drawImage(imageFor(character.id, character.base), character.base);
      {
        const poseRel = character.poses?.idle; // only the idle arms are redrawn so far
        drawImage(imageFor(character.id, poseRel), poseRel);
      }
      if (clothing.outfit !== false && look.outfit && look.outfit !== 'none') {
        const outfitRel = character.outfitAssets?.[look.outfit];
        drawImage(imageFor(character.id, outfitRel), outfitRel, { filter: theme.filter });
      }
      if (character.front) drawImage(imageFor(character.id, character.front), character.front);`,
  );
  p.swap(
    `        drawFace(ctx, {
          x: faceCenterX,`,
    `        (character.pixelFace ? drawPixelFace : drawFace)(ctx, {
          pixel: character.pixelFace,
          x: faceCenterX,`,
  );
  p.swap('  function drawThought(ctx, {', `${PIXEL_FACE}\n  function drawThought(ctx, {`);
  fs.writeFileSync(live, p.code);
}
console.log('plush patch applied');
