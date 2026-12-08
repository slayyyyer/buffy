// Where everything is on Buffy, from the approved mock.
//
// Shapes are authored in the reference image's own pixel space (its centre
// line is x=282, feet at y=410) and mapped onto Buffy's 512x640 canvas with
// one transform, REF. The screen is authored in canvas units on the face's
// pixel grid (4.5 units a cell), so its stepped corners line up with the face.
// The points and boxes exported here are in canvas units; the head's outline
// (RIM_STEPS, RIM_BOTTOM, headOutline) is in reference pixels, like the rest
// of the mock's art.
import { n, pt } from './svg.mjs';

export const SCALE = 1.3;
const SHIFT = [-110.6, 53];
export const REF = `matrix(${SCALE} 0 0 ${SCALE} ${SHIFT[0]} ${SHIFT[1]})`;
export const C = 282;
export const MIRROR = `matrix(-1 0 0 1 ${2 * C} 0)`;

// A reference-space point on the canvas, and back.
export const toCanvas = ([x, y]) => ({ x: SCALE * x + SHIFT[0], y: SCALE * y + SHIFT[1] });
export const toRef = ({ x, y }) => [(x - SHIFT[0]) / SCALE, (y - SHIFT[1]) / SCALE];

// MIRROR on the canvas, where her centre line C lands on x=256.
export const FLIP = 'matrix(-1 0 0 1 512 0)';
export const flip = ({ x, ...rest }) => ({ x: 512 - x, ...rest });

// ---------------------------------------------------------------- the head
export const RIM_STEPS = [[54, 27], [63, 46], [72, 62], [90, 97], [99, 110], [108, 118], [117, 125], [126, 131], [147, 139], [153, 150], [162, 158], [174, 163], [186, 166]];
export const RIM_BOTTOM = [[258, 166], [264, 161], [270, 155], [276, 148], [281, 140], [285, 130], [288, 116], [290, 98], [291.5, 70], [292, 30], [292, 0]];

// A stepped "pixel cloud" outline: [yTop, halfWidth] steps down the sides,
// then a smooth rounded underside. With no arguments, her rim.
export function headOutline(steps = RIM_STEPS, bottom = RIM_BOTTOM) {
  const right = [];
  steps.forEach(([y0, hw], i) => {
    const y1 = i + 1 < steps.length ? steps[i + 1][0] : bottom[0][0];
    right.push([C + hw, y0], [C + hw, y1]);
  });
  bottom.slice(1).forEach(([y, hw]) => right.push([C + hw, y]));
  const left = right.slice(0, -1).reverse().map(([x, y]) => [2 * C - x, y]);
  return [...right, ...left];
}

// Her head: a centre and a size, like the face box. It covers the cloud and the
// inner part of her headphones, trimming the outer edge of each cup (they span
// x 19.4 to 492.6). The state effects sit around it.
export const HEAD_BOX = { x: 256, y: 278, width: 448, height: 310 };

// The top of her head, where a hat sits: the middle of the rim's top step.
const crown = toCanvas([C, RIM_STEPS[0][0]]);
export const CROWN = { x: n(crown.x), y: n(crown.y) };

// Everything on the canvas above the underside of her head, the line pushed
// down past the felt fuzz of her rim. A raised arm is cut along it: the part
// over her head and headphones goes in front of them, and the part under her
// chin stays under her sleeve.
// PAST_FUZZ is in reference pixels, like the rim: 3.9 canvas units.
export const PAST_FUZZ = 3;
const underside = RIM_BOTTOM.map(([y, hw]) => toCanvas([C + (hw && hw + PAST_FUZZ), y + PAST_FUZZ]));
const chinLine = [...underside, ...underside.slice(0, -1).reverse().map(flip)];
export const ABOVE_CHIN = `M512 0 V${n(chinLine[0].y)} L${chinLine.map(({ x, y }) => pt([x, y])).join(' L')} L0 ${n(chinLine[0].y)} V0 Z`;

