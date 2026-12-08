// Pure description of each review sheet: which cells to draw and with what options.
// No Electron and no DOM here, so tests can run it in Node.

export const SHEET_NAMES = ['poses', 'outfits', 'accessories', 'themes', 'effects', 'faces', 'sizes', 'fallback', 'icon'];

// Copied from POSE_STATE in overlay/settings.js (a classic DOM script Node cannot import).
const POSE_STATE = {
  idle: { state: 'idle' },
  typingLeft: { state: 'working', poseOverride: 'typingLeft', category: 'editing' },
  typingRight: { state: 'working', poseOverride: 'typingRight', category: 'editing' },
  happy: { state: 'done' },
  wave: { state: 'wave' },
  sleepy: { state: 'sleepy' },
  reading: { state: 'working', poseOverride: 'reading', category: 'reading' },
  tea: { state: 'idle', hobby: { id: 'tea' }, poseOverride: 'tea' },
  gardening: { state: 'idle', hobby: { id: 'gardening' }, poseOverride: 'gardening' },
  flustered: { state: 'error', poseOverride: 'flustered' },
  tapping: { state: 'needs-you', poseOverride: 'tapping' },
  squish: { state: 'working', category: 'compacting', poseOverride: 'squish' },
  waiting: { state: 'working', poseOverride: 'waiting', category: 'editing' },
  celebrate: { state: 'done', poseOverride: 'celebrate' },
};

const REACTIONS = ['flustered', 'tapping', 'squish', 'waiting', 'celebrate'];
const FACE_SIZE = 190;
const CELL = { width: 190, height: 260 };

function baseOptions(buffy, { width, height, ...rest }) {
  return {
    characterId: 'buffy',
    look: { ...buffy.defaultLook },
    clothing: { outfit: true, bow: true, hat: true, glasses: true, wand: true },
    state: 'idle',
    category: 'thinking',
    hobby: null,
    now: 1000,
    width,
    height,
    baseY: height - 14,
    compact: false,
    cursor: null,
    reducedMotion: true,
    thoughtBubbles: 'off',
    greeting: false,
    pending: 0,
    waiting: false,
    celebration: false,
    stateSince: 0,
    ...rest,
  };
}

function cell(buffy, label, size, extra = {}, fallback = false) {
  const out = { label, width: size.width, height: size.height, options: baseOptions(buffy, { ...size, ...extra }) };
  if (fallback) out.fallback = true;
  return out;
}

function withLook(buffy, patch) {
  return { look: { ...buffy.defaultLook, ...patch } };
}

// What draws her in a pose, as the settings preview asks for it.
function poseOptions(pose) {
  const { state, category, hobby, poseOverride } = POSE_STATE[pose] || POSE_STATE.idle;
  return { state, category: category || 'thinking', hobby: hobby || null, poseOverride: poseOverride || pose };
}

// A square on the head: the manifest's headBox (a centre and a size, like the
// face box) when it has one, else the thumbnail crop.
function headCrop(buffy) {
  const box = buffy.headBox;
  if (!box) return buffy.thumbCrop;
  const side = Math.max(box.width, box.height);
  return { x: box.x - side / 2, y: box.y - side / 2, width: side, height: side };
}

// The icon's square: the head box trims her headphone cups (they span x 19.4 to
// 492.6), so the icon is wider, centred on the same point, with a margin round
// the cups and room for her tiara.
const ICON_SIDE = 540;
function iconCrop(buffy) {
  const { x, y } = buffy.headBox || { x: 256, y: 278 };
  return { x: x - ICON_SIDE / 2, y: y - ICON_SIDE / 2, width: ICON_SIDE, height: ICON_SIDE };
}

function faceCell(buffy, label, expression, size) {
  const { state = 'idle', pose = null, blink = false, gaze = { x: 0, y: 0 }, hobby = null, reducedMotion = true, now = 1000, stateSince = 0 } = expression;
  const extra = { state, poseOverride: pose, hobby, now, stateSince, reducedMotion, crop: headCrop(buffy), baseY: size.height };
  if (blink) {
    extra.reducedMotion = false;
    extra.now = 4300 * 10 + 10; // draw() blinks while now % 4300 < 115
  }
  const out = cell(buffy, label, size, extra);
  // draw() derives gaze from the cursor: park it well off to that side of the face.
  if (gaze && (gaze.x || gaze.y)) {
    out.options.cursor = { x: size.width / 2 + gaze.x * 300, y: size.height / 2 + gaze.y * 300 };
  }
  return out;
}

