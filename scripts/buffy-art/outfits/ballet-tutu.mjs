// The ballet tutu: a pale pink satin leotard laced down its front with rose
// ribbon, a rose satin waistband with a little bow, and a tutu of tulle: a
// gathered layer from her waist to her hips over a plate standing straight
// out from them, and under the plate layers of frills, each a little shorter
// and a deeper pink than the one over it; puffed tulle cap sleeves; and satin
// ballet slippers with their ribbons crossed over them.
import { HIP, bell, clothFilters, down, footwear, gown, puffShade, puffSleeve, scallopHem, sheen, sides } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, pt, sparkle, svg } from '../lib/svg.mjs';

const WAIST = 322;
// The gathered layer from her waist to her hips, as wide as a gown is there,
// so it covers her arms' ends as a skirt does.
const PEPLUM = { top: WAIST - 2, waist: 44, hem: 349, half: 74 };
const peplumEdge = (x0, x1, y) => scallopHem(x0, x1, y, 2.6, 18);
const peplum = gown({ ...PEPLUM, hemEdge: peplumEdge });
// Where the plate is gathered on under the peplum, and its half-width there.
// It stands out only below HIP, where a gown may flare.
const TOP = 338;
const GATHER = 48;
// A frilled edge along a curve from x1 back to x0 at y, sagging `sag` at her
// centre line as the tutu's rim curves round her: `count` frills, each
// hanging `depth` below it.
function frills(x1, x0, y, sag, depth, count) {
  const at = (t) => [x1 + (x0 - x1) * t, y + 4 * sag * t * (1 - t)];
  let d = '';
  for (let k = 0; k < count; k += 1) {
    const mid = at((k + 0.5) / count);
    d += ` Q${n(mid[0])} ${n(mid[1] + 2 * depth)} ${pt(at((k + 1) / count))}`;
  }
  return d;
}
// A point t of the way along a cubic curve through four points.
const cubicAt = (a, b, c, d, t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);
// Whether a point lies `depth` or more under the top edge of a layer whose
// right side is `right` (as bell() takes it): the edge read in short straight
// steps along the curves bell() draws, from where the layer is gathered on
// out to its rim's end. Her left mirrors her right.
function under(right, depth) {
  const edge = [[[C + GATHER, TOP], ...right.slice(0, 3)], right.slice(2)].flatMap((curve) => Array.from({ length: 33 }, (_, k) => cubicAt(...curve, k / 32)));
  return ([x, y]) => {
    const u = C + Math.abs(x - C);
    const j = edge.findIndex(([ex]) => ex >= u);
    if (j < 0) return false;
    if (j === 0) return y >= TOP + depth;
    const [[x0, y0], [x1, y1]] = [edge[j - 1], edge[j]];
    return y >= y0 + ((u - x0) / (x1 - x0)) * (y1 - y0) + depth;
  };
}
// The plate and the layers of frills under it, from the lowest up: each
// stands out to `half` either side at y `rim`, its edge sagging SAG at her
// centre line. Their tops are all the plate's, hidden under the peplum. A
// layer is deepest in the shadow of the one over it, and piped white along
// its frills.
const SAG = 6;
const FRILL_EDGE = ' stroke="#fff7fa" stroke-width="1.5" stroke-linejoin="round"';
const LAYERS = [
  { rim: 366, half: 84, frill: [2.2, 16] },
  { rim: 361, half: 94, frill: [2.2, 18] },
  { rim: 356, half: 102, frill: [2.2, 20] },
  { rim: 351.5, half: 108, frill: [2.4, 24], plate: true },
].map(({ rim, half, frill, plate = false }, i) => {
  const right = [
    [C + GATHER + 12, TOP + 1.5],
    [C + HIP.half - 2, HIP.y - 3],
    [C + HIP.half, HIP.y],
    [C + HIP.half + 0.35 * (half - HIP.half), HIP.y + 0.55 * (rim - HIP.y)],
    [C + half - 0.12 * (half - HIP.half), rim - 0.12 * (rim - HIP.y)],
    [C + half, rim],
  ];
  const outline = bell(TOP, GATHER, right, frills(C + half, C - half, rim, SAG, ...frill));
  // The tulle gathered in towards her waist: threads from its rim in, .8
  // wide, each `reach` of the way to her waist. Where the layer thins to its
  // tips, a thread stops while its end is still a thread's width under the
  // top edge, so it never runs out off the cloth.
  const count = 9 + 2 * i;
  const reach = plate ? 0.45 : 0.3;
  const onCloth = under(right, 0.8);
  const gathers = Array.from({ length: count }, (_, k) => {
    const s = (2 * (k + 0.5)) / count - 1;
    const foot = [C + s * (half - 5), rim + SAG * (1 - s * s) - 0.5];
    const head = [C + s * (GATHER + 6), TOP + 3];
    const along = (t) => [foot[0] + (head[0] - foot[0]) * t, foot[1] + (head[1] - foot[1]) * t];
    let length = reach;
    if (!onCloth(along(reach))) {
      // Halve the way back and forth to where its end would leave the cloth.
      let [on, off] = [0, reach];
      for (let q = 0; q < 16; q += 1) {
        const mid = (on + off) / 2;
        if (onCloth(along(mid))) on = mid;
        else off = mid;
      }
      length = on;
    }
    return `M${pt(foot)} L${pt(along(length))}`;
  }).join(' ');
  return { id: `tulle${i}`, outline, gathers, plate };
});
// The peplum's gathers, fanning out from her waist to its frill.
const peplumGathers = Array.from({ length: 11 }, (_, k) => {
  const s = (2 * (k + 0.5)) / 11 - 1;
  return `M${pt([C + s * (PEPLUM.waist - 4), PEPLUM.top + 6])} L${pt([C + s * (PEPLUM.half - 5), PEPLUM.hem - 1])}`;
}).join(' ');
const leotard = `M247 285 L317 285 L323 ${WAIST + 4} L241 ${WAIST + 4} Z`;
const band = `M240 ${WAIST - 3.5} Q${C} ${WAIST + 0.5} 324 ${WAIST - 3.5} L325 ${WAIST + 3} Q${C} ${WAIST + 7} 239 ${WAIST + 3} Z`;
// The lacing down the leotard's front: eyelets either side of her centre
// line, and the ribbon crossing between them.
const EYELETS = [294, 301, 308, 315].map((y) => [C - 6.5, y]);
const lacing = EYELETS.slice(1)
  .map(([x, y], k) => `M${pt(EYELETS[k])} L${2 * C - x} ${y} M${2 * C - x} ${EYELETS[k][1]} L${x} ${y}`)
  .join(' ');
