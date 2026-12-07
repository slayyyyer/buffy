// The pajamas: a long mint nightgown sprinkled with tiny stars and a crescent
// moon, with a cream collar and lace-trimmed yoke, puff sleeves with lace
// cuffs, and a lace hem; and fluffy cloud slippers over her boots.
import { clothFilters, down, footwear, puffShade, rimBand, scallopHem, sheen, sides, skirt, stitches, SHOULDER } from '../lib/cloth.mjs';
import { MIRROR, REF } from '../lib/geometry.mjs';
import { starPath, svg } from '../lib/svg.mjs';

const YOKE = 306;
const HEM = 370;
const gown = skirt({ top: YOKE, waist: 39, hem: HEM, flare: 41, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 4.5, 14) });
// The lace underskirt, peeping below the gown's hem.
const underskirt = skirt({ top: 350, waist: 66, hem: 375, flare: 10, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 3.4, 16) });
const hemStitch = 'M206 364 Q282 369.5 358 364';
const yoke = 'M247 285 L317 285 L321 308 L243 308 Z';
const collar = 'M282 287 C276 298 262 299.5 254.5 295 C250 292.5 250 287.5 252.5 285 L282 285 Z';
// Tiny stars across the gown, [x, y, size].
const STARS = [[262, 316, 3.2], [303, 318, 2.8], [247, 331, 2.6], [284, 329, 3.4], [321, 333, 2.8], [232, 348, 3], [266, 345, 2.6], [302, 349, 3.2], [337, 352, 2.6], [251, 361, 2.4], [318, 362, 2.4]];
const moon = 'M226 357 C220 354 219 346 224 341.5 C221.5 347 224 353.5 230 355.5 C229 356.8 227.6 357.3 226 357 Z';

// Cloud slippers: fluffy white, puffed like little clouds.
const PUFFS = [[220, 382, 11], [242, 377, 12.5], [264, 382, 11], [231, 396, 11], [254, 396, 11]];
const slippers = footwear('cloud', {
  upper: ['#ffffff', '#f4f6fb', '#dfe5f2'],
  shade: '#7d8bb5',
  sole: '#cfe9df',
  soleTop: 401,
  trim: PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#cloudPuff)"/>`).join(''),
  options: { fuzz: 2.2, freq: 0.6, shadowAlpha: 0.35 },
});

export default function draw() {
  return svg(
    [
      clothFilters('#2c5a4a', 0.26),
      slippers.defs,
      `<radialGradient id="cloudPuff" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f7f8fc"/><stop offset="1" stop-color="#e3e8f3"/></radialGradient>`,
      down('mint', 284, 372, '0 .5 1', ['#eafaf1', '#cdeedd', '#a9dbc3']),
      sides('mintSides', '#5fa688', 200, 0.4),
      puffShade('puff', '0 .4 .8 1', ['#f7fffb', '#d8f3e6', '#b3e0ca', '#96cdb3']),
      down('lace', 360, 376, '0 1', ['#fffefb', '#f2ece0']),
      down('pearl', 296, 314, '0 1', ['#ffffff', '#e6ddd0']),
    ].join('\n'),
    `
<g transform="${REF}">
  ${slippers.markup}
  <g filter="url(#cloth)">
    <path d="${underskirt}" fill="url(#lace)"/>
    <path d="${gown}" fill="url(#mint)"/>
    <path d="${gown}" fill="url(#mintSides)"/>
    ${sheen('M247 312 C238 326 230 341 225 358', { width: 3.4, opacity: 0.7 })}
    ${sheen('M300 314 C305 330 309 345 311 360', { width: 2.4, opacity: 0.4, soft: true })}
    ${stitches(hemStitch, '#fffdf6', { width: 1.2 })}
    <g fill="#fff6cf">${STARS.map(([x, y, r]) => `<path d="${starPath(x, y, r, { inset: 0.48, round: 0.5 })}"/>`).join('')}</g>
    <path d="${moon}" fill="#fff6cf"/>
    <path d="${yoke}" fill="url(#mint)"/>
    <path d="${yoke}" fill="url(#mintSides)"/>
    <path d="M243 307.5 Q282 311 321 307.5" fill="none" stroke="#fffdf7" stroke-width="3.2" stroke-linecap="round"/>
    ${stitches('M243.5 304.5 Q282 308 320.5 304.5', '#7fbfa2', { width: 0.9 })}
    <g id="collar">
      <path d="${collar}" fill="#fffef8" stroke="#a9cdb9" stroke-width=".9" stroke-linejoin="round"/>
    </g>
    <use href="#collar" xlink:href="#collar" transform="${MIRROR}"/>
    <circle cx="282" cy="300" r="2.3" fill="url(#pearl)" stroke="#bcd8c9" stroke-width=".5"/>
    <g id="sleeve">
      <circle cx="${SHOULDER.centre[0]}" cy="${SHOULDER.centre[1]}" r="${SHOULDER.r}" fill="url(#puff)"/>
      <path d="M229 284 Q236 295 232 307 M241.5 292 Q247.5 301 243.5 312" fill="none" stroke="#7fbfa2" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>
      ${sheen('M220 292 Q226.5 285 236.5 286.5', { width: 3, opacity: 0.85 })}
      <path d="${rimBand(SHOULDER.centre, { from: 66, to: 202, inner: 16, outer: 21, bumps: 6, depth: 1.8 })}" fill="#fffef8" stroke="#bcd8c9" stroke-width=".8" stroke-linejoin="round"/>
    </g>
    <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  </g>
</g>
`,
  );
}
