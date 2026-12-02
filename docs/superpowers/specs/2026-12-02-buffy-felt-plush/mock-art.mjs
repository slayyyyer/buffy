// REFERENCE ONLY, kept with docs/superpowers/specs/2026-12-02-buffy-felt-plush-design.md.
// The script that drew the approved mock: base (body, boots, head), idle arms, the blue
// princess dress and the tiara. Its felt() filter and head-building code are the approved recipe.
// It was written for a throwaway copy of the app during brainstorming. Nothing
// in the app or the tests runs it, and the real art script replaces it.

// Plush-robot Buffy, after the user's reference image: a felt pixel-cloud head
// with a dark pixel screen, glossy headphones, a gold heart tiara, a blue satin
// princess dress, mitten arms and stepped-sole boots.
//
// Shapes are authored in the reference image's own pixel space (its centre
// line is x=282, feet at y=410) and mapped onto Buffy's 512x640 canvas with
// one transform. The screen is authored in canvas units on the face's pixel
// grid (4.5 units a cell), so its stepped corners line up with the face.
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const DEST = path.join(HERE, 'mock', 'overlay', 'characters', 'buffy');
const KEEP = path.join(HERE, 'plush');
const REF = 'matrix(1.3 0 0 1.3 -110.6 53)';
const C = 282;
const MIRROR = `matrix(-1 0 0 1 ${2 * C} 0)`;
const n = (v) => Number(v.toFixed(2));
const pt = ([x, y]) => `${n(x)} ${n(y)}`;

function write(rel, text) {
  for (const root of [DEST, KEEP]) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
}
const svg = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 640" width="512" height="640"><defs>${defs}</defs>${body}</svg>\n`;

function roundPoly(pts, r) {
  let d = '';
  const N = pts.length;
  for (let i = 0; i < N; i += 1) {
    const p0 = pts[(i + N - 1) % N];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % N];
    const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const a = [p1[0] + ((p0[0] - p1[0]) * rr) / l1, p1[1] + ((p0[1] - p1[1]) * rr) / l1];
    const b = [p1[0] + ((p2[0] - p1[0]) * rr) / l2, p1[1] + ((p2[1] - p1[1]) * rr) / l2];
    d += `${i ? 'L' : 'M'}${pt(a)} Q${pt(p1)} ${pt(b)} `;
  }
  return `${d}Z`;
}

function clean(pts) {
  const out = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    out.push(p);
  }
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  // drop points in the middle of a straight run
  return out.filter((p, i) => {
    const a = out[(i + out.length - 1) % out.length];
    const b = out[(i + 1) % out.length];
    return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
  });
}

// A stepped "pixel cloud" outline: [yTop, halfWidth] steps down the sides,
// then a smooth rounded underside.
function headOutline(steps, bottom) {
  const right = [];
  steps.forEach(([y0, hw], i) => {
    const y1 = i + 1 < steps.length ? steps[i + 1][0] : bottom[0][0];
    right.push([C + hw, y0], [C + hw, y1]);
  });
  bottom.slice(1).forEach(([y, hw]) => right.push([C + hw, y]));
  const left = right.slice(0, -1).reverse().map(([x, y]) => [2 * C - x, y]);
  return [...right, ...left];
}

function heartPath(cx, cy, w, h) {
  const x = (u) => n(cx + u * w);
  const y = (v) => n(cy + v * h);
  return `M${x(0)} ${y(0.5)} C${x(-0.12)} ${y(0.37)} ${x(-0.5)} ${y(0.12)} ${x(-0.5)} ${y(-0.17)} C${x(-0.5)} ${y(-0.42)} ${x(-0.29)} ${y(-0.54)} ${x(-0.14)} ${y(-0.5)} C${x(-0.06)} ${y(-0.48)} ${x(0)} ${y(-0.41)} ${x(0)} ${y(-0.32)} C${x(0)} ${y(-0.41)} ${x(0.06)} ${y(-0.48)} ${x(0.14)} ${y(-0.5)} C${x(0.29)} ${y(-0.54)} ${x(0.5)} ${y(-0.42)} ${x(0.5)} ${y(-0.17)} C${x(0.5)} ${y(0.12)} ${x(0.12)} ${y(0.37)} ${x(0)} ${y(0.5)} Z`;
}