// The little bow at the waistband's middle: a loop and a tail, mirrored.
const BOW = [C, WAIST + 1.5];
const loop = `M${C} ${BOW[1]} C${C - 4} ${BOW[1] - 7} ${C - 14} ${BOW[1] - 6} ${C - 13} ${BOW[1]} C${C - 12.5} ${BOW[1] + 6} ${C - 4} ${BOW[1] + 5} ${C} ${BOW[1]} Z`;
const tail = `M${C - 1} ${BOW[1] + 1} L${C - 6} ${BOW[1] + 11} L${C - 3} ${BOW[1] + 10} L${C - 1.5} ${BOW[1] + 12.5} L${C + 0.5} ${BOW[1] + 1.5} Z`;
// The slippers' ribbons, crossed over her left foot.
const ribbons = 'M223 378 Q244 385 262 398 M261 378 Q240 385 222 398';
const slippers = footwear('slipper', {
  upper: ['#fde8ef', '#f9cede', '#efb0c8'],
  shade: '#c66a93',
  sole: '#f3bcd1',
  soleTop: 403,
  trim: `<path d="${ribbons}" fill="none" stroke="#e06f9f" stroke-width="3.4" stroke-linecap="round"/><path d="${ribbons}" fill="none" stroke="#f6b2cd" stroke-width="1" stroke-linecap="round" opacity=".8"/>`,
});

