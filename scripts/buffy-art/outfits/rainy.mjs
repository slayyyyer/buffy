// The raincoat: a glossy butter-yellow coat that flares to her boots, with a
// pointed butter collar, three big buttons down its front, roomy sleeves with
// turned-back cuffs, two flap pockets and a little stitched rain cloud; and
// shiny honey-yellow rain boots over her boots. The collar is a paler butter,
// not cream, so it never reads as a gap where a light background shows.
import { clothFilters, down, footwear, puffShade, puffSleeve, sheen, sides, skirt, stitches } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, svg } from '../lib/svg.mjs';

const HEM = 365;
// The coat, from her shoulders to a hem that dips at the middle.
const coat = skirt({ top: 287, waist: 34, hem: HEM, flare: 39, hemEdge: (x0, x1, y) => ` Q${C} ${y + 9} ${n(x0)} ${y}` });
const hemStitch = `M212 ${HEM - 4} Q${C} ${HEM + 5} 352 ${HEM - 4}`;
// The collar's left half, pointing down and out from under her chin.
const collar = 'M282 289 L256 311.5 Q250.5 315 248 309 L240 289 Z';
// Where the front closes, and its buttons.
const BUTTONS = [318, 333, 348];
// The pocket at her right (the viewer's left), with a buttoned flap.
const pocket = 'M232 339 L258 339 L257.5 357 L233.5 357 Z';
const flap = 'M230.5 335 L259.5 335 L259 342 Q245 346.5 231 342 Z';
// The stitched rain cloud on her chest, and its two drops.
const cloud = (x, y) =>
  `M${x - 8} ${y + 4} Q${x - 12} ${y + 4} ${x - 10.5} ${y} Q${x - 9.5} ${y - 4} ${x - 5.5} ${y - 3} Q${x - 3.5} ${y - 8} ${x + 1.5} ${y - 6.5} Q${x + 6.5} ${y - 8} ${x + 7.5} ${y - 2.5} Q${x + 11.5} ${y - 1.5} ${x + 9.5} ${y + 4} Z`;
const drop = (x, y) => `M${x} ${y - 2.6} Q${x + 2} ${y + 0.4} ${x} ${y + 1.6} Q${x - 2} ${y + 0.4} ${x} ${y - 2.6} Z`;
const CLOUD = [307, 320];

// Rubber boots catch the light in a streak down their front.
const boots = footwear('rainBoot', {
  upper: ['#fdd46f', '#efb547', '#d59b2f'],
  shade: '#8f5f10',
  sole: '#c4882a',
  trim: '<path d="M222 397 C219 386 222 375 229 369" fill="none" stroke="#fff7dc" stroke-width="3.4" stroke-linecap="round" opacity=".7"/>',
});

export default function draw() {
  return svg(
    [
      clothFilters('#80560e', 0.26),
      boots.defs,
      down('coat', 287, 372, '0 .5 1', ['#ffeaa2', '#fdd66c', '#efb94c']),
      sides('coatSides', '#c88f28', 208, 0.38),
      puffShade('coatPuff', '0 .4 .8 1', ['#fffadf', '#ffe48f', '#f6c95f', '#e4ac45']),
      down('cuff', 300, 330, '0 1', ['#f9cf68', '#e2a944']),
      down('collarFill', 289, 315, '0 1', ['#fff2c0', '#fbdd8c']),
      down('flapFill', 335, 347, '0 1', ['#ffe08a', '#f0bf55']),
      down('button', 313, 352, '0 1', ['#fffbf2', '#f1dfbd']),
    ].join('\n'),
    `
<g transform="${REF}">
  ${boots.markup}
  <g filter="url(#cloth)">
    <path d="${coat}" fill="url(#coat)"/>
    <path d="${coat}" fill="url(#coatSides)"/>
    ${sheen('M252 302 C244 320 236 340 230 360', { width: 3.6, opacity: 0.8 })}
    ${sheen('M313 304 C319 322 323 340 326 357', { width: 2.4, opacity: 0.45, soft: true })}
    ${stitches(hemStitch, '#d29a36', { width: 1.1 })}
    <path d="M285 309 L285.5 366" fill="none" stroke="#dca542" stroke-width="1.4" stroke-linecap="round"/>
    ${stitches('M288.5 311 L289 364', '#d29a36', { width: 0.9 })}
    <g id="pocket">
      <path d="${pocket}" fill="url(#coat)"/>
      ${stitches('M235 342 L236 354.5 L255.5 354.5 L256 342', '#d29a36', { width: 0.9 })}
      <path d="${flap}" fill="url(#flapFill)" stroke="#d9a443" stroke-width=".8" stroke-linejoin="round"/>
      <circle cx="245" cy="341.5" r="2.2" fill="url(#button)" stroke="#cf9a3c" stroke-width=".6"/>
    </g>
    <use href="#pocket" xlink:href="#pocket" transform="${MIRROR}"/>
    ${BUTTONS.map((y) => `<circle cx="${C}" cy="${y}" r="3.8" fill="url(#button)" stroke="#cf9a3c" stroke-width=".8"/>`).join('\n    ')}
    <g fill="#c99239">${BUTTONS.map((y) => `<circle cx="${C - 1.2}" cy="${y - 0.4}" r=".6"/><circle cx="${C + 1.2}" cy="${y + 0.4}" r=".6"/>`).join('')}</g>
    <path d="${cloud(...CLOUD)}" fill="#fffdf6"/>
    ${stitches(cloud(...CLOUD), '#9dbde6', { width: 0.7, dash: '1.3 1.1' })}
    <path d="${drop(CLOUD[0] - 4, CLOUD[1] + 9)} ${drop(CLOUD[0] + 3, CLOUD[1] + 11)}" fill="#86b2ea"/>
    <g id="collar">
      <path d="${collar}" fill="#b98222" opacity=".4" transform="translate(.8 2)" filter="url(#sheen)"/>
      <path d="${collar}" fill="url(#collarFill)" stroke="#d59f3e" stroke-width=".9" stroke-linejoin="round"/>
      ${sheen('M272 298 L257.5 310', { width: 1.6, opacity: 0.85 })}
    </g>
    <use href="#collar" xlink:href="#collar" transform="${MIRROR}"/>
    <g id="sleeve">
      ${puffSleeve({ fill: 'url(#coatPuff)', fold: '#d6a53e', shine: 0.9, r: 21, cuff: { bumps: 0, inner: 16.5, outer: 23, fill: 'url(#cuff)', edge: '#d39b32' } }).join('\n      ')}
    </g>
    <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  </g>
</g>
`,
  );
}
