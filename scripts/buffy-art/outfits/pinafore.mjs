// The berry pinafore: a strawberry-pink pinafore, its bib buttoned with gold
// hearts and its skirt dotted with seeds, a strawberry pocket and a lace hem,
// over a cream blouse with puff sleeves and a Peter Pan collar.
import { clothFilters, collar, down, puffShade, puffSleeve, scallopHem, sheen, sides, skirt, stitches } from '../lib/cloth.mjs';
import { MIRROR, REF } from '../lib/geometry.mjs';
import { heartPath, n, svg } from '../lib/svg.mjs';

const WAIST = 316;
const pinafore = skirt({ top: WAIST, waist: 43, hem: 356, flare: 31 });
const lace = skirt({ top: 340, waist: 58, hem: 362.5, flare: 17, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 4, 13) });
const eyelets = Array.from({ length: 12 }, (_, k) => 215.5 + k * 12);
// Strawberry seeds: little cream drops in staggered rows down the skirt.
const SEEDS = [
  [254, 326], [272, 324], [292, 324], [310, 326],
  [244, 336], [263, 335], [282, 334], [301, 335], [320, 336],
  [235, 346], [254, 345], [273, 344], [291, 344], [310, 345],
];
const seed = ([x, y]) => `<path d="M${x} ${y - 1.6} Q${x + 1.3} ${y} ${x} ${y + 1.6} Q${x - 1.3} ${y} ${x} ${y - 1.6} Z"/>`;
const blouse = 'M247 285 L317 285 L322 316 L242 316 Z';
// The bib starts just under the blouse's collar, which lies over its top edge.
const BIB_TOP = 300;
const bib = `M257 ${BIB_TOP} L307 ${BIB_TOP} L311 318 L253 318 Z`;
// The strawberry pocket, on the skirt at her left (the viewer's right).
const berry = 'M317 333 C323 332 327 336 325.5 342 C324 348 319 352 317 353 C315 352 310 348 308.5 342 C307 336 311 332 317 333 Z';
const calyx = 'M317 333.5 L313 330.5 L315.5 334 L311.5 334.5 L316 335.5 L317 338 L318 335.5 L322.5 334.5 L318.5 334 L321 330.5 Z';

export default function draw() {
  return svg(
    [
      clothFilters('#6b2540', 0.26),
      down('berry', 290, 358, '0 .5 1', ['#f7bccb', '#ea8fa6', '#cf6683']),
      sides('berrySides', '#a8405f', 210, 0.42),
      down('blouse', 284, 322, '0 .6 1', ['#fffcf5', '#f9edda', '#ead5b4']),
      puffShade('puff', '0 .4 .8 1', ['#ffffff', '#fbf1e1', '#ecd7b6', '#dcc099']),
      down('lace', 345, 366, '0 1', ['#fffefb', '#f3e8d8']),
      down('heartGold', BIB_TOP + 1, BIB_TOP + 8, '0 1', ['#ffe08a', '#d9a32e']),
      down('strawberry', 332, 353, '0 1', ['#f2617e', '#c22e50']),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${lace}" fill="url(#lace)"/>
  ${eyelets.map((x) => `<circle cx="${n(x)}" cy="361.5" r="1.2" fill="#dcc4a3" opacity=".9"/>`).join('')}
  <path d="${pinafore}" fill="url(#berry)"/>
  <path d="${pinafore}" fill="url(#berrySides)"/>
  ${sheen('M246 322 C239 333 233 343 229 352', { width: 3.2, opacity: 0.6 })}
  ${sheen('M282 321 L282 352', { width: 2.6, opacity: 0.35, soft: true })}
  <g fill="#fff4dc" opacity=".9">${SEEDS.map(seed).join('')}</g>
  ${stitches('M226.5 352 Q282 357 337.5 352', '#fff0f3', { width: 1.1 })}
  <path d="${berry}" fill="url(#strawberry)"/>
  <path d="M313 340 L313.4 341 M317 344 L317.4 345 M321 340 L321.4 341 M315 348 L315.4 349 M319 348 L319.4 349" fill="none" stroke="#ffe7a8" stroke-width="1.3" stroke-linecap="round"/>
  <path d="${calyx}" fill="#7cbf6e" stroke="#4f9a4c" stroke-width=".5" stroke-linejoin="round"/>
  <path d="${blouse}" fill="url(#blouse)"/>
  <path d="${bib}" fill="url(#berry)"/>
  <path d="${bib}" fill="url(#berrySides)"/>
  ${sheen(`M261 ${BIB_TOP + 4} C260 ${BIB_TOP + 8} 260 ${BIB_TOP + 12} 261 315`, { width: 2.6, opacity: 0.6, soft: true })}
  ${stitches(`M259.5 ${BIB_TOP + 3} L304.5 ${BIB_TOP + 3} L308 315 L256 315 Z`, '#fff0f3', { width: 0.9 })}
  <path d="M241 316.5 Q282 320.5 323 316.5" fill="none" stroke="#c45876" stroke-width="3" stroke-linecap="round"/>
  <g id="collar">
    ${collar('#fffefa', '#dcc092')}
  </g>
  <use href="#collar" xlink:href="#collar" transform="${MIRROR}"/>
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#cfb084', shine: 0.9, cuff: { bumps: 5, depth: 2.2, fill: '#fffdf8', edge: '#dcc092' } }).join('\n    ')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  <g id="button">
    <path d="${heartPath(261.5, BIB_TOP + 4.5, 6.4, 5.6)}" fill="url(#heartGold)" stroke="#b07a1c" stroke-width=".6"/>
  </g>
  <use href="#button" xlink:href="#button" transform="${MIRROR}"/>
</g>
`,
  );
}
