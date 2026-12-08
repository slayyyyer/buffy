// The cranberry bow dress: a cranberry satin A-line, pleated from her waist
// and banded in ivory round its hem; a cranberry bodice with a white Peter
// Pan collar and two ivory buttons; a big ivory satin bow at her front, its
// tails falling over the skirt; and cranberry puff sleeves with ivory cuffs.
// A deeper cranberry waistband is drawn under the bow, but its loops and her
// sleeves leave little of it to see.
import { clothFilters, collar, down, gown, puffShade, puffSleeve, sheen, sides, stitches, straightBodice, waistband } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, svg } from '../lib/svg.mjs';

const WAIST = 318;
const HEM = 377;
const HALF = 92;
const skirt = gown({ top: WAIST, waist: 42, hem: HEM, half: HALF });
// The ivory band round the hem, `BAND` deep, with a running stitch along it.
const BAND = 7;
// The pleats, fanning from her waist to the hem: a shadow in each valley and
// a light on the ridge beside it. `s` runs from her left (-1) to her right.
const PLEATS = [-0.72, -0.43, -0.14, 0.14, 0.43, 0.72];
const pleat = (s, dx = 0) => `M${n(C + s * 36 + dx)} ${WAIST + 5} L${n(C + s * (HALF - 9) + dx * 1.5)} ${HEM - BAND}`;
const bodice = straightBodice(WAIST, 40);
const band = waistband(WAIST, { half: 41, above: 4, below: 4, flare: 1 });
const BUTTONS = [[C, 299.5], [C, 306]];
// The sleeves' cuffs are plain ivory bands, reaching as far past the puff as
// a ruffled cuff's scallops do, so they cover her arms' ends as well.
const CUFF = { fill: '#fff8ef', edge: '#dcc4ad', inner: 18.5, outer: 23.4 };
// The big bow at her waist, its knot at KNOT: a loop out to her left with a
// fold into it, and a tail falling from the knot to a notched end; mirrored.
const KNOT = [C, WAIST + 1];
const [kx, ky] = KNOT;
const loop = `M${kx - 3} ${ky - 2} C${kx - 10} ${ky - 15} ${kx - 27} ${ky - 18} ${kx - 31} ${ky - 7} C${kx - 33} ${ky + 1} ${kx - 25} ${ky + 9} ${kx - 14} ${ky + 7} C${kx - 9} ${ky + 6} ${kx - 5} ${ky + 3} ${kx - 3} ${ky + 2} Z`;
const fold = `M${kx - 5} ${ky - 1} C${kx - 12} ${ky - 8} ${kx - 22} ${ky - 10} ${kx - 27} ${ky - 5}`;
const tail = `M${kx - 4} ${ky + 3} C${kx - 9} ${ky + 12} ${kx - 14} ${ky + 22} ${kx - 20} ${ky + 32} L${kx - 14} ${ky + 29.5} L${kx - 11} ${ky + 35} C${kx - 7.5} ${ky + 23} ${kx - 4} ${ky + 12} ${kx + 1} ${ky + 4} Z`;

export default function draw() {
  return svg(
    [
      clothFilters('#5a1026', 0.3),
      down('cranberry', WAIST, HEM + 2, '0 .5 1', ['#d2667d', '#b3425b', '#8c2943']),
      sides('cranberrySides', '#5c0f27', 200, 0.45),
      down('bodiceCranberry', 286, WAIST, '0 1', ['#c9566f', '#a3344f']),
      down('wine', WAIST - 4, WAIST + 9, '0 1', ['#9b2d49', '#6c1932']),
      down('ivory', ky - 18, ky + 36, '0 .5 1', ['#ffffff', '#fbf1e7', '#e9d6c3']),
      `<clipPath id="skirtClip"><path d="${skirt}"/></clipPath>`,
      puffShade('puff', '0 .4 .8 1', ['#f3a9b8', '#d2627a', '#ac3a55', '#86233e']),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${skirt}" fill="url(#cranberry)"/>
  <path d="${skirt}" fill="url(#cranberrySides)"/>
  ${sheen(PLEATS.map((s) => pleat(s)).join(' '), { width: 2.2, opacity: 0.55, color: '#5c0f27' })}
  ${sheen(PLEATS.map((s) => pleat(s, 3.5)).join(' '), { width: 2.4, opacity: 0.42, color: '#f6b3c1' })}
  ${sheen(`M265 329 C259 343 252 357 247 ${HEM - BAND - 2}`, { width: 3.4, opacity: 0.4, soft: true })}
  <g clip-path="url(#skirtClip)">
    <path d="M${C - HALF - 6} ${HEM - BAND} H${C + HALF + 6} V${HEM + 6} H${C - HALF - 6} Z" fill="url(#ivory)" stroke="#d9bfa6" stroke-width=".8"/>
    ${stitches(`M${C - HALF - 6} ${HEM - BAND / 2} H${C + HALF + 6}`, '#b3425b', { width: 1 })}
  </g>
  <path d="${bodice}" fill="url(#bodiceCranberry)"/>
  <path d="${bodice}" fill="url(#cranberrySides)"/>
  ${sheen('M257 300 C255 305 255 310 257 314', { width: 2.6, opacity: 0.6, soft: true })}
  <g id="collar">
    ${collar('#fffaf3', '#dcc4ad')}
  </g>
  <use href="#collar" xlink:href="#collar" transform="${MIRROR}"/>
  ${BUTTONS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#fff8ef" stroke="#d3b79c" stroke-width=".6"/>`).join('')}
  <path d="${band}" fill="url(#wine)"/>
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#7a1d37', shine: 0.75, cuff: CUFF }).join('\n    ')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  <g id="bowHalf">
    <path d="${tail}" fill="url(#ivory)" stroke="#d6b99f" stroke-width=".8" stroke-linejoin="round"/>
    <path d="${loop}" fill="url(#ivory)" stroke="#d6b99f" stroke-width=".9" stroke-linejoin="round"/>
    <path d="${fold}" fill="none" stroke="#c9a58b" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>
    ${sheen(`M${kx - 25} ${ky - 11} Q${kx - 18} ${ky - 15} ${kx - 10} ${ky - 11}`, { width: 1.8, opacity: 0.9 })}
  </g>
  <use href="#bowHalf" xlink:href="#bowHalf" transform="${MIRROR}"/>
  <rect x="${kx - 4.5}" y="${ky - 5.5}" width="9" height="11" rx="3.6" fill="url(#ivory)" stroke="#d6b99f" stroke-width=".8"/>
</g>
`,
  );
}
