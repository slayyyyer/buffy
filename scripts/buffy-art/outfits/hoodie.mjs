// The cloud hoodie: an oversized lavender fleece hoodie, its hood bunched
// behind her neck, with drawstrings, a kangaroo pocket, slouchy sleeves with
// ribbed cuffs, a ribbed hem, and a gold star patch stitched on its chest.
import { clothFilters, down, knit, onArc, onCurve, rimBand, ribs, sides, stitches } from '../lib/cloth.mjs';
import { MIRROR, REF } from '../lib/geometry.mjs';
import { pt, starPath, svg } from '../lib/svg.mjs';

// The fleece: a roomy body down past her hips, a ribbed band along its hem,
// and a slouchy sleeve over each shoulder, ribbed round its lower rim where
// her arm comes out.
const body = 'M247 284 L317 284 C336 290 350 305 354 327 L355.5 351 L208.5 351 L210 327 C214 305 228 290 247 284 Z';
const hemTop = [[209, 347], [282, 351.5], [355, 347]];
const hemBottom = [[211.5, 362.5], [282, 367], [352.5, 362.5]];
const hem = `M${pt(hemTop[0])} Q${pt(hemTop[1])} ${pt(hemTop[2])} L${pt(hemBottom[2])} Q${pt(hemBottom[1])} ${pt(hemBottom[0])} Z`;
const hemRibs = ribs(onCurve(...hemTop), onCurve(...hemBottom), 28);
const SLEEVE = [227, 308];
const cuff = { from: 74, to: 204, inner: 19, outer: 27 };
const cuffRibs = ribs(onArc(SLEEVE, cuff.inner, cuff.from, cuff.to), onArc(SLEEVE, cuff.outer, cuff.from, cuff.to), 12);
// The hood, down and bunched round the back of her neck. From the front its
// lining shows under her chin, inside the rolled rim of its opening, and the
// drawstrings hang from the bottom of the rim.
const hoodRim = 'M238 287 C250 312 314 312 326 287';
const hood = `${hoodRim} L328 280 L236 280 Z`;
// The kangaroo pocket across her tummy, its openings slanting in at the sides.
// A step darker than the body, and darkest just under its top seam, so it
// reads as a patch sewn on.
const pocket = 'M249 322 L315 322 C320 330 325 337 330 344 L234 344 C239 337 244 330 249 322 Z';
const pocketOpen = 'M249 322 C246 331 241 338 234 344';
const cord = (x) => `M${x} 305.5 C${x - 1.5} 310 ${x + 1.5} 314 ${x} 318.5`;
const STAR = [310, 314];

export default function draw() {
  return svg(
    [
      clothFilters('#3e2c66', 0.28, { satin: false }),
      knit('fleece', '#6f58a3', { seed: 11, fuzz: 1.1 }),
      down('lavender', 284, 366, '0 .55 1', ['#f4edfd', '#e1d2f4', '#c9b3e8']),
      sides('lavSides', '#8d72c4', 208, 0.42),
      down('lavRib', 340, 368, '0 1', ['#dccbf1', '#bea5e1']),
      down('pocket', 322, 344, '0 .25 1', ['#c0a8e5', '#d0bced', '#bfa6e2']),
      down('lining', 286, 306, '0 1', ['#9479c6', '#b8a0de']),
      down('rimFleece', 290, 310, '0 1', ['#faf6ff', '#e4d7f6']),
      `<radialGradient id="slouch" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#f7f2fe"/><stop offset=".55" stop-color="#e2d4f5"/><stop offset="1" stop-color="#c3aae4"/></radialGradient>`,
      down('gold', 292, 316, '0 .45 1', ['#fff2b8', '#f6cd57', '#d4951f']),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <g filter="url(#fleece)">
    <path d="${body}" fill="url(#lavender)"/>
    <path d="${body}" fill="url(#lavSides)"/>
    <path d="${hood}" fill="url(#lining)"/>
    <path d="${hoodRim}" fill="none" stroke="#9479c6" stroke-width="7.5" stroke-linecap="round" opacity=".45" transform="translate(0 1.6)"/>
    <path d="${hoodRim}" fill="none" stroke="url(#rimFleece)" stroke-width="7" stroke-linecap="round"/>
    <path d="${pocket}" fill="url(#pocket)"/>
    <path d="${pocket}" fill="url(#lavSides)"/>
    <path d="${pocketOpen}" fill="none" stroke="#a88ed4" stroke-width="1.6" stroke-linecap="round"/>
    <path d="${pocketOpen}" transform="${MIRROR}" fill="none" stroke="#a88ed4" stroke-width="1.6" stroke-linecap="round"/>
    <path d="${hem}" fill="url(#lavRib)"/>
    <path d="${hemRibs}" fill="none" stroke="#a88ed4" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>
    <g id="sleeve">
      <circle cx="${SLEEVE[0]}" cy="${SLEEVE[1]}" r="24" fill="url(#slouch)"/>
      <path d="M218 292 Q226 300 222 312 M240 291 Q244 302 238 318" fill="none" stroke="#a88ed4" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
      <path d="${rimBand(SLEEVE, cuff)}" fill="url(#lavRib)"/>
      <path d="${cuffRibs}" fill="none" stroke="#a88ed4" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>
    </g>
    <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  </g>
  ${stitches('M251 325 L313 325', '#a88ed4', { width: 1 })}
  <circle cx="273" cy="305.6" r="2" fill="#a88ed4"/>
  <circle cx="291" cy="305.6" r="2" fill="#a88ed4"/>
  <g fill="none" stroke-linecap="round">
    <path d="${cord(273)} ${cord(291)}" stroke="#d9cde8" stroke-width="3.4" transform="translate(.6 .8)"/>
    <path d="${cord(273)} ${cord(291)}" stroke="#fffaf3" stroke-width="2.6"/>
  </g>
  <rect x="271.4" y="317.5" width="3.2" height="5" rx="1.4" fill="#b9a2dc"/>
  <rect x="289.4" y="317.5" width="3.2" height="5" rx="1.4" fill="#b9a2dc"/>
  <path d="${starPath(...STAR, 7.6, { inset: 0.48, round: 1.6 })}" fill="#a5711a" transform="translate(.4 .9)" opacity=".55"/>
  <path d="${starPath(...STAR, 7.6, { inset: 0.48, round: 1.6 })}" fill="url(#gold)"/>
  ${stitches(starPath(STAR[0], STAR[1] + 0.4, 5, { inset: 0.48, round: 1 }), '#fff6d6', { width: 0.7, dash: '1.2 1.1' })}
</g>
`,
  );
}