export default function draw() {
  return svg(
    [
      clothFilters('#8a2c58', 0.26),
      slippers.defs,
      down('tulle0', 360, 372, '0 1', ['#d65f8f', '#e57aa6']),
      down('tulle1', 355, 367, '0 1', ['#e98ab3', '#f3a2c3']),
      down('tulle2', 350, 362, '0 1', ['#f4a9c7', '#fabfd6']),
      down('tulle3', 344, 358, '0 1', ['#fcd8e5', '#f9c6da']),
      down('peplum', WAIST, 348, '0 1', ['#ffeef5', '#fbd4e4']),
      sides('tulleSides', '#c9578a', 190, 0.4),
      down('leotard', 286, WAIST + 4, '0 1', ['#fcd9e6', '#f4b3cc']),
      sides('leotardSides', '#d9739f', 234, 0.5),
      down('satin', WAIST - 4, WAIST + 12, '0 1', ['#ec86b0', '#cf5a8c']),
      puffShade('puff', '0 .4 .8 1', ['#ffffff', '#fde9f1', '#f7cadb', '#eeaac6']),
    ].join('\n'),
    `
<g transform="${REF}">
  ${slippers.markup}
  <g filter="url(#cloth)">
    <path d="${leotard}" fill="url(#leotard)"/>
    <path d="${leotard}" fill="url(#leotardSides)"/>
    ${sheen('M259 291 C256 299 256 308 259 316', { width: 3, opacity: 0.8, soft: true })}
    <path d="${lacing}" fill="none" stroke="#e06f9f" stroke-width="1.7" stroke-linecap="round"/>
    <g id="eyelets">${EYELETS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#fff" stroke="#d1608e" stroke-width=".6"/>`).join('')}</g>
    <use href="#eyelets" xlink:href="#eyelets" transform="${MIRROR}"/>
    ${LAYERS.map(({ id, outline, gathers, plate }) => [
      ...(plate ? [`<path d="${outline}" fill="#a93f72" opacity=".35" transform="translate(.3 1.6)" filter="url(#sheenSoft)"/>`] : []),
      `<path d="${outline}" fill="url(#${id})"${plate ? '' : FRILL_EDGE}/>`,
      ...(plate ? [`<path d="${outline}" fill="url(#tulleSides)"${FRILL_EDGE}/>`] : []),
      `<path d="${gathers}" fill="none" stroke="#fff" stroke-width=".8" stroke-linecap="round" opacity=".5"/>`,
    ].join('\n    ')).join('\n    ')}
    <path d="${peplum}" fill="#a93f72" opacity=".3" transform="translate(.3 1.8)" filter="url(#sheenSoft)"/>
    <path d="${peplum}" fill="url(#peplum)"/>
    <path d="${peplum}" fill="url(#tulleSides)"/>
    <path d="${peplumGathers}" fill="none" stroke="#fff" stroke-width=".8" stroke-linecap="round" opacity=".6"/>
    <path d="M${C + PEPLUM.half} ${PEPLUM.hem}${peplumEdge(C - PEPLUM.half, C + PEPLUM.half, PEPLUM.hem)}" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>
    ${sheen('M254 330 C248 335 242 340 234 344', { width: 2.6, opacity: 0.7, soft: true })}
    ${sparkle(222, 354, 2.6, '#fff', 0.95)}
    ${sparkle(318, 337, 2.2, '#fff', 0.9)}
    ${sparkle(358, 356, 2.4, '#fff', 0.85)}
    <path d="${band}" fill="url(#satin)"/>
    ${sheen(`M247 ${WAIST - 1} Q${C} ${WAIST + 3} 317 ${WAIST - 1}`, { width: 1.5, opacity: 0.6 })}
    <g id="bowHalf">
      <path d="${tail}" fill="url(#satin)" stroke="#c4508a" stroke-width=".6" stroke-linejoin="round"/>
      <path d="${loop}" fill="url(#satin)" stroke="#c4508a" stroke-width=".7" stroke-linejoin="round"/>
    </g>
    <use href="#bowHalf" xlink:href="#bowHalf" transform="${MIRROR}"/>
    <circle cx="${BOW[0]}" cy="${BOW[1]}" r="2.2" fill="#f7a8c8" stroke="#c4508a" stroke-width=".6"/>
    <g id="sleeve">
      ${puffSleeve({ fill: 'url(#puff)', fold: '#e48fb4', shine: 0.9, cuff: { bumps: 7, depth: 2, fill: '#fff8fb', edge: '#efbcd0' } }).join('\n      ')}
    </g>
    <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  </g>
</g>
`,
  );
}
