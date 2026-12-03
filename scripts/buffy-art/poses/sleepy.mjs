// Sleepy: her arms hang limp at her sides, the mittens drooping low beside her
// skirt, both under the outfit's sleeves like idle's. Three felt z's drift up
// off the top right of her head, out against the background.
import { arm } from '../lib/arms.mjs';
import { felt } from '../lib/felt.mjs';
import { FLIP, flip } from '../lib/geometry.mjs';
import { rim } from '../lib/palette.mjs';
import { n, svg } from '../lib/svg.mjs';

const left = arm({ shoulder: { x: 180, y: 463 }, hand: { x: 148, y: 510 }, seed: 8, id: 'arm' });

// Each z by its middle and its size, smallest last, rising to her upper right.
const ZS = [
  { x: 448, y: 206, size: 22 },
  { x: 474, y: 178, size: 17 },
  { x: 494, y: 156, size: 12 },
];
const z = ({ x, y, size }) => {
  const s = size / 2;
  return `M${n(x - s)} ${n(y - s)} L${n(x + s)} ${n(y - s)} L${n(x - s)} ${n(y + s)} L${n(x + s)} ${n(y + s)}`;
};
const zzz = `<defs>${felt('zzzFelt', { fuzz: 0.8, freq: 0.8, blur: 1.6, lift: 1.2, shadow: rim.shade, shadowAlpha: 0.45, shine: 0.5, rim: 0.15, seed: 6, grain: 0.9, lite: 0.05, dark: 0.05, margin: 0.3 })}</defs>
<g id="zzz" filter="url(#zzzFelt)" fill="none" stroke="${rim.fill[1]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
${ZS.map((one) => `  <path d="${z(one)}"/>`).join('\n')}
</g>`;

export default {
  back: () => svg('', `\n${left.markup}\n<use href="#arm" xlink:href="#arm" transform="${FLIP}"/>\n${zzz}\n`),
  mittens: [left.mitten, flip(left.mitten)],
};