// ---------------------------------------------------------------- her boots
// Her left boot, in reference pixels: its outline, and the stepped sole along
// its bottom and the line along the sole's steps, both trimmed to the outline.
// The right boot is the left one's mirror image. Footwear an outfit brings
// (slippers, rain boots) is drawn over her boots in this same outline.
export const BOOT = {
  outline: 'M206 401 C204 376 216 358 242 357.5 C268 358 280 376 278 401 Q278 409.5 269.5 409.5 L214.5 409.5 Q206 409.5 206 401 Z',
  sole: 'M203 412 L203 388 L221.5 388 L221.5 391.5 L236.5 391.5 L236.5 395 L281 395 L281 412 Z',
  soleEdge: 'M203 388 L221.5 388 L221.5 391.5 L236.5 391.5 L236.5 395 L281 395',
};

// ---------------------------------------------------------------- the screen
// The screen sits on the face's pixel grid (canvas units).
export const CELL = 4.5;
const SX = 130;
const SY = 278;
const COLS = 56;
const ROWS = 28;
const CORNER = [8, 6, 4, 3, 2, 2, 1, 1];
const insetOf = (r) => Math.max(CORNER[r] ?? 0, CORNER[ROWS - 1 - r] ?? 0);

function clean(pts) {
  const out = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    out.push(p);
  }
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  // drop points in the middle of a straight run
  return out.filter((p, i) => {
    const a = out[(i + out.length - 1) % out.length];
    const b = out[(i + 1) % out.length];
    return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
  });
}

function screenOutline() {
  const P = (i, j) => [SX + i * CELL, SY + j * CELL];
  const pts = [P(insetOf(0), 0), P(16, 0), P(16, 2), P(40, 2), P(40, 0)];
  for (let r = 0; r < ROWS; r += 1) pts.push(P(COLS - insetOf(r), r), P(COLS - insetOf(r), r + 1));
  for (let r = ROWS - 1; r >= 0; r -= 1) pts.push(P(insetOf(r), r + 1), P(insetOf(r), r));
  return `M${clean(pts).map(pt).join(' L')} Z`;
}
export const SCREEN = screenOutline();

// The screen's box, a centre and a size: her face is drawn in it, cell by cell.
export const FACE_BOX = { x: SX + (COLS * CELL) / 2, y: SY + (ROWS * CELL) / 2, width: COLS * CELL, height: ROWS * CELL };
export const PIXEL_GRID = { cols: COLS, rows: ROWS };

// The middle of each eye, left then right, where overlay/pixel-face.js paints
// them (its layout(): the left eye is that many cells in and down).
const EYE_IN = COLS / 2 - COLS * 0.262;
const EYE_DOWN = ROWS / 2 + ROWS * 0.068;
export const EYES = [
  { x: n(SX + EYE_IN * CELL), y: n(SY + EYE_DOWN * CELL) },
  { x: n(SX + (COLS - EYE_IN) * CELL), y: n(SY + EYE_DOWN * CELL) },
];

// ---------------------------------------------------------------- the arms
// Her arm at rest, as the mock drew it: a stubby felt capsule centred at
// (198.5, 330) in reference pixels and turned -14°, so the mitten hangs at the
// outer end. The shoulder is the middle of the end tucked under her sleeve, the
// hand the middle of the mitten's round end; they are 10 reference pixels apart.
const IDLE_TURN = (-14 * Math.PI) / 180;
const alongIdleArm = (d) => toCanvas([198.5 + d * Math.cos(IDLE_TURN), 330 + d * Math.sin(IDLE_TURN)]);
export const IDLE_ARM = { shoulder: alongIdleArm(5), hand: alongIdleArm(-5) };
// Her hands at rest, left then right.
export const IDLE_HANDS = [IDLE_ARM.hand, flip(IDLE_ARM.hand)];

// Her left arm raised. The shoulder sits in the bottom of her left puff
// sleeve, where the puff, its ruffle and her skirt cover the arm's round end;
// that end stays below the cut along her chin, so it is never drawn over her
// head. A little of the cuff shows below the ruffle, as on her idle arm. The
// mitten rests in front of her lower head, between the screen's corner and her
// chin, clear of the screen and its bezel. The arm is as short as those rules
// allow.
export const RAISED_ARM = { shoulder: { x: 185, y: 471 }, hand: { x: 94, y: 395 } };
