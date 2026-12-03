// Her arms: chunky felt limbs, each a light-pink mitten with a hot-pink cuff
// that has a wavy edge and runs on under the puff sleeve. Poses place an arm by
// its shoulder and hand, in canvas units.
import { felt } from './felt.mjs';
import { blurFilter, n, pt, stops, uid } from './svg.mjs';
import { PAST_FUZZ, REF, SCALE, flip, sleeveEdge, toRef } from './geometry.mjs';
import { arms } from './palette.mjs';

// The arm's thickness: a capsule 22 reference pixels in radius.
const RADIUS = 22;
// How far the hot-pink cuff runs in from the shoulder's end, as on the idle arm.
const CUFF_LENGTH = 32;

// One arm from the shoulder (the middle of the round end under the sleeve) to
// the hand (the middle of the mitten's round end). Like the mock's idle arm, it
// is authored around its middle with the mitten towards -x, so the idle arm
// comes out exactly as the mock drew it. An arm reaching to her right is drawn
// turned over, so its sheen stays on top. The markup carries its own filter,
// clip and gradients; `id` names its outer group, for a <use> to mirror it.
// Two arms in one drawing need different ids, or different shoulders, hands or seeds.
export function arm({ shoulder, hand, seed = 8, id = uid('arm', `${pt(toRef(shoulder))} ${pt(toRef(hand))} ${seed}`) }) {
  const [hx, hy] = toRef(hand);
  const [sx, sy] = toRef(shoulder);
  const turn = Math.atan2(sy - hy, sx - hx);
  const h = -Math.hypot(sx - hx, sy - hy) / 2; // the mitten end of the straight part
  const over = Math.cos(turn) < 0 ? ' scale(1 -1)' : '';
  const ARM = `M${n(h)} -22 L${n(-h)} -22 A22 22 0 0 1 ${n(-h)} 22 L${n(h)} 22 A22 22 0 0 1 ${n(h)} -22 Z`;
  // The cuff's wavy edge crosses the arm CUFF_LENGTH in from the shoulder's
  // end: on the idle arm that is the mitten's middle, and a longer arm is all
  // mitten beyond its cuff.
  const e = -h + RADIUS - CUFF_LENGTH;
  const CUFF_EDGE = `M${n(e + 4)} -30 Q${n(e - 3)} -22.5 ${n(e + 3.5)} -15 Q${n(e - 3.5)} -7.5 ${n(e + 3.5)} 0 Q${n(e - 3.5)} 7.5 ${n(e + 3.5)} 15 Q${n(e - 3)} 22.5 ${n(e + 4)} 30`;
  const CUFF = `${CUFF_EDGE} L${n(-h + 35)} 30 L${n(-h + 35)} -30 Z`;
  const markup = `<defs>
${felt(`${id}Felt`, { fuzz: 1, blur: 6, lift: 4.5, shadow: arms.shade, shadowAlpha: 0.45, shine: 0.38, rim: 0.2, seed, grain: 0.9, lite: 0.05, dark: 0.06 })}
${blurFilter(`${id}Soft`, 2.2)}
<clipPath id="${id}Clip"><path d="${ARM}"/></clipPath>
<radialGradient id="${id}Mitten" cx=".3" cy=".32" r=".8">${stops('0 .55 1', arms.mitten)}</radialGradient>
<linearGradient id="${id}Cuff" gradientUnits="userSpaceOnUse" x1="0" y1="-22" x2="0" y2="22">${stops('0 .5 1', arms.cuff)}</linearGradient>
</defs>
<g id="${id}" transform="${REF}">
  <g filter="url(#${id}Felt)"><g transform="translate(${pt([(hx + sx) / 2, (hy + sy) / 2])}) rotate(${n((turn * 180) / Math.PI)})${over}">
    <path d="${ARM}" fill="url(#${id}Mitten)"/>
    <g clip-path="url(#${id}Clip)">
      <path d="${CUFF}" fill="url(#${id}Cuff)"/>
      <path d="${CUFF_EDGE}" fill="none" stroke="${arms.cuffLine}" stroke-width="1.5" opacity=".65"/>
    </g>
    <ellipse cx="${n(h - 10)}" cy="-10" rx="7" ry="4.5" fill="#fff" opacity=".35" filter="url(#${id}Soft)"/>
  </g></g>
</g>`;
  return { markup, mitten: { x: hand.x, y: hand.y, r: n(RADIUS * SCALE) } };
}