function sparkle(cx, cy, r, color = '#fff', opacity = 1) {
  const s = r * 0.22;
  return `<path d="M${n(cx)} ${n(cy - r)} Q${n(cx + s)} ${n(cy - s)} ${n(cx + r)} ${n(cy)} Q${n(cx + s)} ${n(cy + s)} ${n(cx)} ${n(cy + r)} Q${n(cx - s)} ${n(cy + s)} ${n(cx - r)} ${n(cy)} Q${n(cx - s)} ${n(cy - s)} ${n(cx)} ${n(cy - r)} Z" fill="${color}" opacity="${opacity}"/>`;
}

// Felt: fibre-fuzzed edges, pillowy inner shading (light upper left, shadow
// lower right, a soft dark rim all round) and a fine two-tone grain.
function felt(id, { fuzz = 2.4, freq = 0.42, blur = 9, lift = 5, shadow = '#b02d61', shadowAlpha = 0.5, shine = 0.42, rim = 0.22, grain = 0.62, seed = 3, lite = 0.2, dark = 0.18 } = {}) {
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" result="fib"/>
<feDisplacementMap in="SourceGraphic" in2="fib" scale="${fuzz}" xChannelSelector="R" yChannelSelector="G" result="fz"/>
<feGaussianBlur in="fz" stdDeviation="${blur}" result="soft"/>
<feOffset in="soft" dx="${n(-lift * 0.8)}" dy="${n(-lift)}" result="up"/>
<feComposite in="fz" in2="up" operator="out" result="lowEdge"/>
<feFlood flood-color="${shadow}" flood-opacity="${shadowAlpha}"/>
<feComposite in2="lowEdge" operator="in" result="shade"/>
<feOffset in="soft" dx="${n(lift * 0.6)}" dy="${n(lift * 0.8)}" result="down"/>
<feComposite in="fz" in2="down" operator="out" result="highEdge"/>
<feFlood flood-color="#fff4f8" flood-opacity="${shine}"/>
<feComposite in2="highEdge" operator="in" result="shine"/>
<feGaussianBlur in="fz" stdDeviation="${n(blur * 0.45)}" result="tight"/>
<feComposite in="fz" in2="tight" operator="out" result="edge"/>
<feFlood flood-color="${shadow}" flood-opacity="${rim}"/>
<feComposite in2="edge" operator="in" result="rimShade"/>
<feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="3" seed="${seed + 7}" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 0.96  0 0 0 0 0.98  0 0 ${n(lite * 7)} 0 ${n(-lite * 4.1)}" result="hi"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.6  0 0 0 0 0.12  0 0 0 0 0.3  0 ${n(-dark * 7)} 0 0 ${n(dark * 3)}" result="lo"/>
<feMerge result="tex"><feMergeNode in="fz"/><feMergeNode in="rimShade"/><feMergeNode in="shade"/><feMergeNode in="shine"/><feMergeNode in="hi"/><feMergeNode in="lo"/></feMerge>
<feComposite in="tex" in2="fz" operator="in"/>
</filter>`;
}
const blurFilter = (id, s) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;

// ---------------------------------------------------------------- the head
const rimSteps = [[54, 27], [63, 46], [72, 62], [90, 97], [99, 110], [108, 118], [117, 125], [126, 131], [147, 139], [153, 150], [162, 158], [174, 163], [186, 166]];
const rimBottom = [[258, 166], [264, 161], [270, 155], [276, 148], [281, 140], [285, 130], [288, 116], [290, 98], [291.5, 70], [292, 30], [292, 0]];
const RIM = roundPoly(headOutline(rimSteps, rimBottom), 3);

// The felt cloud: a ring of lumps hugs the stepped rim (so the rim shows as a
// band round it, widest at the step corners) and a second ring frames the
// screen. Lumps are mirrored, so the head stays symmetric.
const BASE = roundPoly(
  headOutline(
    rimSteps.map(([y, hw]) => [y + 19, hw - 19]),
    rimBottom.map(([y, hw]) => [y - 17, Math.max(0, hw - 19)]),
  ),
  10,
);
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
const outline = headOutline(rimSteps, rimBottom);
const rightHalf = [[C, rimSteps[0][0]], ...outline.slice(0, outline.findIndex(([x, y]) => x === C && y > 200) + 1)];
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
  [C, rimSteps[0][0]],
  ...rimSteps.map(([y, hw]) => [C + hw, y]),
  ...rimBottom.map(([y, hw]) => [C + hw, y]),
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

// The screen sits on the face's pixel grid (canvas units).
const CELL = 4.5;
const SX = 130;
const SY = 278;
const COLS = 56;
const ROWS = 28;
const CORNER = [8, 6, 4, 3, 2, 2, 1, 1];
const insetOf = (r) => Math.max(CORNER[r] ?? 0, CORNER[ROWS - 1 - r] ?? 0);
function screenOutline() {
  const P = (i, j) => [SX + i * CELL, SY + j * CELL];
  const pts = [P(insetOf(0), 0), P(16, 0), P(16, 2), P(40, 2), P(40, 0)];
  for (let r = 0; r < ROWS; r += 1) pts.push(P(COLS - insetOf(r), r), P(COLS - insetOf(r), r + 1));
  for (let r = ROWS - 1; r >= 0; r -= 1) pts.push(P(insetOf(r), r + 1), P(insetOf(r), r));
  return `M${clean(pts).map(pt).join(' L')} Z`;
}
const SCREEN = screenOutline();

const headDefs = [
  felt('rimFelt', { fuzz: 2.2, freq: 0.8, blur: 4, lift: 3.2, shadow: '#9e1d4c', shadowAlpha: 0.5, shine: 0.45, rim: 0.16, seed: 5, grain: 0.9, lite: 0.06, dark: 0.07 }),
  felt('fluffFelt', { fuzz: 4.5, freq: 0.85, blur: 8, lift: 5, shadow: '#c03f6d', shadowAlpha: 0.4, shine: 0.34, rim: 0.24, seed: 2, grain: 0.6, lite: 0.065, dark: 0.065 }),
  felt('cupFelt', { fuzz: 0.4, blur: 3, lift: 2, shadow: '#9c1f4c', shadowAlpha: 0.35, shine: 0.3, rim: 0.12, seed: 9, lite: 0.02, dark: 0.02 }),
  blurFilter('soft1', 1),
  blurFilter('soft2', 2),
  blurFilter('soft3c', 3.5),
  blurFilter('soft6c', 6),
  `<clipPath id="fluffShape"><path d="${BASE}"/>${lumps.map(([x, y, r]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`).join('')}</clipPath>`,
  `<clipPath id="screenClip"><path d="${SCREEN}"/></clipPath>`,
  `<linearGradient id="rimFill" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="295"><stop offset="0" stop-color="#ec5487"/><stop offset=".55" stop-color="#e5487a"/><stop offset="1" stop-color="#cf3768"/></linearGradient>`,
  `<radialGradient id="fluffFill" gradientUnits="userSpaceOnUse" cx="282" cy="150" r="200" fx="262" fy="112"><stop offset="0" stop-color="#f6c4d7"/><stop offset=".5" stop-color="#efa9c2"/><stop offset="1" stop-color="#e28caf"/></radialGradient>`,
  `<radialGradient id="lumpShade"><stop offset="0" stop-color="#c2437a" stop-opacity=".44"/><stop offset=".72" stop-color="#c2437a" stop-opacity=".26"/><stop offset="1" stop-color="#c2437a" stop-opacity="0"/></radialGradient>`,
  `<radialGradient id="lumpHi" cx=".42" cy=".38" r=".7" fx=".36" fy=".3"><stop offset="0" stop-color="#fcdde9"/><stop offset=".6" stop-color="#f6c2d6"/><stop offset="1" stop-color="#efb0c8"/></radialGradient>`,
  `<radialGradient id="lumpMid" cx=".42" cy=".38" r=".7" fx=".36" fy=".3"><stop offset="0" stop-color="#f9d2e1"/><stop offset=".6" stop-color="#f2b5cb"/><stop offset="1" stop-color="#eaa2bd"/></radialGradient>`,
  `<radialGradient id="lumpLo" cx=".42" cy=".38" r=".66" fx=".36" fy=".28"><stop offset="0" stop-color="#f3bcd1"/><stop offset=".55" stop-color="#e999b7"/><stop offset="1" stop-color="#d97ea4"/></radialGradient>`,
  `<linearGradient id="chinShade" gradientUnits="userSpaceOnUse" x1="0" y1="236" x2="0" y2="285"><stop offset="0" stop-color="#c24a7a" stop-opacity="0"/><stop offset="1" stop-color="#bd4374" stop-opacity=".46"/></linearGradient>`,
  `<linearGradient id="crownLight" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="150"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  `<linearGradient id="cupSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f77fab"/><stop offset=".45" stop-color="#ea4c80"/><stop offset="1" stop-color="#c42e62"/></linearGradient>`,
  `<linearGradient id="cupRing" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#f3759f"/><stop offset=".6" stop-color="#e6467b"/><stop offset="1" stop-color="#cf3568"/></linearGradient>`,
  `<radialGradient id="cupCap" cx=".36" cy=".38" r=".72"><stop offset="0" stop-color="#fff6f9"/><stop offset=".5" stop-color="#f9cfdc"/><stop offset="1" stop-color="#ee9dbb"/></radialGradient>`,
  `<radialGradient id="screenFill" gradientUnits="userSpaceOnUse" cx="256" cy="336" r="150"><stop offset="0" stop-color="#4f1d33"/><stop offset=".6" stop-color="#45182c"/><stop offset="1" stop-color="#36101f"/></radialGradient>`,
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
  <ellipse cx="113.4" cy="219.5" rx="11" ry="34" fill="none" stroke="#ff9cbf" stroke-width="1.2" opacity=".55"/>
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
<path d="${SCREEN}" fill="none" stroke="#b5386a" stroke-width="18" opacity=".42" filter="url(#soft3c)"/>
<path d="${SCREEN}" fill="#e84a74" stroke="#e84a74" stroke-width="9" stroke-linejoin="miter"/>
<path d="${SCREEN}" fill="url(#screenFill)"/>
<g clip-path="url(#screenClip)">
  <path d="${SCREEN}" fill="none" stroke="#2a0611" stroke-width="9" opacity=".85"/>
  <path d="${SCREEN}" fill="none" stroke="#2a0611" stroke-width="30" opacity=".35" filter="url(#soft6c)"/>
</g>
<path d="M329 286.5 Q359 286 369.5 305" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="5" stroke-linecap="round"/>
<path d="M152 301 Q159 289 177 285.5" fill="none" stroke="#ffa3c6" stroke-opacity=".16" stroke-width="5" stroke-linecap="round"/>`;

// ---------------------------------------------------------------- the body
const leftBoot = 'M206 401 C204 376 216 358 242 357.5 C268 358 280 376 278 401 Q278 409.5 269.5 409.5 L214.5 409.5 Q206 409.5 206 401 Z';
const leftSole = 'M203 412 L203 388 L221.5 388 L221.5 391.5 L236.5 391.5 L236.5 395 L281 395 L281 412 Z';
const leftSoleEdge = 'M203 388 L221.5 388 L221.5 391.5 L236.5 391.5 L236.5 395 L281 395';
const torso = 'M248 287 L316 287 C326 300 330 328 326 352 L238 352 C234 328 238 300 248 287 Z';
const base = svg(
  [
    headDefs,
    felt('bootFelt', { fuzz: 1, blur: 7, lift: 5, shadow: '#9c1a4a', shadowAlpha: 0.5, shine: 0.36, rim: 0.2, seed: 4, grain: 0.9, lite: 0.05, dark: 0.06 }),
    felt('bodyFelt', { fuzz: 1, blur: 7, lift: 4, shadow: '#a82356', shadowAlpha: 0.4, shine: 0.3, rim: 0.18, seed: 6, grain: 0.9, lite: 0.05, dark: 0.06 }),
    `<clipPath id="bootClip"><path d="${leftBoot}"/><path d="${leftBoot}" transform="${MIRROR}"/></clipPath>`,
    `<linearGradient id="bootFill" gradientUnits="userSpaceOnUse" x1="0" y1="358" x2="0" y2="409"><stop offset="0" stop-color="#f26b9b"/><stop offset=".55" stop-color="#e6457b"/><stop offset="1" stop-color="#cd3268"/></linearGradient>`,
    `<linearGradient id="bodyFill" gradientUnits="userSpaceOnUse" x1="0" y1="287" x2="0" y2="352"><stop offset="0" stop-color="#f390b3"/><stop offset="1" stop-color="#e66892"/></linearGradient>`,
  ].join('\n'),
  `
<g transform="${REF}">
  <g filter="url(#bodyFelt)"><path d="${torso}" fill="url(#bodyFill)"/></g>
  <g filter="url(#bootFelt)">
    <path d="${leftBoot}" fill="url(#bootFill)"/>
    <path d="${leftBoot}" transform="${MIRROR}" fill="url(#bootFill)"/>
    <g clip-path="url(#bootClip)">
      <path d="${leftSole}" fill="#d63a70"/>
      <path d="${leftSole}" transform="${MIRROR}" fill="#d63a70"/>
      <path d="${leftSoleEdge}" fill="none" stroke="#f78db3" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="${leftSoleEdge}" transform="${MIRROR}" fill="none" stroke="#f78db3" stroke-width="1.7" stroke-linejoin="round"/>
    </g>
  </g>
</g>
${headMarkup}
`,
);

// ---------------------------------------------------------------- the arms
// One chunky limb: a light-pink mitten end and a hot-pink cuff with a wavy
// edge, coming out from under the puff sleeve. Authored around its centre.
const ARM = 'M-5 -22 L5 -22 A22 22 0 0 1 5 22 L-5 22 A22 22 0 0 1 -5 -22 Z';
const CUFF = 'M-1 -30 Q-8 -22.5 -1.5 -15 Q-8.5 -7.5 -1.5 0 Q-8.5 7.5 -1.5 15 Q-8 22.5 -1 30 L40 30 L40 -30 Z';
const CUFF_EDGE = 'M-1 -30 Q-8 -22.5 -1.5 -15 Q-8.5 -7.5 -1.5 0 Q-8.5 7.5 -1.5 15 Q-8 22.5 -1 30';
const idle = svg(
  [
    felt('armFelt', { fuzz: 1, blur: 6, lift: 4.5, shadow: '#a41d50', shadowAlpha: 0.45, shine: 0.38, rim: 0.2, seed: 8, grain: 0.9, lite: 0.05, dark: 0.06 }),
    blurFilter('armSoft', 2.2),
    `<clipPath id="armClip"><path d="${ARM}"/></clipPath>`,
    `<radialGradient id="mitten" cx=".3" cy=".32" r=".8"><stop offset="0" stop-color="#fbd2e1"/><stop offset=".55" stop-color="#f4aac4"/><stop offset="1" stop-color="#e88bae"/></radialGradient>`,
    `<linearGradient id="cuffFill" gradientUnits="userSpaceOnUse" x1="0" y1="-22" x2="0" y2="22"><stop offset="0" stop-color="#f26c9c"/><stop offset=".5" stop-color="#e4437a"/><stop offset="1" stop-color="#c92f67"/></linearGradient>`,
  ].join('\n'),
  `
<g transform="${REF}">
  <g id="arm" filter="url(#armFelt)"><g transform="translate(198.5 330) rotate(-14)">
    <path d="${ARM}" fill="url(#mitten)"/>
    <g clip-path="url(#armClip)">
      <path d="${CUFF}" fill="url(#cuffFill)"/>
      <path d="${CUFF_EDGE}" fill="none" stroke="#fa9abd" stroke-width="1.5" opacity=".65"/>
    </g>
    <ellipse cx="-15" cy="-10" rx="7" ry="4.5" fill="#fff" opacity=".35" filter="url(#armSoft)"/>
  </g></g>
  <use href="#arm" xlink:href="#arm" transform="${MIRROR}"/>
</g>
`,
);

// ---------------------------------------------------------------- the dress
const scallopHem = (x0, x1, y, depth, count) => {
  const w = (x1 - x0) / count;
  let d = '';
  for (let k = 0; k < count; k += 1) d += ` Q${n(x1 - k * w - w / 2)} ${n(y + depth)} ${n(x1 - (k + 1) * w)} ${y}`;
  return d;
};
const lowerTier = `M238 319 L326 319 C341 332 351 344 355.5 354${scallopHem(208.5, 355.5, 354, 7, 8)} C213 344 223 332 238 319 Z`;
const petticoat = `M238 318 L326 318 C342 332 354 348 359 362${scallopHem(205, 359, 362, 8, 12)} C210 348 222 332 238 318 Z`;
const lacePoints = Array.from({ length: 12 }, (_, k) => 359 - k * 12.83 - 6.42);
const overLeft = 'M241 319 Q262 322 281 323 L281 327.5 C277 335 268 341 257 344 Q249 350.5 238 346.5 Q227 352 216 346.5 Q209.5 347 209 343 C214 334 227 325 241 319 Z';
const overLeftTrim = 'M281 327.5 C277 335 268 341 257 344 Q249 350.5 238 346.5 Q227 352 216 346.5 Q209.5 347 209 343';
const bodice = 'M247 285 L317 285 L324 320.5 L240 320.5 Z';
const lapel = 'M249 285.5 C254 297 263 305 274.5 310.5 L277.5 304.5 C268.5 300.5 262 293.5 259 285.5 Z';
const sleeveRuffle = 'M211 295 Q206.5 300.5 211 305 Q207.5 310.5 213.5 313.5 Q212.5 319.5 219 320 Q220.5 325.5 226.5 323.5 Q230 328 235.5 323 L237 317.5 C226 317 217 309 216 296.5 Z';
const bowLoop = 'M282 321.5 C276.5 313 263.5 312 262.5 319.5 C261.5 327.5 276 329 282 321.5 Z';
const bowTail = 'M280.5 323.5 L275.5 335.5 L280.5 333.5 L282 324.5 Z';
const dress = svg(
  [
    `<filter id="cloth" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.4" flood-color="#2b2760" flood-opacity=".28"/></filter>`,
    blurFilter('sheen', 1.3),
    blurFilter('sheenSoft', 2.4),
    `<linearGradient id="satin" gradientUnits="userSpaceOnUse" x1="0" y1="286" x2="0" y2="356"><stop offset="0" stop-color="#b4d3fb"/><stop offset=".45" stop-color="#7ca9ef"/><stop offset="1" stop-color="#4c79d2"/></linearGradient>`,
    `<linearGradient id="satinSide" gradientUnits="userSpaceOnUse" x1="205" y1="0" x2="282" y2="0"><stop offset="0" stop-color="#3f68c4" stop-opacity=".55"/><stop offset=".5" stop-color="#3f68c4" stop-opacity="0"/></linearGradient>`,
    `<linearGradient id="satinDeep" gradientUnits="userSpaceOnUse" x1="0" y1="325" x2="0" y2="360"><stop offset="0" stop-color="#8db4f2"/><stop offset="1" stop-color="#4670cc"/></linearGradient>`,
    `<radialGradient id="puff" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#e3efff"/><stop offset=".38" stop-color="#9cc0f6"/><stop offset=".8" stop-color="#638fe0"/><stop offset="1" stop-color="#4a74cc"/></radialGradient>`,
    `<linearGradient id="cream" gradientUnits="userSpaceOnUse" x1="0" y1="318" x2="0" y2="370"><stop offset="0" stop-color="#fff7e6"/><stop offset=".6" stop-color="#f6e2bd"/><stop offset="1" stop-color="#e5c592"/></linearGradient>`,
    `<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="296" x2="0" y2="330"><stop offset="0" stop-color="#fff2b8"/><stop offset=".45" stop-color="#f6cd57"/><stop offset="1" stop-color="#d4951f"/></linearGradient>`,
    `<linearGradient id="sapphire" gradientUnits="userSpaceOnUse" x1="0" y1="294" x2="0" y2="316"><stop offset="0" stop-color="#6f9dff"/><stop offset=".5" stop-color="#3461dc"/><stop offset="1" stop-color="#1c3896"/></linearGradient>`,
    `<linearGradient id="ribbon" gradientUnits="userSpaceOnUse" x1="0" y1="313" x2="0" y2="335"><stop offset="0" stop-color="#bcd7ff"/><stop offset=".55" stop-color="#7ea8ee"/><stop offset="1" stop-color="#5482d8"/></linearGradient>`,
  ].join('\n'),
  `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${petticoat}" fill="url(#cream)"/>
  <path d="${lowerTier}" fill="url(#satinDeep)"/>
  <path d="M216 349 Q282 341 348 349" fill="none" stroke="#fff" stroke-width="1.8" opacity=".4" filter="url(#sheen)"/>
  ${lacePoints.map((x) => `<circle cx="${n(x)}" cy="363" r="1.3" fill="#dcb987" opacity=".85"/>`).join('')}
  <g id="panel">
    <path d="${overLeft}" fill="url(#satin)"/>
    <path d="${overLeft}" fill="url(#satinSide)"/>
    <path d="M262 326 C255 335 246 341 236 345" fill="none" stroke="#f4f9ff" stroke-width="3.2" stroke-linecap="round" opacity=".75" filter="url(#sheen)"/>
    <path d="M236 324 C228 331 221 338 217 345" fill="none" stroke="#e8f2ff" stroke-width="2.4" stroke-linecap="round" opacity=".5" filter="url(#sheen)"/>
    <path d="${overLeftTrim}" fill="none" stroke="#a5711a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${overLeftTrim}" fill="none" stroke="url(#gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <use href="#panel" xlink:href="#panel" transform="${MIRROR}"/>
  <path d="${bodice}" fill="url(#satin)"/>
  <path d="M256 292 C254 301 255 309 259 316" fill="none" stroke="#f4f9ff" stroke-width="3" stroke-linecap="round" opacity=".6" filter="url(#sheenSoft)"/>
  <path d="M309 292 C311 301 310 309 306 316" fill="none" stroke="#f4f9ff" stroke-width="2.2" stroke-linecap="round" opacity=".4" filter="url(#sheenSoft)"/>
  <g id="lapel">
    <path d="${lapel}" fill="url(#cream)" stroke="#c99a3e" stroke-width=".9" stroke-linejoin="round"/>
  </g>
  <use href="#lapel" xlink:href="#lapel" transform="${MIRROR}"/>
  <path d="M240.5 320.5 Q282 325.5 323.5 320.5" fill="none" stroke="#a5711a" stroke-width="3.8" stroke-linecap="round"/>
  <path d="M240.5 320.5 Q282 325.5 323.5 320.5" fill="none" stroke="url(#gold)" stroke-width="2.4" stroke-linecap="round"/>
  <g id="sleeve">
    <circle cx="231" cy="302" r="20" fill="url(#puff)"/>
    <path d="M220 292 Q226.5 285 236.5 286.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85" filter="url(#sheen)"/>
    <path d="M241.5 292 Q247.5 301 243.5 312" fill="none" stroke="#4a74cc" stroke-width="1.7" stroke-linecap="round" opacity=".55"/>
    <path d="M229 284 Q236 295 232 307" fill="none" stroke="#4a74cc" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>
    <path d="M232 296 Q238 302 236 312" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".45" filter="url(#sheen)"/>
    <path d="${sleeveRuffle}" fill="url(#cream)" stroke="#c99a3e" stroke-width=".8" stroke-linejoin="round"/>
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  <g id="bowHalf">
    <path d="${bowTail}" fill="url(#ribbon)" stroke="#3e66bd" stroke-width=".8" stroke-linejoin="round"/>
    <path d="${bowLoop}" fill="url(#ribbon)" stroke="#3e66bd" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M270 318 Q273.5 316.5 277 318.5" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
  </g>
  <use href="#bowHalf" xlink:href="#bowHalf" transform="${MIRROR}"/>
  <ellipse cx="282" cy="321.5" rx="3.8" ry="4.2" fill="#6f9be6" stroke="#3e66bd" stroke-width=".9"/>
  <path d="${heartPath(282, 305, 26, 22)}" fill="none" stroke="#a5711a" stroke-width="5.4" stroke-linejoin="round"/>
  <path d="${heartPath(282, 305, 26, 22)}" fill="url(#sapphire)" stroke="url(#gold)" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="${heartPath(282, 302.8, 13, 10)}" fill="#8fb4ff" opacity=".55"/>
  ${sparkle(276.5, 300.5, 2.8)}
</g>
`,
);

// ---------------------------------------------------------------- the tiara
const tiaraGold = [
  'M211 132 Q282 116.5 353 132',
  'M263 97 C253 85 237 86.5 233 102.5',
  'M226 114.5 C215 112 208 119 211 129.5',
  'M211 132 C204 133 201.5 126 206 123.5 C210 121.5 212.5 125.5 209 127',
];
const goldStrokes = (width, paint) =>
  `<g fill="none" stroke="${paint}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${tiaraGold
    .map((d) => `<path d="${d}"/><path d="${d}" transform="${MIRROR}"/>`)
    .join('')}</g>`;
const gem = (cx, cy, w, h, fill, facet) => `
  <path d="${heartPath(cx, cy, w, h)}" fill="none" stroke="#a66b12" stroke-width="${n(w * 0.17)}" stroke-linejoin="round"/>
  <path d="${heartPath(cx, cy, w, h)}" fill="url(#${fill})" stroke="url(#gold)" stroke-width="${n(w * 0.1)}" stroke-linejoin="round"/>
  <path d="${heartPath(cx, cy - h * 0.06, w * 0.56, h * 0.5)}" fill="url(#${facet})" opacity=".8"/>
  <path d="M${n(cx)} ${n(cy + h * 0.44)} L${n(cx)} ${n(cy - h * 0.2)} M${n(cx - w * 0.42)} ${n(cy - h * 0.12)} L${n(cx)} ${n(cy + h * 0.08)} L${n(cx + w * 0.42)} ${n(cy - h * 0.12)}" fill="none" stroke="#fff" stroke-width="${n(w * 0.025)}" opacity=".35"/>
  ${sparkle(cx - w * 0.22, cy - h * 0.2, w * 0.11)}`;
const pearl = (cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#pearl)" stroke="#b39aaa" stroke-width=".5"/><circle cx="${n(cx - r * 0.35)}" cy="${n(cy - r * 0.38)}" r="${n(r * 0.3)}" fill="#fff"/>`;
const tiara = svg(
  [
    `<filter id="lift" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#9a2b5a" flood-opacity=".38"/></filter>`,
    `<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="72" x2="0" y2="134"><stop offset="0" stop-color="#fff9d6"/><stop offset=".35" stop-color="#fde474"/><stop offset=".72" stop-color="#f3c444"/><stop offset="1" stop-color="#d69e26"/></linearGradient>`,
    `<linearGradient id="ruby" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#ff9fd3"/><stop offset=".5" stop-color="#f2479e"/><stop offset="1" stop-color="#c3227a"/></linearGradient>`,
    `<linearGradient id="rubyFacet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd2ea"/><stop offset="1" stop-color="#ff7cc0"/></linearGradient>`,
    `<linearGradient id="blush" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb8dc"/><stop offset="1" stop-color="#f56bb0"/></linearGradient>`,
    `<linearGradient id="blushFacet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6f3"/><stop offset="1" stop-color="#ff9fd0"/></linearGradient>`,
    `<radialGradient id="pearl" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f5ebf0"/><stop offset="1" stop-color="#cdb7c6"/></radialGradient>`,
  ].join('\n'),
  `
<g transform="${REF}" filter="url(#lift)">
  ${goldStrokes(5.4, '#b07a18')}
  ${goldStrokes(3.5, 'url(#gold)')}
  <path d="M230 127 Q282 114.5 334 127" fill="none" stroke="#fff8d2" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>
  ${pearl(219, 128, 5.2)}${pearl(345, 128, 5.2)}${pearl(252, 121, 5.8)}${pearl(312, 121, 5.8)}${pearl(282, 125.5, 6.2)}
  ${gem(234.5, 115.5, 21, 19.5, 'ruby', 'rubyFacet')}
  ${gem(329.5, 115.5, 21, 19.5, 'ruby', 'rubyFacet')}
  ${gem(282, 78.5, 18.5, 16, 'blush', 'blushFacet')}
  ${gem(282, 100.5, 43, 38, 'ruby', 'rubyFacet')}
</g>
`,
);

write('base.svg', base);
write('poses/idle.svg', idle);
write('outfits/blue-princess.svg', dress);
write('accessories/hat-tiara.svg', tiara);
console.log('plush art written');
