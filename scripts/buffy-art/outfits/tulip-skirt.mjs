// The tulip skirt: a mint knit cardigan worn open, with ribbed bands, puffed
// knit sleeves, pink buttons and a pink tulip stitched on its front, over a
// cream blouse with a Peter Pan collar, and a pink pleated satin skirt.
import { clothFilters, collar, down, knit, onArc, puffShade, puffSleeve, ribs, sheen, sides, skirt } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, svg } from '../lib/svg.mjs';

const blouse = 'M247 285 L317 285 L321 324 L243 324 Z';
const WAIST = 316;
const HEM = 358;
const PLEATS = 10;
const [waist, flare] = [43, 31];
// Each pleat's hem slants down to its fold, which faces out from her centre.
function pleatedHem(x0, x1, y) {
  const w = (x1 - x0) / PLEATS;
  let d = '';
  for (let k = PLEATS; k > 0; k -= 1) {
    const [from, to] = [x0 + k * w, x0 + (k - 1) * w];
    d += k > PLEATS / 2 ? ` L${n(from)} ${y + 2.2} L${n(to)} ${y}` : ` L${n(from)} ${y} L${n(to)} ${y + 2.2}`;
  }
  return `${d} L${n(x0)} ${y}`;
}
const pleated = skirt({ top: WAIST, waist, hem: HEM, flare, hemEdge: pleatedHem });
const waistband = `M${C - waist} ${WAIST} L${C + waist} ${WAIST} L${C + waist + 0.5} ${WAIST + 4.5} L${C - waist - 0.5} ${WAIST + 4.5} Z`;
// A pleat's fold, from the waistband to the hem.
const fold = (k, dx = 0) => {
  const t = k / PLEATS;
  return `M${n(C - waist + 2 * waist * t + dx * 0.6)} ${WAIST + 5} L${n(C - waist - flare + 2 * (waist + flare) * t + dx)} ${HEM}`;
};
const FOLDS = Array.from({ length: PLEATS - 1 }, (_, k) => k + 1);
// The cardigan's left front, its ribbed band along its hem, and the button
// band up its open edge; mirrored for the right front.
const front = 'M247 284 L272 284 L268 327 L233 327 C233.5 313 237 297 247 284 Z';
const hemBand = 'M233.6 319 L268.8 319 L268 327 L233 327 Z';
const hemRibs = ribs((t) => [233.6 + 35.2 * t, 319], (t) => [233 + 35 * t, 327], 14);
const edgeBand = 'M268 284 L272 284 L268 327 L264 327 Z';
// Her left front (the viewer's right) is buttoned: three buttons down the
// middle of its band, which runs from x 270 at her chin to 266 at its hem.
const BUTTONS = [302, 312, 322].map((y) => [2 * C - (270 - ((y - 284) * 4) / 43), y]);
// The knit sleeves are as large as the cloud sweater's, and as low, to reach
// over her arms' round ends beside the cardigan; ribbing round each cuff.
const SLEEVE = { centre: [229, 306], r: 23 };
const CUFF = { from: 72, to: 206, inner: 17.5, outer: 25.5 };
const cuffRibs = ribs(onArc(SLEEVE.centre, CUFF.inner, CUFF.from, CUFF.to), onArc(SLEEVE.centre, CUFF.outer, CUFF.from, CUFF.to), 11);
// The tulip stitched on her right front (the viewer's left).
const tulip = 'M255.5 303 L257.5 306.5 L260 302.5 L262.5 306.5 L264.5 303 Q265 309.5 260 310.5 Q255 309.5 255.5 303 Z';

export default function draw() {
  return svg(
    [
      clothFilters('#3f6b58', 0.26),
      knit('mintKnit', '#5f9a80', { seed: 7 }),
      down('blouse', 285, 324, '0 1', ['#fffcf3', '#f3e6cc']),
      down('pink', 318, 361, '0 .5 1', ['#f4b1c2', '#e08ca3', '#c56e88']),
      sides('pinkSides', '#a24f69', 210, 0.42),
      down('mint', 284, 328, '0 .5 1', ['#dcf5e9', '#c2ebd8', '#a2d5bd']),
      sides('mintSides', '#6fa98f', 222, 0.4),
      down('mintRib', 300, 330, '0 1', ['#b4e1cc', '#94cab1']),
      puffShade('mintPuff', '0 .55 1', ['#e8f9f0', '#c7ecdb', '#a0d2bb']),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${blouse}" fill="url(#blouse)"/>
  <g fill="#fffefb" stroke="#d9c4a2" stroke-width=".6">
    <circle cx="${C}" cy="303" r="1.9"/>
    <circle cx="${C}" cy="312" r="1.9"/>
  </g>
  <path d="${pleated}" fill="url(#pink)"/>
  <path d="${pleated}" fill="url(#pinkSides)"/>
  <path d="${FOLDS.map((k) => fold(k)).join(' ')}" fill="none" stroke="#b05a75" stroke-width="1" stroke-linecap="round" opacity=".6"/>
  ${sheen(FOLDS.map((k) => fold(k, k > PLEATS / 2 ? -3 : 3)).join(' '), { width: 2, opacity: 0.55 })}
  <path d="${waistband}" fill="#d9849c"/>
  <g filter="url(#mintKnit)">
    <g id="front">
      <path d="${front}" fill="url(#mint)"/>
      <path d="${front}" fill="url(#mintSides)"/>
      <path d="${hemBand}" fill="url(#mintRib)"/>
      <path d="${hemRibs}" fill="none" stroke="#86bba2" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
      <path d="${edgeBand}" fill="url(#mintRib)"/>
    </g>
    <use href="#front" xlink:href="#front" transform="${MIRROR}"/>
    <g id="sleeve">
      ${puffSleeve({ ...SLEEVE, fill: 'url(#mintPuff)', fold: '#8cbfa7', shine: 0, cuff: { ...CUFF, fill: 'url(#mintRib)', edge: '#8cbfa7' } }).join('\n      ')}
      <path d="${cuffRibs}" fill="none" stroke="#86bba2" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
    </g>
    <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  </g>
  <g fill="#f19db3" stroke="#c96c86" stroke-width=".6">
    ${BUTTONS.map(([x, y]) => `<circle cx="${n(x)}" cy="${y}" r="2"/>`).join('')}
  </g>
  <path d="M260 310.5 Q260.5 315 259.5 319" fill="none" stroke="#4f8a5e" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M260 315.5 Q264.5 312 266.5 314 Q263.5 317.5 260 315.5 Z" fill="#5f9e6e"/>
  <path d="${tulip}" fill="#ee8da7" stroke="#cf6a88" stroke-width=".6" stroke-linejoin="round"/>
  <g id="collar">
    ${collar('#fffbf2', '#d9c09c')}
  </g>
  <use href="#collar" xlink:href="#collar" transform="${MIRROR}"/>
</g>
`,
  );
}
