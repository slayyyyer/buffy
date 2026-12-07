// The lavender lace midi: a skirt of lavender satin under a trellis of white
// lace with tiny flowers in it, down to a white scalloped lace hem pierced
// with eyelets; a lavender bodice in the same lace, with three pearl buttons
// down it and a deeper lavender waistband; and puff sleeves with scalloped
// lace cuffs.
import { clothFilters, down, gown, pearl, pearlShade, puffShade, puffSleeve, scallopHem, sheen, sides } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, svg } from '../lib/svg.mjs';

const WAIST = 318;
const HEM = 380;
const HALF = 88;
const hemEdge = (x0, x1, y) => scallopHem(x0, x1, y, 4.4, 14);
const midi = gown({ top: WAIST, waist: 42, hem: HEM, half: HALF, hemEdge });
// The lace along the hem: a band across the skirt from `BAND` above its hem
// down to its scallops, pierced with a row of eyelets.
const BAND = 8;
const eyelets = Array.from({ length: 14 }, (_, k) => [C - HALF + ((k + 0.5) * 2 * HALF) / 14, HEM - 2]);
const bodice = `M247 285 L317 285 L321 ${WAIST} L243 ${WAIST} Z`;
const band = `M242 ${WAIST - 3.5} Q${C} ${WAIST + 0.5} 322 ${WAIST - 3.5} L322.8 ${WAIST + 3} Q${C} ${WAIST + 7} 241.2 ${WAIST + 3} Z`;
const BUTTONS = [298.5, 305.5, 312.5].map((y) => [C, y]);

export default function draw() {
  return svg(
    [
      clothFilters('#4a3366', 0.26),
      down('lavender', WAIST, HEM + 4, '0 .5 1', ['#e4d1f3', '#d2b8ea', '#b898d6']),
      sides('lavenderSides', '#6b4d8f', 200, 0.42),
      down('bodiceLavender', 286, WAIST, '0 1', ['#dcc6ef', '#c4a6e2']),
      down('waistband', WAIST - 4, WAIST + 7, '0 1', ['#ab88cb', '#8a67ab']),
      down('whiteLace', 285, HEM + 4, '0 1', ['#fffdff', '#f3ecfa']),
      `<pattern id="trellis" width="10" height="10" patternUnits="userSpaceOnUse" x="${C - 5}" y="${WAIST}"><path d="M0 5 L5 0 L10 5 L5 10 Z" fill="none" stroke="#fff" stroke-width=".7" opacity=".6"/><circle cx="5" cy="5" r="1.3" fill="#fff" opacity=".75"/><circle cx="0" cy="0" r=".8" fill="#fff" opacity=".6"/><circle cx="10" cy="0" r=".8" fill="#fff" opacity=".6"/><circle cx="0" cy="10" r=".8" fill="#fff" opacity=".6"/><circle cx="10" cy="10" r=".8" fill="#fff" opacity=".6"/></pattern>`,
      `<clipPath id="midiClip"><path d="${midi}"/></clipPath>`,
      puffShade('puff', '0 .4 .8 1', ['#f6effc', '#e1ccf3', '#cbaee8', '#b394d6']),
      pearlShade('pearl'),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${midi}" fill="url(#lavender)"/>
  <path d="${midi}" fill="url(#trellis)"/>
  <path d="${midi}" fill="url(#lavenderSides)"/>
  ${sheen('M258 326 C250 342 242 358 236 374', { width: 3.6, opacity: 0.5, soft: true })}
  ${sheen('M304 326 C309 342 314 356 318 372', { width: 2.6, opacity: 0.3, soft: true })}
  <g clip-path="url(#midiClip)">
    <path d="M${C - HALF - 8} ${HEM - BAND} H${C + HALF + 8} V${HEM + 8} H${C - HALF - 8} Z" fill="url(#whiteLace)" stroke="#cdb6e3" stroke-width=".8"/>
    <g fill="#bfa2dc">${eyelets.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="1.3"/>`).join('')}</g>
  </g>
  <path d="M${C + HALF} ${HEM}${hemEdge(C - HALF, C + HALF, HEM)}" fill="none" stroke="#cdb6e3" stroke-width=".7" stroke-linejoin="round"/>
  <path d="${bodice}" fill="url(#bodiceLavender)"/>
  <path d="${bodice}" fill="url(#trellis)"/>
  <path d="${bodice}" fill="url(#lavenderSides)"/>
  ${sheen('M258 293 C255 300 255 307 258 313', { width: 2.6, opacity: 0.7, soft: true })}
  ${BUTTONS.map((p) => pearl(p, 2.7)).join('')}
  <path d="${band}" fill="url(#waistband)"/>
  ${sheen(`M248 ${WAIST - 1} Q${C} ${WAIST + 3} 316 ${WAIST - 1}`, { width: 1.5, opacity: 0.55 })}
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#a585c7', shine: 0.85, cuff: { bumps: 7, depth: 2.4, fill: 'url(#whiteLace)', edge: '#cdb6e3' } }).join('\n    ')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
</g>
`,
  );
}
