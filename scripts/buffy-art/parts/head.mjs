// Her head (head.svg): the hot-pink stepped rim, the light-pink felt cloud
// inside it, her headphones, and the dark screen her face is drawn on. It is a
// layer of its own, drawn over her outfit so every neckline tucks under her chin.
import { felt } from '../lib/felt.mjs';
import { blurFilter, n, roundPoly, stops, svg } from '../lib/svg.mjs';
import { C, MIRROR, REF, RIM_BOTTOM, RIM_STEPS, SCREEN, headOutline } from '../lib/geometry.mjs';
import { bumps, fluff, headphones, rim, screen } from '../lib/palette.mjs';

const outline = headOutline();
const RIM = roundPoly(outline, 3);

// The felt cloud: a ring of lumps hugs the stepped rim (so the rim shows as a
// band round it, widest at the step corners) and a second ring frames the
// screen. Lumps are mirrored, so the head stays symmetric.
const BASE = roundPoly(
  headOutline(
    RIM_STEPS.map(([y, hw]) => [y + 19, hw - 19]),
    RIM_BOTTOM.map(([y, hw]) => [y - 17, Math.max(0, hw - 19)]),
  ),
  10,
);
// Park–Miller, seeded, so every run lays out the same lumps.
let seed = 11;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function sampleLine(pts, spacing, offset) {
  const out = [];
  let t0 = offset;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (!len) continue;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    let t = t0;
    for (; t < len; t += spacing) out.push([ax + ((bx - ax) * t) / len, ay + ((by - ay) * t) / len, nx, ny]);
    t0 = t - len;
  }
  return out;
}
const withMirror = (list) => list.flatMap((l) => (Math.abs(l[0] - C) < 3 ? [[C, l[1], l[2]]] : [l, [2 * C - l[0], l[1], l[2]]]));
function segDist(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
const rimDist = (x, y) => Math.min(...outline.map((p, i) => segDist(x, y, p, outline[(i + 1) % outline.length])));
// A lump never comes closer to the rim than its gap: on a step's short riser
// the inward normal is sideways, and an unclamped lump would poke out above
// the step.
// The edge lumps follow the line through the steps' outer corners rather than
// every riser, spaced well apart, so the fluff's edge is a scalloped cumulus
// with the rim showing in the notches between bumps.
const cornerLine = [
  [C, RIM_STEPS[0][0]],
  ...RIM_STEPS.map(([y, hw]) => [C + hw, y]),
  ...RIM_BOTTOM.map(([y, hw]) => [C + hw, y]),
];
const ringLumps = withMirror(
  sampleLine(cornerLine, 27, 0)
    .map(([x, y, nx, ny]) => {
      const top = y < 200;
      const r = top ? 16 + rand() * 3 : 18 + rand() * 4;
      const gap = top ? 12 : 11;
      const cx = x + nx * (gap + r);
      const cy = y + ny * (gap + r);
      const fit = Math.min(r, rimDist(cx, cy) - gap);
      return fit >= 9 ? [Math.abs(cx - C) < 3 ? C : cx, cy, fit] : null;
    })
    .filter(Boolean),
);
const innerLumps = withMirror([
  [282, 116, 30], [326, 124, 28], [366, 146, 27],
  [282, 168, 32], [334, 176, 30], [384, 204, 28],
  [398, 244, 26],
]);
const lumps = [...ringLumps, ...innerLumps];

const headDefs = [
  felt('rimFelt', { fuzz: 2.2, freq: 0.8, blur: 4, lift: 3.2, shadow: rim.shade, shadowAlpha: 0.5, shine: 0.45, rim: 0.16, seed: 5, grain: 0.9, lite: 0.06, dark: 0.07 }),
  felt('fluffFelt', { fuzz: 4.5, freq: 0.85, blur: 8, lift: 5, shadow: fluff.shade, shadowAlpha: 0.4, shine: 0.34, rim: 0.24, seed: 2, grain: 0.6, lite: 0.065, dark: 0.065 }),
  felt('cupFelt', { fuzz: 0.4, blur: 3, lift: 2, shadow: headphones.shade, shadowAlpha: 0.35, shine: 0.3, rim: 0.12, seed: 9, lite: 0.02, dark: 0.02 }),
  blurFilter('soft1', 1),
  blurFilter('soft2', 2),
  blurFilter('soft3c', 3.5),
  blurFilter('soft6c', 6),
  `<clipPath id="fluffShape"><path d="${BASE}"/>${lumps.map(([x, y, r]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`).join('')}</clipPath>`,
  `<clipPath id="screenClip"><path d="${SCREEN}"/></clipPath>`,
  `<linearGradient id="rimFill" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="295">${stops('0 .55 1', rim.fill)}</linearGradient>`,
  `<radialGradient id="fluffFill" gradientUnits="userSpaceOnUse" cx="282" cy="150" r="200" fx="262" fy="112">${stops('0 .5 1', fluff.fill)}</radialGradient>`,
  `<radialGradient id="lumpShade"><stop offset="0" stop-color="${bumps.shadow}" stop-opacity=".44"/><stop offset=".72" stop-color="${bumps.shadow}" stop-opacity=".26"/><stop offset="1" stop-color="${bumps.shadow}" stop-opacity="0"/></radialGradient>`,
  `<radialGradient id="lumpHi" cx=".42" cy=".38" r=".7" fx=".36" fy=".3">${stops('0 .6 1', bumps.high)}</radialGradient>`,
  `<radialGradient id="lumpMid" cx=".42" cy=".38" r=".7" fx=".36" fy=".3">${stops('0 .6 1', bumps.middle)}</radialGradient>`,
  `<radialGradient id="lumpLo" cx=".42" cy=".38" r=".66" fx=".36" fy=".28">${stops('0 .55 1', bumps.low)}</radialGradient>`,
  `<linearGradient id="chinShade" gradientUnits="userSpaceOnUse" x1="0" y1="236" x2="0" y2="285"><stop offset="0" stop-color="${fluff.chin[0]}" stop-opacity="0"/><stop offset="1" stop-color="${fluff.chin[1]}" stop-opacity=".46"/></linearGradient>`,
  `<linearGradient id="crownLight" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="150"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  `<linearGradient id="cupSide" x1="0" y1="0" x2="0" y2="1">${stops('0 .45 1', headphones.side)}</linearGradient>`,
  `<linearGradient id="cupRing" x1="0" y1="0" x2="1" y2=".3">${stops('0 .6 1', headphones.ring)}</linearGradient>`,
  `<radialGradient id="cupCap" cx=".36" cy=".38" r=".72">${stops('0 .5 1', headphones.cap)}</radialGradient>`,
  `<radialGradient id="screenFill" gradientUnits="userSpaceOnUse" cx="256" cy="336" r="150">${stops('0 .6 1', screen.fill)}</radialGradient>`,
].join('\n');