// Cuts an arm in two: the part that stays behind her outfit and head, and the
// part that goes in front of them.
// The cut goes outside the arm's felt filter, so the felt is worked out once
// over the whole arm and the two halves match where they meet. The back half
// reaches UNDERLAP canvas units (not reference pixels: the cut is drawn on the
// canvas) under the front one, a device pixel even in a small preview, so
// their antialiased edges leave no hairline along the cut.
// `frontClipPath` is one closed canvas-space outline around what goes in
// front; it must not cross itself, since the back is everything else.
// Cut each arm on its own: a <use> of the arm's id would draw it uncut.
const UNDERLAP = 3;
export function cut(markup, frontClipPath) {
  const id = uid('cut', `${frontClipPath} ${markup}`);
  const back = `<mask id="${id}Back" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="640"><rect width="512" height="640" fill="#fff"/><path d="${frontClipPath}" fill="#000" stroke="#fff" stroke-width="${2 * UNDERLAP}"/></mask>`;
  return {
    back: `<defs>${back}</defs><g mask="url(#${id}Back)">${markup}</g>`,
    front: `<defs><clipPath id="${id}Front"><path d="${frontClipPath}"/></clipPath></defs><g clip-path="url(#${id}Front)">${markup}</g>`,
  };
}

// ---------------------------------------------------------------- outlines for cut()
// In an arm's own directions a point is [along, across]: along the arm, from
// the hand towards the shoulder, and across it.
function directions({ shoulder, hand }) {
  const turn = Math.atan2(shoulder.y - hand.y, shoulder.x - hand.x);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return {
    from: ({ x, y }) => [(x - hand.x) * cos + (y - hand.y) * sin, (y - hand.y) * cos - (x - hand.x) * sin],
    to: ([along, across]) => [hand.x + along * cos - across * sin, hand.y + along * sin + across * cos],
  };
}

// How far an outline stands off the mitten and the arm's sides, so their felt
// fuzz comes too.
const STAND_OFF = PAST_FUZZ * SCALE;

// The outline round a mitten. Its top, towards the shoulder, is a half circle
// as wide as the arm, which meets the arm's sides smoothly, so the mitten looks
// as round there as at its end. The rest is a box that stands off the mitten.
export function around(placing, r) {
  const { to } = directions(placing);
  const off = r + STAND_OFF;
  const top = Array.from({ length: 33 }, (_, k) => (Math.PI * k) / 32).map((t) => [r * Math.sin(t), r * Math.cos(t)]);
  return `M${[[-off, off], [0, off], ...top, [0, -off], [-off, -off]].map((p) => pt(to(p))).join(' L')} Z`;
}

// The outline round the part of an arm that has come out of her puff sleeve: it
// runs along the sleeve's edge, so the arm looks tucked into the sleeve though
// it goes in front of her skirt. It keeps CLEAR of the edge, since the gold line
// round the sleeve's ruffle reaches 0.52 past it.
const CLEAR = 0.7;
export function pastSleeve(placing, r) {
  const { from, to } = directions(placing);
  const { shoulder, hand } = placing;
  const off = r + STAND_OFF;
  const step = off / 64;
  const sleeve = sleeveEdge().map((p) => from(shoulder.x < 256 ? p : flip(p)));
  // Beside the sleeve it runs up to just short of the shoulder.
  const beside = Math.hypot(shoulder.x - hand.x, shoulder.y - hand.y) - 1;
  const line = Array.from({ length: 129 }, (_, k) => off - k * step).map((across) => {
    const edge = sleeve.filter((p) => Math.abs(p[1] - across) <= step).map(([along]) => along - CLEAR);
    return [Math.min(beside, ...edge), across];
  });
  return `M${[[-off, off], ...line, [-off, -off]].map((p) => pt(to(p))).join(' L')} Z`;
}

// An arm whose mitten goes in front of her outfit, and of whatever it holds,
// while the rest stays under her outfit: drawn whole and cut round its mitten,
// or along another outline.
export function reach(placing, outline = around) {
  const { markup, mitten } = arm({ ...placing, seed: 8 });
  return { ...cut(markup, outline(placing, mitten.r)), mitten };
}
