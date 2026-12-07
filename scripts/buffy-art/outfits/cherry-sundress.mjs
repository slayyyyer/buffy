// The cherry sundress: cherry-red cotton with white polka dots, its bodice
// shirred across, frilled straps over her shoulders piped in white, a white
// waistband, and a full skirt with white ric-rac along its hem over a white
// ruffle; on the skirt, a cream patch pocket with a pair of cherries stitched
// on it.
import { clothFilters, down, frills, scallopHem, sheen, sides, skirt, stitches } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, stops, svg } from '../lib/svg.mjs';

const WAIST = 317;
const HEM = 357;
const [waist, flare] = [43, 32];
// The hem dips at the middle by DIP.
const DIP = 3;
const full = skirt({ top: WAIST, waist, hem: HEM, flare, hemEdge: (x0, x1, y) => ` Q${C} ${y + 2 * DIP} ${n(x0)} ${y}` });
const ruffle = skirt({ top: 334, waist: 51, hem: 362, flare: 25, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 2.6, 20) });
const bodice = 'M247 285 L317 285 L323 318 L241 318 Z';
const band = 'M240.5 314.5 Q282 319 323.5 314.5 L324.5 321 Q282 325.5 239.5 321 Z';

// The ric-rac: a wave of `waves` bumps, each `height` high, from x0 to x1,
// `rise` above the hem and dipping with it.
function ricRac(x0, x1, rise, waves, height) {
  const [left, width] = [C - waist - flare, 2 * (waist + flare)];
  const y = (x) => {
    const t = (x - left) / width;
    return HEM - rise + 4 * DIP * t * (1 - t);
  };
  const w = (x1 - x0) / waves;
  let d = `M${n(x0)} ${n(y(x0))}`;
  for (let k = 0; k < waves; k += 1) {
    const [mid, end] = [x0 + (k + 0.5) * w, x0 + (k + 1) * w];
    d += ` Q${n(mid)} ${n(y(mid) + (k % 2 ? height : -height))} ${n(end)} ${n(y(end))}`;
  }
  return d;
}
// The shirring: rows of tiny gathers across the bodice.
const shirr = (y) => `M243 ${y} ${Array.from({ length: 13 }, (_, k) => `Q${246 + 6 * k} ${y + (k % 2 ? 1.4 : -1.4)} ${249 + 6 * k} ${y}`).join(' ')}`;
// The soft folds of the gathered skirt, from her waist to the hem.
const fold = (t, dx = 0) => `M${n(241 + 82 * t + dx)} ${WAIST + 7} L${n(212 + 140 * t + dx * 1.6)} ${HEM - 5}`;
const FOLDS = [0.18, 0.39, 0.61, 0.82];
// The pocket, at her right (the viewer's left), and its two cherries.
const pocket = 'M240.5 331 L259.5 331 L259 344 Q259 349 254 349 L246 349 Q241 349 241 344 Z';

export default function draw() {
  return svg(
    [
      clothFilters('#6e1a2e', 0.26),
      down('cherry', 284, 362, '0 .5 1', ['#f06b79', '#d93d55', '#b2273f']),
      sides('cherrySides', '#8e1d36', 206, 0.42),
      `<radialGradient id="frillFill" gradientUnits="userSpaceOnUse" cx="236" cy="292" r="40">${stops('0 .55 1', ['#f6818d', '#de4a60', '#b92d47'])}</radialGradient>`,
      `<pattern id="dots" patternUnits="userSpaceOnUse" width="14" height="14"><circle cx="3.5" cy="3.5" r="2.6" fill="#fff8f2"/><circle cx="10.5" cy="10.5" r="2.6" fill="#fff8f2"/></pattern>`,
      down('white', 314, 366, '0 1', ['#fffdfa', '#f2e4dc']),
      down('cream', 331, 349, '0 1', ['#fffaf0', '#f5e6cf']),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${ruffle}" fill="url(#white)"/>
  <path d="${ruffle}" fill="none" stroke="#e7cfc5" stroke-width=".8"/>
  <path d="${full}" fill="url(#cherry)"/>
  <path d="${full}" fill="url(#dots)"/>
  <path d="${full}" fill="url(#cherrySides)"/>
  ${sheen(FOLDS.map((t) => fold(t)).join(' '), { width: 2.4, opacity: 0.45, color: '#8e1d36' })}
  ${sheen(FOLDS.map((t) => fold(t, 4.5)).join(' '), { width: 2.6, opacity: 0.4 })}
  <path d="${ricRac(210, 354, 5, 24, 3)}" fill="none" stroke="#fffaf6" stroke-width="2" stroke-linecap="round"/>
  <path d="${bodice}" fill="url(#cherry)"/>
  <path d="${bodice}" fill="url(#dots)"/>
  <path d="${bodice}" fill="url(#cherrySides)"/>
  <path d="${shirr(302)} ${shirr(307.5)}" fill="none" stroke="#9b2540" stroke-width=".9" stroke-linecap="round" opacity=".55"/>
  ${sheen('M258 293 C256 300 256 306 258 311', { width: 2.6, opacity: 0.5, soft: true })}
  <path d="${band}" fill="url(#white)" stroke="#e9cfc5" stroke-width=".7"/>
  <g id="frill">
    <path d="${frills.back}" fill="url(#frillFill)"/>
    <path d="${frills.back}" fill="url(#dots)" stroke="#fff8f2" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M244 298 Q229 300 216 297 M244 304 Q228 312 220 318 M246 308 Q236 320 231 330" fill="none" stroke="#9b2540" stroke-width="1.3" stroke-linecap="round" opacity=".45"/>
    <path d="${frills.front}" fill="#6e1a2e" opacity=".35" transform="translate(.8 2)" filter="url(#sheen)"/>
    <path d="${frills.front}" fill="url(#frillFill)"/>
    <path d="${frills.front}" fill="url(#dots)" stroke="#fff8f2" stroke-width="1.1" stroke-linejoin="round"/>
    ${sheen('M236 284 Q225 288 221 299', { width: 2.6, opacity: 0.7 })}
  </g>
  <use href="#frill" xlink:href="#frill" transform="${MIRROR}"/>
  <path d="${pocket}" fill="url(#cream)" stroke="#ead2bb" stroke-width=".7"/>
  ${stitches('M243 333.5 L243 344 Q243 346.5 246 346.5 L254 346.5 Q257 346.5 257 344 L257 333.5', '#d9566b', { width: 0.8, dash: '1.5 1.3' })}
  <path d="M246.5 340.5 Q248.5 335.5 252.5 334 M253.5 341.5 Q253 337 252.5 334" fill="none" stroke="#5f8f4e" stroke-width="1" stroke-linecap="round"/>
  <path d="M252.5 334 Q256.5 331.5 258 334.5 Q254.5 336.5 252.5 334 Z" fill="#7fae66"/>
  <circle cx="246.5" cy="342" r="2.9" fill="#d8324a"/>
  <circle cx="253.5" cy="343" r="2.9" fill="#c92a42"/>
  <circle cx="245.6" cy="341" r=".9" fill="#ffd9de"/>
  <circle cx="252.6" cy="342" r=".9" fill="#ffd9de"/>
</g>
`,
  );
}
