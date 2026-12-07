// The fairy dress: lilac satin, its skirt two layers of pointed petals over a
// deeper lavender underskirt, each petal veined down its middle; a lavender
// bodice with a pink flower between two leaves at its waist; flutter sleeves
// of lavender chiffon; and fairy sparkles across the petals.
import { clothFilters, down, frillShade, frillStrap, gown, scallopHem, sheen, sides } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { pt, sparkle, svg } from '../lib/svg.mjs';

const WAIST = 318;
const underskirt = gown({ top: WAIST, waist: 42, hem: 381, half: 88, hemEdge: (x0, x1, y) => scallopHem(x0, x1, y, 3, 14) });

// A point turned `deg` round a centre (clockwise, as y runs down the drawing).
function turn([x, y], [cx, cy], deg) {
  const a = (deg * Math.PI) / 180;
  const [dx, dy] = [x - cx, y - cy];
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
}
// A petal hanging from `base`, narrow there, widest a third of the way down
// and coming to a point `length` below, turned `tilt` degrees; and its vein.
function petal(base, width, length, tilt) {
  const [x, y] = base;
  const w = width / 2;
  const at = (dx, dy) => pt(turn([x + dx * w, y + dy * length], base, tilt));
  return {
    outline: `M${at(-0.3, 0)} C${at(-1.2, 0.2)} ${at(-1.1, 0.62)} ${at(0, 1)} C${at(1.1, 0.62)} ${at(1.2, 0.2)} ${at(0.3, 0)} Z`,
    vein: `M${at(0, 0.12)} Q${at(0.12, 0.45)} ${at(0, 0.8)}`,
  };
}
// A layer of `count` petals hanging from a line `spread` either side of her
// centre line at y, sagging `sag` at its middle, the outer ones turned out
// by `splay` degrees; drawn from her sides in, so the middle petal is on top.
function layer({ y, spread, sag, count, width, length, splay }) {
  const petals = Array.from({ length: count }, (_, k) => {
    const s = (2 * k) / (count - 1) - 1;
    return { s, ...petal([C + s * spread, y + sag * (1 - s * s)], width, length * (1 - 0.06 * s * s), -splay * s) };
  });
  return petals.sort((a, b) => Math.abs(b.s) - Math.abs(a.s));
}
const LOWER = layer({ y: 345, spread: 58, sag: 3, count: 9, width: 25, length: 41, splay: 30 });
const UPPER = layer({ y: WAIST + 1, spread: 33, sag: 1.5, count: 7, width: 22, length: 37, splay: 24 });
const outlines = (petals) => petals.map(({ outline }) => outline).join(' ');
const veins = (petals) => petals.map(({ vein }) => vein).join(' ');

const bodice = `M247 285 L317 285 L321 ${WAIST + 1} L243 ${WAIST + 1} Z`;
const band = `M242 ${WAIST - 3} Q${C} ${WAIST + 1} 322 ${WAIST - 3} L322.6 ${WAIST + 2.5} Q${C} ${WAIST + 6.5} 241.4 ${WAIST + 2.5} Z`;
// The flower at her waist: five pink petals round a gold heart, between two
// leaves.
const FLOWER = [C, WAIST];
const flowerPetals = Array.from({ length: 5 }, (_, k) => {
  const tip = turn([FLOWER[0], FLOWER[1] - 8.5], FLOWER, k * 72);
  const left = turn([FLOWER[0] - 4.6, FLOWER[1] - 5], FLOWER, k * 72);
  const right = turn([FLOWER[0] + 4.6, FLOWER[1] - 5], FLOWER, k * 72);
  return `M${pt(FLOWER)} Q${pt(left)} ${pt(tip)} Q${pt(right)} ${pt(FLOWER)} Z`;
}).join(' ');
const leaf = `M${C - 6} ${WAIST + 1} Q${C - 13} ${WAIST - 6} ${C - 21} ${WAIST} Q${C - 13} ${WAIST + 7} ${C - 6} ${WAIST + 1} Z`;
// Fairy sparkles over the petals: [x, y, size, colour].
const SPARKLES = [[236, 360, 2.8, '#fff'], [327, 357, 2.4, '#fff8d8'], [255, 377, 2.2, '#fff8d8'], [312, 380, 2.6, '#fff'], [212, 376, 2, '#fff'], [354, 373, 2.2, '#fff']];

