// The berry pinafore: a strawberry-pink pinafore, its bib buttoned with gold
// hearts and its skirt dotted with seeds, a strawberry pocket and a lace hem,
// over a cream blouse with puff sleeves and a Peter Pan collar.
import { clothFilters, down, puffShade, rimBand, scallopHem, sheen, sides, skirt, stitches, SHOULDER } from '../lib/cloth.mjs';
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
const bib = 'M256 292 L308 292 L311 318 L253 318 Z';
const collar = 'M282 287 C276 298 262 299.5 254.5 295 C250 292.5 250 287.5 252.5 285 L282 285 Z';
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
      down('heartGold', 292, 300, '0 1', ['#ffe08a', '#d9a32e']),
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
  <g id="collar">
    <path d="${collar}" fill="#fffefa" stroke="#dcc092" stroke-width=".9" stroke-linejoin="round"/>
  </g>
  <use href="#collar" xlink:href="#collar" transform="${MIRROR}"/>
  <path d="${bib}" fill="url(#berry)"/>
  <path d="${bib}" fill="url(#berrySides)"/>
  ${sheen('M261 297 C259 304 259 310 261 315', { width: 2.6, opacity: 0.6, soft: true })}
  ${stitches('M258.5 295 L305.5 295 L308 315 L256 315 Z', '#fff0f3', { width: 0.9 })}
  <path d="M241 316.5 Q282 320.5 323 316.5" fill="none" stroke="#c45876" stroke-width="3" stroke-linecap="round"/>
  <g id="sleeve">
    <circle cx="${SHOULDER.centre[0]}" cy="${SHOULDER.centre[1]}" r="${SHOULDER.r}" fill="url(#puff)"/>
    <path d="M229 284 Q236 295 232 307 M241.5 292 Q247.5 301 243.5 312" fill="none" stroke="#cfb084" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>
    ${sheen('M220 292 Q226.5 285 236.5 286.5', { width: 3, opacity: 0.9 })}
    <path d="${rimBand(SHOULDER.centre, { from: 66, to: 202, inner: 16, outer: 21, bumps: 5, depth: 2.2 })}" fill="#fffdf8" stroke="#dcc092" stroke-width=".8" stroke-linejoin="round"/>
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  <g id="button">
    <path d="${heartPath(259.5, 296.5, 6.4, 5.6)}" fill="url(#heartGold)" stroke="#b07a1c" stroke-width=".6"/>
  </g>
  <use href="#button" xlink:href="#button" transform="${MIRROR}"/>
</g>
`,
  );
}