const tone = (y) => (y < 140 ? 'lumpHi' : y < 228 ? 'lumpMid' : 'lumpLo');
const lumpMarkup = lumps
  .map(([x, y, r]) =>
    `<circle cx="${n(x + r * 0.08)}" cy="${n(y + r * 0.18)}" r="${n(r * 1.08)}" fill="url(#lumpShade)"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${tone(y)})"/>`)
  .join('');

const phone = `<g id="phone" filter="url(#cupFelt)">
  <rect x="110" y="183" width="32" height="73" rx="13" fill="url(#cupSide)"/>
  <path d="M118 188.5 Q130 184.5 139 190" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.6" stroke-linecap="round"/>
  <ellipse cx="112.5" cy="219.5" rx="12.5" ry="37" fill="url(#cupRing)"/>
  <ellipse cx="113.4" cy="219.5" rx="11" ry="34" fill="none" stroke="${headphones.ringLine}" stroke-width="1.2" opacity=".55"/>
  <ellipse cx="111.5" cy="219" rx="9.5" ry="27" fill="url(#cupCap)"/>
  <ellipse cx="108.2" cy="208" rx="2.8" ry="9.5" fill="#fff" opacity=".85" filter="url(#soft1)"/>
</g>`;

const headMarkup = `
<g transform="${REF}">
  <g filter="url(#rimFelt)"><path d="${RIM}" fill="url(#rimFill)"/></g>
  <g filter="url(#fluffFelt)">
    <path d="${BASE}" fill="url(#fluffFill)"/>
    ${lumpMarkup}
    <g clip-path="url(#fluffShape)">
      <rect x="100" y="50" width="364" height="110" fill="url(#crownLight)"/>
      <rect x="100" y="230" width="364" height="70" fill="url(#chinShade)"/>
    </g>
  </g>
  ${phone}
  <use href="#phone" xlink:href="#phone" transform="${MIRROR}"/>
</g>
<path d="${SCREEN}" fill="none" stroke="${screen.glow}" stroke-width="18" opacity=".42" filter="url(#soft3c)"/>
<path d="${SCREEN}" fill="${screen.bezel}" stroke="${screen.bezel}" stroke-width="9" stroke-linejoin="miter"/>
<path d="${SCREEN}" fill="url(#screenFill)"/>
<g clip-path="url(#screenClip)">
  <path d="${SCREEN}" fill="none" stroke="${screen.inset}" stroke-width="9" opacity=".85"/>
  <path d="${SCREEN}" fill="none" stroke="${screen.inset}" stroke-width="30" opacity=".35" filter="url(#soft6c)"/>
</g>
<path d="M329 286.5 Q359 286 369.5 305" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="5" stroke-linecap="round"/>
<path d="M152 301 Q159 289 177 285.5" fill="none" stroke="${screen.glint}" stroke-opacity=".16" stroke-width="5" stroke-linecap="round"/>`;

export default function head() {
  return svg(headDefs, `${headMarkup}\n`);
}