export default function draw() {
  return svg(
    [
      clothFilters('#4b3170', 0.26),
      down('under', WAIST, 384, '0 1', ['#cfaeea', '#a57dcc']),
      sides('lilacSides', '#6e4a9b', 196, 0.4),
      down('lower', 345, 388, '0 .5 1', ['#e6cff6', '#cdaaee', '#b58ad9']),
      down('upper', WAIST, 356, '0 .6 1', ['#f6edfd', '#e8d4f8', '#d3b5f0']),
      down('bodiceLilac', 286, WAIST, '0 1', ['#eadaf8', '#cfb0ec']),
      down('band', WAIST - 3, WAIST + 6, '0 1', ['#b58ad9', '#916bb8']),
      frillShade('flutter', '0 .55 1', ['#fbf6ff', '#e6d2f6', '#c8a6e8']),
      `<radialGradient id="flowerFill" cx=".5" cy=".5" r=".6"><stop offset=".2" stop-color="#fde3ee"/><stop offset="1" stop-color="#f29cc1"/></radialGradient>`,
      down('leafFill', WAIST - 6, WAIST + 7, '0 1', ['#b2d89c', '#6f9f5c']),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${underskirt}" fill="url(#under)"/>
  <path d="${underskirt}" fill="url(#lilacSides)"/>
  ${LOWER.map(({ outline }) => `<path d="${outline}" fill="url(#lower)" stroke="#a983cf" stroke-width=".8" stroke-linejoin="round"/>`).join('\n  ')}
  <path d="${outlines(LOWER)}" fill="url(#lilacSides)"/>
  <path d="${veins(LOWER)}" fill="none" stroke="#f7efff" stroke-width=".9" stroke-linecap="round" opacity=".45"/>
  <path d="${outlines(UPPER)}" fill="#4b3170" opacity=".35" transform="translate(.4 2.2)" filter="url(#sheenSoft)"/>
  ${UPPER.map(({ outline }) => `<path d="${outline}" fill="url(#upper)" stroke="#b896dc" stroke-width=".8" stroke-linejoin="round"/>`).join('\n  ')}
  <path d="${outlines(UPPER)}" fill="url(#lilacSides)"/>
  <path d="${veins(UPPER)}" fill="none" stroke="#a983cf" stroke-width=".9" stroke-linecap="round" opacity=".4"/>
  ${SPARKLES.map(([x, y, r, color]) => sparkle(x, y, r, color, 0.95)).join('\n  ')}
  <path d="${bodice}" fill="url(#bodiceLilac)"/>
  <path d="${bodice}" fill="url(#lilacSides)"/>
  ${sheen('M258 291 C255 299 255 306 258 313', { width: 3, opacity: 0.75, soft: true })}
  <path d="${band}" fill="url(#band)"/>
  <g id="frill">
    ${frillStrap({
      fill: 'url(#flutter)',
      shade: '#6e4a9b',
      shine: 0.85,
      back: { edge: ['#c4a3e4', 0.8], folds: ['#ad88d3', 1.2, 0.5] },
      front: { edge: ['#d2b6ee', 0.7], folds: ['#b994dc', 1, 0.5] },
    }).join('\n    ')}
  </g>
  <use href="#frill" xlink:href="#frill" transform="${MIRROR}"/>
  <g id="leaf">
    <path d="${leaf}" fill="url(#leafFill)" stroke="#5d8a4c" stroke-width=".6"/>
    <path d="M${C - 7} ${WAIST + 1} Q${C - 13} ${WAIST - 0.5} ${C - 18.5} ${WAIST}" fill="none" stroke="#e7f4dc" stroke-width=".7" stroke-linecap="round" opacity=".8"/>
  </g>
  <use href="#leaf" xlink:href="#leaf" transform="${MIRROR}"/>
  <path d="${flowerPetals}" fill="url(#flowerFill)" stroke="#e07aa8" stroke-width=".7" stroke-linejoin="round"/>
  <circle cx="${FLOWER[0]}" cy="${FLOWER[1]}" r="2.6" fill="#f6cf5f" stroke="#d9a53a" stroke-width=".6"/>
</g>
`,
  );
}