export function sheetCells(name, options) {
  // Manifest arrays may come from another realm (a vm context in tests): hand back plain arrays.
  return Array.from(buildCells(name, options));
}

// `pose` dresses every outfit on the outfits sheet over that pose instead of idle.
function buildCells(name, { manifest, expressions = {}, pose = null }) {
  const buffy = manifest.characters.find((c) => c.id === 'buffy');
  switch (name) {
    case 'poses':
      return buffy.supportedPoses.map((one) => cell(buffy, one, CELL, poseOptions(one)));
    case 'outfits': {
      if (pose && !buffy.supportedPoses.includes(pose)) {
        throw new Error(`Unknown pose "${pose}". Choose one of: ${buffy.supportedPoses.join(', ')}`);
      }
      const posed = pose ? poseOptions(pose) : {};
      return buffy.outfits.map((outfit) => cell(buffy, outfit, CELL, { ...posed, ...withLook(buffy, { outfit }) }));
    }
    case 'accessories': {
      const cells = [];
      for (const [slot, values] of Object.entries(buffy.accessories)) {
        for (const value of values) {
          if (value !== 'none') cells.push(cell(buffy, `${slot}:${value}`, CELL, withLook(buffy, { [slot]: value })));
        }
      }
      return cells;
    }
    case 'themes':
      return buffy.themes.map((theme) => cell(buffy, theme, CELL, withLook(buffy, { theme })));
    case 'effects': {
      const cells = [
        cell(buffy, 'needs-you', CELL, { state: 'needs-you' }),
        cell(buffy, 'needs-you pending 3', CELL, { state: 'needs-you', pending: 3 }),
        cell(buffy, 'error', CELL, { state: 'error' }),
        cell(buffy, 'done', CELL, { state: 'done' }),
        cell(buffy, 'wave', CELL, { state: 'wave', greeting: true }),
        cell(buffy, 'sleepy', CELL, { state: 'sleepy' }),
      ];
      for (const pose of REACTIONS) {
        const { state, category, poseOverride } = POSE_STATE[pose];
        cells.push(cell(buffy, pose, CELL, { state, category: category || 'thinking', poseOverride }));
      }
      cells.push(cell(buffy, 'thought bubbles', CELL, { state: 'working', category: 'thinking', thoughtBubbles: 'words' }));
      return cells;
    }
    case 'faces':
      return Object.entries(expressions).map(([label, expression]) =>
        faceCell(buffy, label, expression, { width: FACE_SIZE, height: FACE_SIZE }),
      );
    case 'sizes':
      return [
        cell(buffy, 'compact 234x300', { width: 234, height: 300 }, { compact: true, baseY: 300 - 24 }),
        cell(buffy, 'thumbnail 150x64', { width: 150, height: 64 }, { compact: true, crop: buffy.thumbCrop, baseY: 64 }),
        cell(buffy, 'preview 300x300', { width: 300, height: 300 }, { baseY: 300 - 14 }),
        cell(buffy, 'overlay 380x650', { width: 380, height: 650 }, { baseY: 650 - 44 }),
        cell(buffy, 'overlay 665x1138', { width: 665, height: 1138 }, { baseY: 1138 - 44 }),
      ];
    case 'fallback':
      return ['idle', 'working', 'done', 'needs-you'].map((state) => cell(buffy, state, CELL, { state }, true));
    case 'icon':
      return [cell(buffy, 'icon 512x512', { width: 512, height: 512 }, { crop: iconCrop(buffy), baseY: 512 })];
    default:
      throw new Error(`Unknown sheet "${name}". Choose one of: ${SHEET_NAMES.join(', ')}`);
  }
}

// The frame-cost probe cell: Buffy idle at the overlay size times the window scale, with real motion.
export function perfCell(manifest, scale = 1) {
  const buffy = manifest.characters.find((c) => c.id === 'buffy');
  const width = Math.round(380 * scale);
  const height = Math.round(650 * scale);
  return cell(buffy, `perf x${scale}`, { width, height }, { baseY: height - 44, reducedMotion: false });
}
