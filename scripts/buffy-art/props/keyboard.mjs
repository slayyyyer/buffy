// Her keyboard: a chunky felt slab in the plum of her screen, with pink piping,
// stitches along its front and fat keycaps, lying across her lap. Both typing
// poses draw it exactly alike, so only her hands move when they swap.
import { felt } from '../lib/felt.mjs';
import { n, roundPoly, stops } from '../lib/svg.mjs';

// The slab: its top face from the far edge to the near one, its front, the
// piping round the top, the stitches along the front, and the tint it shades with.
const slab = { top: ['#74304f', '#4f1d33'], front: '#41142a', piping: '#ea4c80', stitch: '#c9447a', shade: '#1d050f' };
// Each kind of keycap: its face, far edge to near one, and its side. Then the
// tint they shade with, and the heart on the space bar.
const caps = {
  cream: { face: ['#fffaf0', '#fbe6d3'], side: '#d9ab92' },
  pink: { face: ['#ffb4cf', '#f3719f'], side: '#bf3a6d' },
  gold: { face: ['#fff0b4', '#f5c94f'], side: '#c8901f' },
};
const capShade = '#a3466b';
const heartFill = '#fff8fb';

// The top face is a trapezoid, wider towards the viewer and big enough to hide
// the hem of her skirt, and the ends of her dress's gold trim, which curl up
// at its far corners. on(u, v) is a point of it on the canvas: u across from
// its left side, v down from its far edge.
const FAR = { y: 494, left: 154, right: 358 };
const NEAR = { y: 549, left: 146, right: 366 };
const THICK = 11;
const on = (u, v) => {
  const left = FAR.left + (NEAR.left - FAR.left) * v;
  const right = FAR.right + (NEAR.right - FAR.right) * v;
  return [left + (right - left) * u, FAR.y + (NEAR.y - FAR.y) * v];
};
const quad = (u0, v0, u1, v1) => [on(u0, v0), on(u1, v0), on(u1, v1), on(u0, v1)];
const body = [on(0, 0), on(1, 0), on(1, 1), [NEAR.right, NEAR.y + THICK], [NEAR.left, NEAR.y + THICK], on(0, 1)];

// The top face, just inside its edge: what a shadow cast on the keys is trimmed to.
export const TOP = roundPoly(quad(0.008, 0.02, 0.992, 0.99), 11);

// Each row of keys: where it runs down the face, and each key's width and kind.
const ROWS = [
  { from: 0.13, to: 0.33, keys: [[1, 'cream'], [1, 'cream'], [1, 'cream'], [1, 'pink'], [1, 'cream'], [1, 'cream'], [1, 'gold']] },
  { from: 0.4, to: 0.6, keys: [[1.4, 'pink'], [1, 'cream'], [1, 'cream'], [1, 'cream'], [1, 'cream'], [1.4, 'pink']] },
  { from: 0.67, to: 0.87, keys: [[1, 'gold'], [1, 'cream'], [3.2, 'pink'], [1, 'cream'], [1, 'cream']] },
];
const [SIDE, GAP, LIP] = [0.05, 0.022, 2.8];
const keys = ROWS.flatMap(({ from, to, keys: row }) => {
  const unit = (1 - 2 * SIDE - GAP * (row.length - 1)) / row.reduce((sum, [width]) => sum + width, 0);
  let u = SIDE;
  return row.map(([width, kind]) => {
    const face = quad(u, from, u + width * unit, to);
    u += width * unit + GAP;
    return { kind, face };
  });
});
const key = ({ kind, face }) =>
  `    <path d="${roundPoly(face.map(([x, y]) => [x, y + LIP]), 5)}" fill="${caps[kind].side}"/><path d="${roundPoly(face, 5)}" fill="url(#keyboard-${kind})"/>`;

// A pixel heart on the space bar, in cells of 2 canvas units (her face's are 4.5).
const HEART = ['.#.#.', '#####', '.###.', '..#..'];
const CELL = 2;
const [heartX, heartY] = [256 - (5 * CELL) / 2, FAR.y + (NEAR.y - FAR.y) * 0.77 - 2 * CELL];
const heart = HEART.flatMap((row, j) => [...row].map((cell, i) => {
  const [x, y] = [n(heartX + i * CELL), n(heartY + j * CELL)];
  return cell === '#' ? `M${x} ${y} H${n(x + CELL)} V${n(y + CELL)} H${x} Z` : '';
})).join('');

export default `<defs>
${felt('keyboard-slab', { fuzz: 1.2, freq: 0.5, blur: 4.5, lift: 3.4, shadow: slab.shade, shadowAlpha: 0.5, shine: 0.22, rim: 0.3, seed: 12, grain: 0.7, lite: 0.05, dark: 0.05 })}
${felt('keyboard-keys', { fuzz: 0.8, freq: 0.5, blur: 2.6, lift: 2.1, shadow: capShade, shadowAlpha: 0.4, shine: 0.6, rim: 0.2, seed: 5, grain: 0.7, lite: 0.04, dark: 0.04 })}
<linearGradient id="keyboard-top" gradientUnits="userSpaceOnUse" x1="0" y1="${FAR.y}" x2="0" y2="${NEAR.y}">${stops('0 1', slab.top)}</linearGradient>
${Object.entries(caps).map(([kind, { face }]) => `<linearGradient id="keyboard-${kind}" x1="0" y1="0" x2="0" y2="1">${stops('0 1', face)}</linearGradient>`).join('\n')}
</defs>
<g id="keyboard">
  <g filter="url(#keyboard-slab)">
    <path d="${roundPoly(body, 12)}" fill="${slab.front}"/>
    <path d="${roundPoly(quad(0, 0, 1, 1), 12)}" fill="url(#keyboard-top)"/>
    <path d="${roundPoly(quad(0.016, 0.05, 0.984, 0.965), 9)}" fill="none" stroke="${slab.piping}" stroke-width="2.4"/>
    <path d="M${NEAR.left + 14} ${NEAR.y + THICK / 2 + 1} H${NEAR.right - 14}" fill="none" stroke="${slab.stitch}" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 6"/>
  </g>
  <g filter="url(#keyboard-keys)">
${keys.map(key).join('\n')}
  </g>
  <path d="${heart}" fill="${heartFill}"/>
</g>`;
