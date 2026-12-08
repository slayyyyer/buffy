/* global globalThis, module, document */
/**
 * Her screen face, as pixel art on the screen's own grid.
 *
 * cells() paints one frame of the face, one hex colour per cell, without a
 * canvas, so tests and tools can read it. draw() scales that up crisp
 * (nearest neighbour ×8, then one smooth resample to the face box) over a soft
 * glow, and keeps both per face, so a frame costs two image draws.
 *
 * The left eye is painted and mirrored. Only a gaze, thinking's glance and its
 * "…", the tapping mitten and working's prompt break the symmetry.
 *
 * Only her screen's 56×28 grid is supported. The eyes are laid out from
 * `cols` and `rows`, but the mouths, the cheeks, the prompt, the marks and the
 * mitten sit on fixed rows of that grid, and some on fixed columns too.
 */
(function pixelFace(root) {
  'use strict';

  const CREAM = '#f9e6dc';
  const RING_MID = '#f6cdd0';
  const RING_LOW = '#f2b4c6';
  const PUPIL = ['#4b1227', '#6b1832', '#a0243f', '#d8466d'];
  const WHITE = '#ffffff';
  const MOUTH = '#f094b6';
  const MOUTH_INSIDE = '#7a1f3c';
  const TONGUE = '#ff8fb8';
  const BLUSH = '#f0a6c4';
  const BLUSH_HOT = '#ff8fbd';
  const DIM = '#b597a8';
  const HEART = ['#ff7fae', '#ff5c93', '#e2437c'];
  // working's prompt, as bright as her eyes so it reads on the dark screen,
  // and needs-you's "!".
  const PROMPT = CREAM;
  const ALERT = HEART[0];
  const RIPPLE = ['#ffd77a', '#d9ad6a', '#a8805e'];
  const MITTEN_PINK = '#f7bfd3';
  const MITTEN_SHADE = '#e08aab';
  const CUFF = '#ec5f8e';
  // drawFace's tapping hand moves with sin(now / 130).
  const TAP_MS = Math.PI * 2 * 130;

  function blank(cols, rows) {
    const pixels = new Array(cols * rows).fill(null);
    const put = (i, j, color) => {
      if (i >= 0 && i < cols && j >= 0 && j < rows) pixels[j * cols + i] = color;
    };
    const both = (i, j, color) => {
      put(i, j, color);
      put(cols - 1 - i, j, color);
    };
    const empty = (i, j) => !pixels[j * cols + i];
    return { cols, rows, pixels, put, both, empty };
  }

  // A picture is rows of characters, and `inks` gives each character's
  // colour; any other character leaves its cell alone. `both` mirrors it too.
  function stamp(face, picture, left, top, inks, both = false) {
    picture.forEach((line, j) => {
      for (let i = 0; i < line.length; i += 1) {
        const color = inks[line[i]];
        if (!color) continue;
        if (both) face.both(left + i, top + j, color);
        else face.put(left + i, top + j, color);
      }
    });
  }

  function cellsIn(cx, cy, rx, ry, visit) {
    for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j += 1) {
      for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i += 1) {
        const dx = (i + 0.5 - cx) / rx;
        const dy = (j + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) visit(i, j, dy);
      }
    }
  }

  // Where the left eye and the mouth sit, from the approved mock.
  function layout(cols, rows) {
    const ex = cols / 2 - cols * 0.262;
    const ey = rows / 2 + rows * 0.068;
    return { ex, ey, erx: cols * 0.098, ery: rows * 0.26, c: Math.round(ex), r: Math.round(ey), mc: Math.floor(cols / 2) };
  }

  // A cream ring that warms to pink at the bottom, a tall dark pupil that
  // glows red-pink at its base, a pixel sparkle and a catch-light. The pupil
  // and its lights follow the gaze; the ring stays put. Nothing above row
  // `lid` is painted.
  function openEyes(face, { ex, ey, erx, ery }, { gx, gy, wide = 1, lid = -Infinity }) {
    const pcx = ex + 0.65;
    const pcy = ey + 0.45;
    const prx = erx * 0.5;
    const pry = ery * 0.66;
    const ring = [];
    cellsIn(ex, ey, erx * wide, ery * wide, (i, j, dy) => ring.push([i, j, dy > 0.62 ? RING_LOW : dy > 0.34 ? RING_MID : CREAM]));
    const pupil = [];
    cellsIn(pcx, pcy, prx, pry, (i, j, dy) => pupil.push([i, j, dy > 0.74 ? PUPIL[3] : dy > 0.42 ? PUPIL[2] : dy > 0.1 ? PUPIL[1] : PUPIL[0]]));
    const sx = Math.floor(pcx - 1.05);
    const sy = Math.floor(pcy - pry * 0.5);
    const lights = [[sx, sy], [sx - 1, sy], [sx + 1, sy], [sx, sy - 1], [sx, sy + 1], [Math.floor(pcx + 0.35), Math.floor(pcy + 1.05)]];
    const put = (i, j, color) => {
      if (j >= lid) face.put(i, j, color);
    };
    for (const side of [-1, 1]) {
      const mx = (i) => (side < 0 ? i : face.cols - 1 - i);
      for (const [i, j, color] of ring) put(mx(i), j, color);
      for (const [i, j, color] of pupil) put(mx(i) + gx, j + gy, color);
      for (const [i, j] of lights) put(mx(i) + gx, j + gy, WHITE);
    }
  }

  const CLOSED = [[-4, 0], [-3, 1], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 0]];
  const ARCH = [[-4, 2], [-4, 1], [-3, 0], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, 0], [3, 1], [3, 2]];

  // Eye painters. Each paints the left eye and its mirror.
  const EYES = {
    open: (face, at, look) => openEyes(face, at, look),
    // needs-you's eyes are a touch wider, as drawFace's were.
    wide: (face, at, look) => openEyes(face, at, { ...look, wide: 1.08 }),
    // Thinking: both pupils glance up and to the right, wherever the cursor is.
    glancing: (face, at) => openEyes(face, at, { gx: 1, gy: -2 }),
    closed: (face, { c, r }) => {
      for (const [di, dj] of CLOSED) face.both(c + di, r + 1 + dj, CREAM);
    },
    // Closed and dreaming, with a flick of lashes at the outer corner.
    sleeping: (face, { c, r }) => {
      for (const [di, dj] of [...CLOSED, [-5, -1]]) face.both(c + di, r + 1 + dj, CREAM);
    },
    // Switched off: two dim lines.
    off: (face, { c, r }) => stamp(face, ['########'], c - 4, r + 1, { '#': DIM }, true),
    arches: (face, { c, r }) => {
      for (const [di, dj] of ARCH) face.both(c + di, r + dj, CREAM);
    },
    spiral: (face, { c, r }) => stamp(face, [
      '...####..',
      '.......#.',
      '..####..#',
      '.#....#.#',
      '#..##.#.#',
      '#.#...#.#',
      '#..###..#',
      '.#.....#.',
      '..#####..',
    ], c - 4, r - 4, { '#': CREAM }, true),
    squeezed: (face, { c, r }) => stamp(face, [
      '##......',
      '..##....',
      '....##..',
      '......##',
      '....##..',
      '..##....',
      '##......',
    ], c - 4, r - 3, { '#': CREAM }, true),
    // Half-lidded, bored of waiting.
    lidded: (face, at, look) => {
      openEyes(face, at, { ...look, lid: at.r });
      for (let i = at.c - 5; i <= at.c + 5; i += 1) face.both(i, at.r, CREAM);
    },
    sparkling: (face, { c, r }) => stamp(face, [
      '....p....',
      '....c....',
      '....c....',
      '...cwc...',
      'pccwwwccp',
      '...cwc...',
      '....c....',
      '....c....',
      '....p....',
    ], c - 4, r - 4, { w: WHITE, c: CREAM, p: MOUTH }, true),
    hearts: (face, { c, r }) => stamp(face, [
      '.aaa...aaa.',
      'awwaa.aaaaa',
      'awaaaaaaaaa',
      'aaaaaaaaaaa',
      'bbbbbbbbbbb',
      '.bbbbbbbbb.',
      '..bbbbbbb..',
      '...ddddd...',
      '....ddd....',
      '.....d.....',
    ], c - 5, r - 5, { a: HEART[0], b: HEART[1], d: HEART[2], w: WHITE }, true),
  };

  // Mouth painters, centred on the middle of the face.
  const MOUTHS = {
    // The approved "u".
    smile: (face, { mc }) => {
      for (const [di, j] of [[-4, 18], [-4, 19], [-3, 20], [-2, 21], [-1, 21]]) face.both(mc + di, j, MOUTH);
    },
    // An open smile with a little tongue.
    grin: (face, { mc }) => {
      for (let i = mc - 4; i < mc + 4; i += 1) face.put(i, 18, MOUTH);
      for (let i = mc - 3; i < mc + 3; i += 1) face.put(i, 19, MOUTH_INSIDE);
      face.both(mc - 4, 19, MOUTH);
      for (let i = mc - 2; i < mc + 2; i += 1) face.put(i, 20, TONGUE);
      face.both(mc - 3, 20, MOUTH);
      for (let i = mc - 2; i < mc + 2; i += 1) face.put(i, 21, MOUTH);
    },
    // A round "o", calling for you.
    call: (face, { mc }) => {
      for (const [di, j] of [[-1, 18], [-2, 19], [-2, 20], [-1, 21]]) face.both(mc + di, j, MOUTH);
    },
    oh: (face, { mc }) => stamp(face, ['.##.', '#..#', '.##.'], mc - 2, 19, { '#': MOUTH }),
    snore: (face, { mc }) => stamp(face, ['.##.', '#..#', '.##.'], mc - 2, 20, { '#': MOUTH }),
    wobble: (face, { mc }) => stamp(face, ['.##....##.', '#..#..#..#', '....##....'], mc - 5, 18, { '#': MOUTH }),
    pout: (face, { mc }) => stamp(face, ['.##.', '####', '.##.'], mc - 2, 19, { '#': MOUTH }),
    hmm: (face, { mc }) => stamp(face, ['.#..#.', '######', '.####.'], mc - 3, 19, { '#': MOUTH }),
    flat: (face, { mc }) => stamp(face, ['######'], mc - 3, 20, { '#': MOUTH }),
    off: (face, { mc }) => stamp(face, ['#....#', '.####.'], mc - 3, 19, { '#': DIM }),
  };

  // Three little dashes on each cheek. The tapping mitten covers the right one.
  function blush(face, color, right = true) {
    for (const i of [3, 5, 7]) {
      for (const j of [20, 21]) {
        face.put(i, j, color);
        if (right) face.put(face.cols - 1 - i, j, color);
      }
    }
  }

  // A little `>_` at the lower left, like a terminal prompt.
  function prompt(face) {
    stamp(face, ['#.....', '.#....', '#..###'], 7, 23, { '#': PROMPT });
  }

  // Marks a face can carry at the top of the screen.
  const MARKS = {
    // Thinking: a little "…" up at the right, where her eyes glance.
    thought: (face) => stamp(face, ['##.##.##', '##.##.##'], face.cols - 12, 5, { '#': CREAM }),
    // Needs you: a "!" in the middle, between her eyes.
    alert: (face, { mc }) => stamp(face, ['##', '##', '##', '##', '..', '##', '##'], mc - 1, 3, { '#': ALERT }),
  };

  // The upper half of a ring of cells around (cx, cy).
  function arc(face, cx, cy, radius, color) {
    for (let j = Math.floor(cy - radius - 1); j + 0.5 < cy; j += 1) {
      for (let i = Math.floor(cx - radius - 1); i <= Math.ceil(cx + radius); i += 1) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy);
        if (Math.abs(d - radius) < 0.5 && i >= 0 && j >= 0 && face.empty(i, j)) face.put(i, j, color);
      }
    }
  }

  // Her felt mitten: light pink, a notch by the thumb, a hot-pink cuff.
  const MITTEN = [
    '..##.',
    '.####',
    '#####',
    '#n###',
    '.####',
    '.ccc.',
  ];

  // Which of the tap's four steps a frame shows; -1 is reduced motion's still tap.
  const tapStep = (reducedMotion, now) => (reducedMotion ? -1 : Math.floor(((now % TAP_MS) / TAP_MS) * 4));

  // A mitten reaching in at the lower right to tap the glass. Each tap sends
  // a ring out from the fingertip, behind the eye; with reduced motion (step
  // -1) the mitten rests on the glass with two still rings.
  function tap(face, step) {
    const pressed = step < 2;
    const rings = step < 0 ? [0, 2] : step < 3 ? [step] : [];
    for (const k of rings) arc(face, face.cols - 5, 18.5, 2 + k, RIPPLE[k]);
    stamp(face, MITTEN, face.cols - 8, pressed ? 18 : 19, { '#': MITTEN_PINK, n: MITTEN_SHADE, c: CUFF });
  }

  // Which eyes, mouth and touches a frame gets, in drawFace's order.
  function features({ state, pose, blink, hobby, now, stateSince }) {
    const helloAge = state === 'hello' ? Math.max(0, now - stateSince) : -1;
    const surprised = helloAge >= 0 && helloAge < 180;
    const smitten = helloAge >= 180 && helloAge < 760;
    const happy = state === 'done' || state === 'hello' || state === 'wave' || Boolean(hobby) || pose === 'celebrate';
    const flustered = pose === 'flustered' || state === 'error';

    let eyes = state === 'needs-you' ? 'wide' : state === 'thinking' ? 'glancing' : 'open';
    if (flustered) eyes = 'spiral';
    else if (pose === 'squish') eyes = 'squeezed';
    else if (state === 'offline') eyes = 'off';
    else if (state === 'sleepy') eyes = 'sleeping';
    else if (pose === 'waiting') eyes = 'lidded';
    else if (surprised) eyes = 'sparkling';
    else if (smitten) eyes = 'hearts';
    else if (happy) eyes = 'arches';
    else if (blink) eyes = 'closed';

    let mouth = 'smile';
    if (state === 'error') mouth = 'call';
    else if (flustered) mouth = 'wobble';
    else if (pose === 'squish') mouth = 'pout';
    else if (pose === 'waiting') mouth = 'flat';
    else if (pose === 'tapping') mouth = 'oh';
    else if (state === 'offline') mouth = 'off';
    else if (state === 'needs-you') mouth = 'call';
    else if (surprised) mouth = 'oh';
    else if (happy) mouth = 'grin';
    else if (state === 'thinking') mouth = 'hmm';
    else if (state === 'sleepy') mouth = 'snore';

    let cheeks = BLUSH;
    if (state === 'offline' || state === 'error') cheeks = null;
    else if (surprised || smitten) cheeks = BLUSH_HOT;

    // The prompt and the marks belong to her own faces for working, thinking
    // and needing you (blinks included); reactions take the whole screen.
    const own = (look) => eyes === look || eyes === 'closed';
    let mark = null;
    if (state === 'thinking' && own('glancing')) mark = 'thought';
    else if (state === 'needs-you' && eyes === 'wide' && pose !== 'tapping') mark = 'alert';

    return {
      eyes,
      mouth,
      cheeks,
      prompt: state === 'working' && own('open'),
      mark,
      tap: pose === 'tapping',
    };
  }

  const toCell = (value) => Math.max(-1, Math.min(1, Math.round(Number(value) || 0)));

  // The eyes that follow the gaze; every other painter ignores it.
  const FOLLOWS_GAZE = new Set(['open', 'wide', 'lidded']);

  // All that one frame's picture depends on: its features, the gaze where the
  // eyes follow it, and the tap's step where she taps. `key` is the same for
  // two frames exactly when their pictures are.
  function picture({
    cols = 56,
    rows = 28,
    state = 'idle',
    pose = null,
    blink = false,
    gaze = { x: 0, y: 0 },
    hobby = null,
    reducedMotion = false,
    now = 0,
    stateSince = 0,
  } = {}) {
    const parts = features({ state, pose, blink, hobby, now, stateSince });
    const follows = FOLLOWS_GAZE.has(parts.eyes);
    const gx = follows ? toCell(gaze?.x) : 0;
    const gy = follows ? toCell(gaze?.y) : 0;
    const step = parts.tap ? tapStep(reducedMotion, now) : null;
    const key = `${cols}x${rows}|${parts.eyes}|${gx},${gy}|${parts.mouth}|${parts.cheeks}|${parts.prompt}|${parts.mark}|${step}`;
    return { cols, rows, parts, gx, gy, step, key };
  }

  function paint({ cols, rows, parts, gx, gy, step }) {
    const face = blank(cols, rows);
    const at = layout(cols, rows);
    EYES[parts.eyes](face, at, { gx, gy });
    if (parts.cheeks) blush(face, parts.cheeks, !parts.tap);
    MOUTHS[parts.mouth](face, at);
    if (parts.prompt) prompt(face);
    if (parts.mark) MARKS[parts.mark](face, at);
    if (parts.tap) tap(face, step);
    return { cols, rows, pixels: face.pixels };
  }

  function cells(options) {
    return paint(picture(options));
  }

  const SCALE = 8;
  // The glow is blurred anyway, so it is kept at two pixels a cell.
  const GLOW_SCALE = 2;
  // Enough for every frame of tapping (four steps, three wiggled gazes) and then some.
  const LIMIT = 16;
  const bitmaps = new Map();

  function canvasOf(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  // The crisp face (nearest neighbour ×8) and its blurred glow, built once per
  // picture and blur and kept in a small LRU. A frame whose picture is kept
  // paints no cells.
  function bitmapsFor(frame, blur) {
    const key = `${frame.key}|${blur}`;
    const hit = bitmaps.get(key);
    if (hit) {
      bitmaps.delete(key);
      bitmaps.set(key, hit);
      return hit;
    }
    const face = paint(frame);
    const crisp = canvasOf(face.cols * SCALE, face.rows * SCALE);
    const g = crisp.getContext('2d');
    face.pixels.forEach((color, index) => {
      if (!color) return;
      g.fillStyle = color;
      g.fillRect((index % face.cols) * SCALE, Math.floor(index / face.cols) * SCALE, SCALE, SCALE);
    });
    const pad = Math.ceil(blur * 3);
    const glow = canvasOf(face.cols * GLOW_SCALE + pad * 2, face.rows * GLOW_SCALE + pad * 2);
    const h = glow.getContext('2d');
    h.filter = `blur(${blur}px)`;
    h.drawImage(crisp, pad, pad, face.cols * GLOW_SCALE, face.rows * GLOW_SCALE);
    const entry = { crisp, glow, pad };
    bitmaps.set(key, entry);
    while (bitmaps.size > LIMIT) bitmaps.delete(bitmaps.keys().next().value);
    return entry;
  }

  function draw(ctx, { x, y, width, height, cols, rows, gazeX = 0, gazeY = 0, ...look }) {
    const cell = width / cols;
    const frame = picture({
      ...look,
      cols,
      rows,
      gaze: { x: Math.round(gazeX / (cell * 0.6)), y: Math.round(gazeY / (cell * 0.6)) },
    });
    // blur(max(1, cell × 0.9)px) on the face box, in the glow bitmap's pixels.
    const blur = Math.round(((Math.max(1, cell * 0.9) * GLOW_SCALE) / cell) * 10) / 10;
    const { crisp, glow, pad } = bitmapsFor(frame, blur);
    const left = x - width / 2;
    const top = y - height / 2;
    const unitX = width / (cols * GLOW_SCALE);
    const unitY = height / (rows * GLOW_SCALE);

    ctx.save();
    // The glow is a blur, so a plain bilinear stretch looks the same and costs less.
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.32;
    ctx.drawImage(glow, left - pad * unitX, top - pad * unitY, glow.width * unitX, glow.height * unitY);
    ctx.restore();
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(crisp, left, top, width, height);
    ctx.restore();
  }

  // One entry per expression she has, as cells() options. Each means the same
  // through draw(): `pose` is the pose override, a gaze is where the cursor
  // is, and reduced motion holds a moving face still.
  const expression = (options) => ({
    cols: 56,
    rows: 28,
    state: 'idle',
    pose: null,
    blink: false,
    gaze: { x: 0, y: 0 },
    hobby: null,
    reducedMotion: true,
    now: 1000,
    stateSince: 0,
    ...options,
  });
  const EXPRESSIONS = {
    idle: expression({ pose: 'idle' }),
    blink: expression({ pose: 'idle', blink: true }),
    'gaze-left': expression({ pose: 'idle', gaze: { x: -1, y: 0 } }),
    'gaze-right': expression({ pose: 'idle', gaze: { x: 1, y: 0 } }),
    happy: expression({ state: 'done' }),
    'hello-surprised': expression({ state: 'hello', now: 100 }),
    'hello-hearts': expression({ state: 'hello', now: 400 }),
    sleepy: expression({ state: 'sleepy' }),
    offline: expression({ state: 'offline' }),
    flustered: expression({ pose: 'flustered' }),
    error: expression({ state: 'error' }),
    squish: expression({ state: 'working', pose: 'squish' }),
    waiting: expression({ state: 'working', pose: 'waiting' }),
    tapping: expression({ state: 'needs-you', pose: 'tapping' }),
    // A pose other than tapping, or draw() would take needs-you's own pose.
    'needs-you': expression({ state: 'needs-you', pose: 'idle' }),
    thinking: expression({ state: 'thinking' }),
    working: expression({ state: 'working' }),
  };

  const api = { cells, draw, EXPRESSIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BuffyPixelFace = api;
})(globalThis);
