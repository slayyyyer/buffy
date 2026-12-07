// The pink princess gown: rose-pink satin, its full skirt belling out over her
// boots to an ivory ruffle, with swags of pearls across it and a row of pearls
// round its hem; a deeper rose bodice, pointed at the waist and edged with
// pearls, with a big satin bow at its point; and pale puff sleeves with
// pearl-trimmed ruffles.
import { SHOULDER, clothFilters, down, gown, onArc, onCurve, pearl, pearlShade, puffShade, puffSleeve, scallopHem, sheen, sides } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { pt, sparkle, svg } from '../lib/svg.mjs';

const WAIST = 318;
const HEM = 389;
const HALF = 101;
const skirt = gown({ top: WAIST, waist: 42, hem: HEM, half: HALF, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 3, 16) });
// The ivory ruffle under the hem, from below where her arms hang.
const ruffle = gown({ top: 340, waist: 70, hem: HEM + 6, half: HALF + 3, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 3.4, 22) });
// The bodice comes to a point below her waist.
const POINT = [C, WAIST + 7];
const bodice = `M247 285 L317 285 L323 ${WAIST} L${pt(POINT)} L241 ${WAIST} Z`;
const mirror = ([x, y]) => [2 * C - x, y];

// The swags of pearls across the skirt, each a string hanging between two
// anchors as a curve through `sag` below the lower of them.
const ANCHORS = [[215, 352], [248, 356], [C, 357], [316, 356], [349, 352]];
const SWAGS = ANCHORS.slice(1).map((b, i) => {
  const a = ANCHORS[i];
  return [a, [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 18], b];
});
const swagPearls = SWAGS.flatMap((swag) => Array.from({ length: 6 }, (_, k) => onCurve(...swag)((k + 1) / 7)));
// Pearls round the hem, just above its scallops, and along the bodice's
// pointed edge.
const hemPearls = Array.from({ length: 23 }, (_, k) => {
  const t = (k + 0.5) / 23;
  return [C - HALF + 2 + 2 * (HALF - 2) * t, HEM - 4 + 3 * Math.sin(Math.PI * t)];
});
const edgePearls = [0.12, 0.3, 0.48, 0.66, 0.84].flatMap((t) => {
  const p = [241 + (POINT[0] - 241) * t, WAIST + (POINT[1] - WAIST) * t];
  return [p, mirror(p)];
});
// Pearls round each sleeve's ruffle.
const cuffPearls = Array.from({ length: 7 }, (_, k) => onArc(SHOULDER.centre, 19.2, 70, 198)((k + 0.5) / 7));

// The bow at the bodice's point: a loop and a tail, mirrored.
const bowLoop = `M${C} ${WAIST + 6} C${C - 7} ${WAIST - 6} ${C - 27} ${WAIST - 6} ${C - 26} ${WAIST + 5} C${C - 25} ${WAIST + 15} ${C - 7} ${WAIST + 14} ${C} ${WAIST + 6} Z`;
const bowTail = `M${C - 1} ${WAIST + 8} L${C - 11} ${WAIST + 28} L${C - 5.5} ${WAIST + 26} L${C - 2.5} ${WAIST + 30} L${C + 1} ${WAIST + 9} Z`;

export default function draw() {
  return svg(
    [
      clothFilters('#7a2a52', 0.26),
      down('rose', 300, HEM + 2, '0 .35 1', ['#fcd6e8', '#f4a6cd', '#e283b6']),
      sides('roseSides', '#b2457f', 200, 0.5),
      down('bodiceRose', 286, POINT[1], '0 1', ['#ea8fc0', '#c95c99']),
      down('ivory', 340, HEM + 10, '0 1', ['#fffdf8', '#f4e7da']),
      down('bow', WAIST - 6, WAIST + 30, '0 .5 1', ['#fbcde2', '#f09cc6', '#d877ab']),
      puffShade('puff', '0 .4 .8 1', ['#ffffff', '#fdeef5', '#f6cde0', '#e8a9c8']),
      pearlShade('pearl'),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${ruffle}" fill="url(#ivory)" stroke="#ead8c8" stroke-width=".8"/>
  <path d="${skirt}" fill="url(#rose)"/>
  <path d="${skirt}" fill="url(#roseSides)"/>
  ${sheen(`M262 330 C254 350 246 370 240 ${HEM - 5}`, { width: 4, opacity: 0.6, soft: true })}
  ${sheen(`M300 330 C306 350 312 370 318 ${HEM - 5}`, { width: 3, opacity: 0.4, soft: true })}
  ${sheen(`M244 334 C236 355 226 374 218 ${HEM - 4} M320 334 C328 355 338 374 346 ${HEM - 4}`, { width: 2.4, opacity: 0.4, color: '#9c3b72' })}
  <path d="${SWAGS.map(([a, c, b]) => `M${pt(a)} Q${pt(c)} ${pt(b)}`).join(' ')}" fill="none" stroke="#efc9b0" stroke-width=".7" opacity=".9"/>
  ${swagPearls.map((p) => pearl(p, 1.5)).join('')}
  ${ANCHORS.map((p) => pearl(p, 2.6)).join('')}
  ${hemPearls.map((p) => pearl(p, 1.6)).join('')}
  <path d="${bodice}" fill="url(#bodiceRose)"/>
  <path d="${bodice}" fill="url(#roseSides)"/>
  ${sheen('M258 292 C255 299 255 306 258 313', { width: 3, opacity: 0.7, soft: true })}
  ${edgePearls.map((p) => pearl(p, 1.7)).join('')}
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#d98ab0', shine: 0.9, r: 21, cuff: { bumps: 6, depth: 2.2, fill: '#fffaf4', edge: '#ead2c2' } }).join('\n    ')}
    ${cuffPearls.map((p) => pearl(p, 1.3)).join('')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  <g id="bowHalf">
    <path d="${bowTail}" fill="url(#bow)" stroke="#bd5a91" stroke-width=".8" stroke-linejoin="round"/>
    <path d="${bowLoop}" fill="url(#bow)" stroke="#bd5a91" stroke-width=".9" stroke-linejoin="round"/>
    ${sheen(`M${C - 21} ${WAIST} Q${C - 15} ${WAIST - 3} ${C - 9} ${WAIST}`, { width: 1.8, opacity: 0.85 })}
  </g>
  <use href="#bowHalf" xlink:href="#bowHalf" transform="${MIRROR}"/>
  ${pearl([C, WAIST + 6], 3.2)}
  ${sparkle(250, 372, 3, '#fff', 0.9)}
  ${sparkle(322, 381, 2.4, '#fff', 0.8)}
</g>
`,
  );
}
