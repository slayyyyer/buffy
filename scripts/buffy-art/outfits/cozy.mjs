// The cloud sweater: a soft oatmeal knit, boxy and warm, with cables down its
// front, puffed knit sleeves and a ribbed hem and cuffs, a little stitched
// heart, and toffee slippers with fleecy cuffs over her boots. Quiet morning
// wears it.
import { cable, clothFilters, down, footwear, knit, onArc, onCurve, rimBand, ribs, sides, stitches } from '../lib/cloth.mjs';
import { MIRROR, REF } from '../lib/geometry.mjs';
import { heartPath, n, svg } from '../lib/svg.mjs';

// The knit: a boxy body from under her chin to her hips, a ribbed band along
// its hem, and a puffed sleeve over each shoulder with a ribbed cuff round its
// lower rim, where her arm comes out.
const body = 'M247 284 L317 284 C334 290 347 304 351 324 L352 346 L212 346 L213 324 C217 304 230 290 247 284 Z';
const hem = 'M211 342 Q282 346 353 342 L352.5 357 Q282 361.5 211.5 357 Z';
const hemRibs = ribs(onCurve([211, 342], [282, 346], [353, 342]), onCurve([211.5, 357], [282, 361.5], [352.5, 357]), 26);
const SLEEVE = [229, 306];
const cuff = { from: 72, to: 206, inner: 17.5, outer: 25.5 };
const cuffRibs = ribs(onArc(SLEEVE, cuff.inner, cuff.from, cuff.to), onArc(SLEEVE, cuff.outer, cuff.from, cuff.to), 11);
const CABLES = [258, 282, 306];

const slippers = footwear('slipper', {
  upper: ['#f2cdb2', '#dfa98a', '#c7896a'],
  shade: '#8c5a42',
  sole: '#f7eadb',
  trim: `<path d="M209.5 368 C211 362 224 357.6 242 357.5 C260 357.6 273 362 274.5 368 Q242 372.5 209.5 368 Z" fill="#fff7ec"/>${Array.from({ length: 8 }, (_, k) => `<circle cx="${n(213 + k * 8.6)}" cy="${n(368.6 + 1.6 * Math.sin(k * 1.7))}" r="3" fill="#fff7ec"/>`).join('')}`,
});

export default function draw() {
  return svg(
    [
      clothFilters('#5b3b26', 0.26, { satin: false }),
      knit('knitFelt', '#9a7350', { seed: 5 }),
      slippers.defs,
      down('oatmeal', 284, 360, '0 .55 1', ['#faefdf', '#efdcc0', '#dcc09c']),
      sides('oatSides', '#b48c62', 211, 0.4),
      down('rib', 340, 360, '0 1', ['#ecd9bd', '#d4b791']),
      `<radialGradient id="puffKnit" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fdf6ea"/><stop offset=".55" stop-color="#eedbbf"/><stop offset="1" stop-color="#d5b892"/></radialGradient>`,
    ].join('\n'),
    `
<g transform="${REF}">
  ${slippers.markup}
  <g filter="url(#cloth)"><g filter="url(#knitFelt)">
    <path d="${body}" fill="url(#oatmeal)"/>
    <path d="${body}" fill="url(#oatSides)"/>
    <g fill="none" stroke-linecap="round">
      ${CABLES.map((x) => `<path d="${cable(x + 0.8, 291, 340, 8, 7)}" stroke="#c9a67c" stroke-width="3.4"/>`).join('\n      ')}
      ${CABLES.map((x) => `<path d="${cable(x, 290, 339, 8, 7)}" stroke="#fff6e8" stroke-width="2.2" opacity=".9"/>`).join('\n      ')}
      <path d="M270 290 V340 M294 290 V340" stroke="#d2b48c" stroke-width="1.2" stroke-dasharray="1.4 2.2" opacity=".8"/>
    </g>
    <path d="${hem}" fill="url(#rib)"/>
    <path d="${hemRibs}" fill="none" stroke="#c4a27a" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>
    <g id="sleeve">
      <circle cx="${SLEEVE[0]}" cy="${SLEEVE[1]}" r="23" fill="url(#puffKnit)"/>
      <path d="M222 287 Q231 300 226 316 M236 285 Q243 298 240 314" fill="none" stroke="#c9a67c" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
      <path d="${rimBand(SLEEVE, cuff)}" fill="url(#rib)"/>
      <path d="${cuffRibs}" fill="none" stroke="#c4a27a" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>
    </g>
    <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  </g></g>
  <path d="${heartPath(318, 327, 13, 11)}" fill="#e7a2a0"/>
  ${stitches(heartPath(318, 327, 9.5, 8), '#fff4ea', { width: 0.9, dash: '1.6 1.4' })}
</g>
`,
  );
}
