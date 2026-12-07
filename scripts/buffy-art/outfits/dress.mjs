// The cloud dress: a cream pinafore dress with frilled straps over her
// shoulders, a Peter Pan collar and two pearl buttons, a plum satin sash tied in
// one small bow, and a pleated skirt of cloud scallops, stitched along its hem,
// over a lace petticoat. Primrose wears it.
import { clothFilters, down, rimBand, scallopHem, sheen, sides, skirt, stitches } from '../lib/cloth.mjs';
import { MIRROR, REF } from '../lib/geometry.mjs';
import { n, stops, svg } from '../lib/svg.mjs';

const WAIST = 316;
const HEM = 357;
const SCALLOPS = { count: 6, depth: 7 };
const cloud = skirt({ top: WAIST, waist: 43, hem: HEM, flare: 32, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, SCALLOPS.depth, SCALLOPS.count) });
const hemStitch = `M352 ${HEM - 4}${scallopHem(212, 352, HEM - 4, SCALLOPS.depth - 1, SCALLOPS.count)}`;
const petticoat = skirt({ top: 330, waist: 52, hem: 362, flare: 24, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 3.4, 14) });
const eyelets = Array.from({ length: 13 }, (_, k) => 211.5 + k * 11.75);
// The pleats: each fold of the skirt runs from its waist to its hem, a shadow
// in its valley and a light on its ridge beside it.
const pleat = (t, dx = 0) => `M${n(239 + 86 * t + dx)} ${WAIST + 3} L${n(207 + 150 * t + dx * 1.6)} ${HEM - 2}`;
const PLEATS = [0.2, 0.4, 0.6, 0.8];
const bodice = 'M247 285 L317 285 L323 317 L241 317 Z';
// The frilled strap over her left shoulder: two tiers of ruffle fanning out
// from her armhole, the upper one shading the lower.
const FRILL = [248, 300];
const frillBack = rimBand(FRILL, { from: 118, to: 250, inner: 5, outer: 34, bumps: 5, depth: 3.4 });
const frillFront = rimBand(FRILL, { from: 128, to: 250, inner: 4, outer: 23, bumps: 4, depth: 2.6 });
const collar = 'M282 287 C276 299 262 300.5 254 296 C249.5 293.5 249.5 288 252 285 L282 285 Z';
const sash = 'M240.5 312.5 Q282 317 323.5 312.5 L324.5 321 Q282 326 239.5 321 Z';
const bowLoop = 'M282 318 C278.5 312 269 311 268.5 317 C268 323 278 323.5 282 318 Z';
const bowTail = 'M281 319.5 L276.5 329.5 L280.5 328 L282.5 320 Z';

export default function draw() {
  return svg(
    [
      clothFilters('#6d3550', 0.26),
      down('cream', 284, 364, '0 .5 1', ['#fffaef', '#f8e8cc', '#e7cb9f']),
      sides('creamSides', '#c39661', 206, 0.45),
      down('lace', 345, 366, '0 1', ['#fffdf9', '#f1e3cc']),
      `<radialGradient id="frillFill" gradientUnits="userSpaceOnUse" cx="236" cy="292" r="40">${stops('0 .55 1', ['#fffefa', '#fbefdb', '#e9d2ab'])}</radialGradient>`,
      down('plum', 312, 326, '0 .5 1', ['#bb739d', '#8c3f6d', '#682750']),
      down('pearl', 296, 314, '0 1', ['#ffffff', '#e6d8c8']),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${petticoat}" fill="url(#lace)"/>
  ${eyelets.map((x) => `<circle cx="${n(x)}" cy="361" r="1.25" fill="#d9bf98" opacity=".9"/>`).join('')}
  <path d="${cloud}" fill="url(#cream)"/>
  <path d="${cloud}" fill="url(#creamSides)"/>
  ${sheen(PLEATS.map((t) => pleat(t)).join(' '), { width: 2.2, opacity: 0.5, color: '#c9a16e' })}
  ${sheen(PLEATS.map((t) => pleat(t, 4.5)).join(' '), { width: 2.6, opacity: 0.75 })}
  ${stitches(hemStitch, '#c39661', { width: 1.1 })}
  <path d="${bodice}" fill="url(#cream)"/>
  <path d="${bodice}" fill="url(#creamSides)"/>
  ${sheen('M258 292 C255 299 255 306 258 311', { width: 3, opacity: 0.75, soft: true })}
  ${sheen('M306 292 C308 299 308 305 306 311', { width: 2.2, opacity: 0.45, soft: true })}
  <g id="frill">
    <path d="${frillBack}" fill="url(#frillFill)" stroke="#d6b88a" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M244 298 Q229 300 216 297 M244 304 Q228 312 220 318 M246 308 Q236 320 231 330" fill="none" stroke="#cfae7c" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>
    <path d="${frillFront}" fill="#c39661" opacity=".35" transform="translate(.8 2)" filter="url(#sheen)"/>
    <path d="${frillFront}" fill="url(#frillFill)" stroke="#dcc092" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M245 300 Q235 303 229 302 M245 305 Q238 312 234 317" fill="none" stroke="#d6b88a" stroke-width="1" stroke-linecap="round" opacity=".55"/>
    ${sheen('M236 284 Q225 288 221 299', { width: 2.6, opacity: 0.95 })}
  </g>
  <use href="#frill" xlink:href="#frill" transform="${MIRROR}"/>
  <g id="collar">
    <path d="${collar}" fill="#fffefa" stroke="#d6b88a" stroke-width=".9" stroke-linejoin="round"/>
  </g>
  <use href="#collar" xlink:href="#collar" transform="${MIRROR}"/>
  <circle cx="282" cy="301" r="2.7" fill="url(#pearl)" stroke="#d3bc9c" stroke-width=".6"/>
  <circle cx="282" cy="308.5" r="2.7" fill="url(#pearl)" stroke="#d3bc9c" stroke-width=".6"/>
  <path d="${sash}" fill="url(#plum)"/>
  ${sheen('M246 315 Q282 319.5 318 315', { width: 1.8, opacity: 0.6 })}
  <g id="bowHalf">
    <path d="${bowTail}" fill="url(#plum)" stroke="#5a1f45" stroke-width=".7" stroke-linejoin="round"/>
    <path d="${bowLoop}" fill="url(#plum)" stroke="#5a1f45" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M272.5 314.5 Q275 313.3 277.5 315" fill="none" stroke="#f3cde0" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>
  </g>
  <use href="#bowHalf" xlink:href="#bowHalf" transform="${MIRROR}"/>
  <ellipse cx="282" cy="318" rx="3" ry="3.4" fill="#9c4a7c" stroke="#5a1f45" stroke-width=".8"/>
</g>
`,
  );
}
