// The pearl party dress: cream satin, its skirt belling out to a scalloped
// hem with a pearl tucked between every two scallops, over a froth of ivory
// tulle; a cream bodice with a scooped neckline edged in pearls; a champagne
// satin waistband clasped with a rosette of pearls; and cream puff sleeves
// with scalloped cuffs.
import { clothFilters, down, gown, onArc, onCurve, pearl, pearlShade, puffShade, puffSleeve, scallopHem, sheen, sides, waistband } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { pt, svg } from '../lib/svg.mjs';

const WAIST = 318;
const HEM = 378;
const HALF = 93;
const SCALLOPS = 12;
const hemEdge = (x0, x1, y) => scallopHem(x0, x1, y, 3.4, SCALLOPS);
const skirt = gown({ top: WAIST, waist: 42, hem: HEM, half: HALF, hemEdge });
// The tulle under it, showing below its hem: from inside the skirt, just
// above where it starts to flare.
const TULLE = { hem: HEM + 7, half: HALF + 4 };
const tulleEdge = (x0, x1, y) => scallopHem(x0, x1, y, 2.4, 22);
const tulle = gown({ top: 345, waist: 70, hem: TULLE.hem, half: TULLE.half, hemEdge: tulleEdge });
// A pearl between every two scallops.
const hemPearls = Array.from({ length: SCALLOPS - 1 }, (_, k) => [C - HALF + ((k + 1) * 2 * HALF) / SCALLOPS, HEM + 1.6]);
// The bodice, scooped under her chin, its neckline edged with pearls.
const NECK = [[247, 287], [C, 311], [317, 287]];
const bodice = `M${pt(NECK[0])} Q${pt(NECK[1])} ${pt(NECK[2])} L321 ${WAIST} L243 ${WAIST} Z`;
const neckPearls = Array.from({ length: 11 }, (_, k) => onCurve(...NECK)(0.1 + (0.8 * k) / 10));
const band = waistband(WAIST, { half: 41, above: 3, below: 3.5, flare: 0.6 });
// The rosette of pearls clasping the waistband at her front: a big pearl
// ringed with small ones.
const ROSETTE = [C, WAIST + 2];
const rosette = Array.from({ length: 8 }, (_, k) => onArc(ROSETTE, 4.6, -90, 270)(k / 8));

export default function draw() {
  return svg(
    [
      clothFilters('#7a5a3a', 0.3),
      down('cream', WAIST, HEM + 4, '0 .5 1', ['#fffaf2', '#f6e8d4', '#e5ceae']),
      sides('creamSides', '#a27d55', 198, 0.42),
      down('tulle', 350, TULLE.hem + 3, '0 1', ['#fffefb', '#f3e7d7']),
      down('bodiceCream', 286, WAIST, '0 1', ['#fcf3e6', '#efdcc1']),
      down('champagne', WAIST - 3, WAIST + 8, '0 .5 1', ['#f3e1c2', '#dcbf93', '#c4a175']),
      puffShade('puff', '0 .4 .8 1', ['#ffffff', '#fbf3e7', '#eedcc3', '#d8bd99']),
      pearlShade('pearl'),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${tulle}" fill="url(#tulle)" stroke="#dcc4a3" stroke-width=".8" stroke-linejoin="round"/>
  <path d="${skirt}" fill="url(#cream)"/>
  <path d="${skirt}" fill="url(#creamSides)"/>
  ${sheen(`M262 330 C254 346 247 362 241 ${HEM - 5}`, { width: 4, opacity: 0.8, soft: true })}
  ${sheen(`M302 330 C308 346 313 360 318 ${HEM - 5}`, { width: 3, opacity: 0.55, soft: true })}
  ${sheen(`M243 334 C235 350 227 364 219 ${HEM - 3} M321 334 C329 350 337 364 345 ${HEM - 3}`, { width: 2.4, opacity: 0.35, color: '#b48d62' })}
  <path d="M${C + HALF} ${HEM}${hemEdge(C - HALF, C + HALF, HEM)}" fill="none" stroke="#d2b68f" stroke-width=".8" stroke-linejoin="round"/>
  ${hemPearls.map((p) => pearl(p, 2.2)).join('')}
  <path d="${bodice}" fill="url(#bodiceCream)"/>
  <path d="${bodice}" fill="url(#creamSides)"/>
  ${sheen('M258 300 C256 305 256 310 258 314', { width: 2.6, opacity: 0.8, soft: true })}
  ${neckPearls.map((p) => pearl(p, 1.7)).join('')}
  <path d="${band}" fill="url(#champagne)"/>
  ${sheen(`M247 ${WAIST - 0.5} Q${C} ${WAIST + 3.5} 317 ${WAIST - 0.5}`, { width: 1.5, opacity: 0.75 })}
  ${rosette.map((p) => pearl(p, 1.7)).join('')}
  ${pearl(ROSETTE, 3)}
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#c9a983', shine: 0.9, cuff: { bumps: 7, depth: 2.2, fill: '#fffdf8', edge: '#d9c09c' } }).join('\n    ')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
</g>
`,
  );
}
