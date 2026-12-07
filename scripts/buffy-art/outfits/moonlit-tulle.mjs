// The moonlit tulle gown: a midnight satin skirt under three tiers of
// midnight tulle, each shorter than the one under it and edged in light where
// it ends, so the gown pales where they lie over each other, up towards her
// waist; tiny gold moons drift over the tulle with a twinkle here and there;
// a midnight bodice with a tiny gold moon at its heart and a gold waistband;
// and puffed tulle sleeves.
import { clothFilters, down, gown, puffShade, puffSleeve, scallopHem, sheen, sides, waistband } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, pt, sparkle, svg } from '../lib/svg.mjs';

const WAIST = 318;
const HEM = 390;
const HALF = 100;
const satin = gown({ top: WAIST, waist: 42, hem: HEM, half: HALF });
// The tiers of tulle, from the longest up, each to a scalloped hem.
const TIERS = [
  { hem: 389, half: 101, count: 16 },
  { hem: 373, half: 90, count: 13 },
  { hem: 358, half: 80, count: 10 },
].map(({ hem, half, count }) => {
  const edge = (x0, x1, y) => scallopHem(x0, x1, y, 3, count);
  return { outline: gown({ top: WAIST, waist: 42, hem, half, hemEdge: edge }), rim: `M${C + half} ${hem}${edge(C - half, C + half, hem)}` };
});
const bodice = `M247 285 L317 285 L321 ${WAIST} L243 ${WAIST} Z`;
const band = waistband(WAIST, { half: 40, above: 3, below: 3, flare: 0.6 });

// A crescent moon `r` round at (x, y), opening towards `deg` (clockwise from
// +x): its circle less one as big, set .6 of `r` towards the opening.
function moon(x, y, r, deg) {
  const a = (deg * Math.PI) / 180;
  const horn = Math.acos(0.3);
  const at = (t) => [x + r * Math.cos(a + t), y + r * Math.sin(a + t)];
  return `M${pt(at(-horn))} A${n(r)} ${n(r)} 0 1 0 ${pt(at(horn))} A${n(r)} ${n(r)} 0 0 1 ${pt(at(-horn))} Z`;
}
// The tiny gold moons on the tulle, [x, y, r, deg], and the twinkles between
// them, [x, y, r].
const MOONS = [[258, 330, 3.4, -50], [306, 337, 3, -130], [236, 350, 3.2, -30], [282, 352, 2.8, -70], [330, 352, 3.4, -150], [222, 370, 3, -40], [262, 371, 3.6, -60], [304, 368, 3, -120], [344, 375, 3.2, -140], [242, 386, 2.6, -40], [287, 385, 3, -90], [326, 388, 2.6, -130]];
const TWINKLES = [[278, 334, 1.8], [250, 360, 1.6], [318, 358, 1.8], [284, 372, 1.6], [214, 381, 1.6], [352, 383, 1.8]];
const moons = MOONS.map((m) => moon(...m)).join(' ');
// The tiny moon at the bodice's heart.
const heart = moon(C, 304, 4.6, -40);

export default function draw() {
  return svg(
    [
      clothFilters('#1c1640', 0.3),
      down('midnight', WAIST, HEM + 2, '0 .5 1', ['#463b88', '#30296b', '#221c50']),
      sides('nightSides', '#120f30', 196, 0.32),
      down('bodiceNight', 286, WAIST, '0 1', ['#554b9b', '#3a317a']),
      down('gold', WAIST - 4, WAIST + 7, '0 .5 1', ['#fff3c4', '#f4d182', '#cf9a3c']),
      down('moonGold', 326, HEM, '0 1', ['#fff3c8', '#ecbd5e']),
      puffShade('puff', '0 .4 .8 1', ['#d4cdf7', '#8d83d1', '#5a50a3', '#3c3381']),
      // The moons on the tulle, drawn three times: a glow, a shadow, the gold.
      `<path id="moons" d="${moons}"/>`,
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${satin}" fill="url(#midnight)"/>
  <path d="${satin}" fill="url(#nightSides)"/>
  ${TIERS.map(({ outline, rim }) => [
    `<path d="${outline}" fill="#aaa0ea" opacity=".16"/>`,
    sheen(rim, { width: 2.4, opacity: 0.45, soft: true, color: '#e4e0ff' }),
    `<path d="${rim}" fill="none" stroke="#d6d1fb" stroke-width=".9" stroke-linejoin="round" opacity=".75"/>`,
  ].join('\n  ')).join('\n  ')}
  ${sheen(`M262 328 C255 346 248 364 243 ${HEM - 8}`, { width: 3.6, opacity: 0.35, soft: true, color: '#efedff' })}
  <use href="#moons" xlink:href="#moons" fill="#ffe9a8" opacity=".5" filter="url(#sheenSoft)"/>
  <use href="#moons" xlink:href="#moons" fill="#8a5c18" opacity=".5" transform="translate(.3 .6)"/>
  <use href="#moons" xlink:href="#moons" fill="url(#moonGold)"/>
  ${TWINKLES.map(([x, y, r]) => sparkle(x, y, r, '#fff1c2', 0.9)).join('\n  ')}
  <path d="${bodice}" fill="url(#bodiceNight)"/>
  <path d="${bodice}" fill="url(#nightSides)"/>
  <path d="${bodice}" fill="#aaa0ea" opacity=".16"/>
  ${sheen('M259 293 C256 300 256 306 259 312', { width: 3, opacity: 0.6, soft: true, color: '#efedff' })}
  <path d="${heart}" fill="#8a5c18" opacity=".5" transform="translate(.3 .6)"/>
  <path d="${heart}" fill="#f4d182"/>
  <path d="${band}" fill="url(#gold)" stroke="#b5832a" stroke-width=".5"/>
  ${sheen(`M249 ${WAIST - 0.5} Q${C} ${WAIST + 3} 315 ${WAIST - 0.5}`, { width: 1.4, opacity: 0.7 })}
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#3b3378', shine: 0.75, cuff: { bumps: 8, depth: 2.2, fill: '#c3bcf1', edge: '#9a91d9' } }).join('\n    ')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
</g>
`,
  );
}
