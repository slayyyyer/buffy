// The starlight gown: deep plum satin, its full skirt belling out over her
// boots to a hem piped in gold, under a sheer plum veil that falls to a
// scalloped edge, and the night sky of it scattered with tiny gold stars that
// glow; a plum bodice, a gold sash clasped with a gold star, and plum satin
// puff sleeves with gold-edged ruffles. Night garden wears it.
import { clothFilters, down, gown, puffShade, puffSleeve, scallopHem, sheen, sides, waistband } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { sparkle, starPath, svg } from '../lib/svg.mjs';

const WAIST = 318;
const HEM = 388;
const HALF = 98;
const hemEdge = (x0, x1, y) => scallopHem(x0, x1, y, 2, 14);
const skirt = gown({ top: WAIST, waist: 42, hem: HEM, half: HALF, hemEdge });
const hemLine = `M${C + HALF} ${HEM}${hemEdge(C - HALF, C + HALF, HEM)}`;
// The veil: sheer, falling over the satin to a scalloped edge above its hem.
const VEIL = { hem: 373, half: 84 };
const veilEdge = (x0, x1, y) => scallopHem(x0, x1, y, 4.5, 8);
const veil = gown({ top: WAIST, waist: 42, hem: VEIL.hem, half: VEIL.half, hemEdge: veilEdge });
const bodice = `M247 285 L317 285 L322 ${WAIST} L242 ${WAIST} Z`;
const sash = waistband(WAIST, { half: 41, above: 4, below: 3.5, flare: 0.6 });
// The gold star clasping the sash at her front.
const clasp = starPath(C, WAIST + 0.5, 7.4, { inset: 0.48, round: 1.3 });
// The tiny gold stars, [x, y, r]: a few under the veil, softened by it, and
// the rest over it.
const UNDER = [[247, 360, 2.4], [300, 357, 2.2], [229, 378, 2.6], [271, 383, 2.2], [314, 384, 2.6], [345, 379, 2.2]];
const OVER = [[263, 329, 3], [301, 333, 2.4], [244, 343, 2.4], [320, 346, 3.2], [282, 349, 2.6], [228, 359, 3.4], [265, 364, 2.6], [337, 363, 2.8], [298, 370, 3.6], [216, 374, 2.2], [352, 374, 2.6], [270, 303, 2], [297, 309, 1.6]];
const stars = (list) => list.map(([x, y, r]) => starPath(x, y, r, { inset: 0.46, round: r * 0.18 })).join(' ');

export default function draw() {
  return svg(
    [
      clothFilters('#2a1030', 0.3),
      down('plum', WAIST, HEM + 2, '0 .45 1', ['#74416f', '#502752', '#361b3b']),
      sides('plumSides', '#1d0b22', 198, 0.32),
      down('veil', WAIST, VEIL.hem + 4, '0 1', ['#f3dcf4', '#d7aedf']),
      down('bodicePlum', 286, WAIST, '0 1', ['#6c3d6c', '#4a254f']),
      down('gold', WAIST - 5, WAIST + 8, '0 .5 1', ['#fff0b5', '#f3c95c', '#c98f22']),
      puffShade('puff', '0 .4 .8 1', ['#c99bc8', '#844f88', '#55295b', '#3a1c40']),
      // The stars over the veil, drawn three times: a glow, a shadow, the gold.
      `<path id="stars" d="${stars(OVER)}"/>`,
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${skirt}" fill="url(#plum)"/>
  <path d="${skirt}" fill="url(#plumSides)"/>
  ${sheen(`M264 329 C257 349 249 369 243 ${HEM - 7}`, { width: 4, opacity: 0.45, soft: true, color: '#f3dcf5' })}
  ${sheen(`M302 329 C308 349 315 369 321 ${HEM - 7}`, { width: 3, opacity: 0.3, soft: true, color: '#f3dcf5' })}
  <path d="${stars(UNDER)}" fill="#f6cf7d" opacity=".8"/>
  <path d="${veil}" fill="url(#veil)" opacity=".18"/>
  <path d="M${C + VEIL.half} ${VEIL.hem}${veilEdge(C - VEIL.half, C + VEIL.half, VEIL.hem)}" fill="none" stroke="#efdcf3" stroke-width=".9" stroke-linejoin="round" opacity=".7"/>
  <path d="${hemLine}" fill="none" stroke="#a5711a" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="${hemLine}" fill="none" stroke="#f3c95c" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="${bodice}" fill="url(#bodicePlum)"/>
  <path d="${bodice}" fill="url(#plumSides)"/>
  ${sheen('M257 294 C254 301 254 308 257 314', { width: 3, opacity: 0.55, soft: true, color: '#f3dcf5' })}
  <use href="#stars" xlink:href="#stars" fill="#ffe7a6" opacity=".55" filter="url(#sheenSoft)"/>
  <use href="#stars" xlink:href="#stars" fill="#9a6418" opacity=".55" transform="translate(.3 .7)"/>
  <use href="#stars" xlink:href="#stars" fill="#f8d27a"/>
  <path d="${sash}" fill="url(#gold)" stroke="#a5711a" stroke-width=".6"/>
  ${sheen(`M248 ${WAIST - 1.5} Q${C} ${WAIST + 2} 316 ${WAIST - 1.5}`, { width: 1.4, opacity: 0.7 })}
  <path d="${clasp}" fill="#a5711a" transform="translate(.3 .8)" opacity=".6"/>
  <path d="${clasp}" fill="url(#gold)" stroke="#b07c22" stroke-width=".5"/>
  ${sparkle(C - 1.6, WAIST - 1.8, 1.8, '#fff', 0.95)}
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#2f1435', shine: 0.6, cuff: { bumps: 7, depth: 2, fill: '#6b3a70', edge: '#f3c95c' } }).join('\n    ')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  ${sparkle(236, 352, 2.6, '#fff4cf', 0.9)}
  ${sparkle(330, 336, 2.2, '#fff4cf', 0.85)}
</g>
`,
  );
}
