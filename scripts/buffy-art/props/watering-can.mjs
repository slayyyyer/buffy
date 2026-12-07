// Her watering can: a round sky-blue felt can with gold trim and a heart on its
// side, tipped so that felt drops fall from the gold rose on its spout.
import { felt } from '../lib/felt.mjs';
import { heartPath, n, stops } from '../lib/svg.mjs';

// The can, top to bottom, its darker inside and handles, its heart and the tint
// it shades with; the gold trim and its shadow line; the water, and its tint.
const can = { fill: ['#c6ecff', '#79c4ee'], inside: '#3f86b9', handle: '#69b4e0', heart: ['#ff9dc1', '#ec5a91'], shade: '#2a6a9f' };
const gold = { fill: ['#fff2b8', '#f6cd57', '#d4951f'], line: '#a5711a' };
const water = { fill: ['#e4f7ff', '#8fd4f6'], shade: '#3b8cc4' };

// Drawn round the middle of the can's body, then tipped and moved to where she
// holds it.
const AT = { x: 405, y: 486, turn: 20 };
const body = 'M-27 -22 Q-27 -26 -22 -26 L22 -26 Q27 -26 27 -22 L32 16 Q33 28 22 28 L-22 28 Q-33 28 -32 16 Z';
const spout = 'M26 20 C44 14 50 -6 66 -23 L57 -30 C46 -14 40 -4 26 0 Z';
const rose = 'M74 -20 Q78 -25 72 -29 L58 -38 Q52 -41 49 -36 Q48 -33 51 -30 L67 -19 Q71 -16 74 -20 Z';
const handles = ['M-25 -20 C-60 -28 -64 26 -30 22', 'M-18 -25 C-16 -48 16 -48 18 -25'];
const bands = ['M-26.5 -19 Q0 -13 26.5 -19', 'M-31 20 Q0 27 31 20'];

// The drops, on the canvas: where each is, and how big. They fall from the
// rose onto her sprout.
const DROPS = [[480, 503, 4.6], [474, 517, 5.2], [482, 530, 5], [473, 544, 5.4]];
const drop = ([x, y, r]) => `M${n(x)} ${n(y - 1.7 * r)} C${n(x + 0.5 * r)} ${n(y - 0.9 * r)} ${n(x + r)} ${n(y - 0.4 * r)} ${n(x + r)} ${n(y + 0.15 * r)} A${r} ${r} 0 0 1 ${n(x - r)} ${n(y + 0.15 * r)} C${n(x - r)} ${n(y - 0.4 * r)} ${n(x - 0.5 * r)} ${n(y - 0.9 * r)} ${n(x)} ${n(y - 1.7 * r)} Z`;

export default `<defs>
${felt('can-felt', { fuzz: 1.2, freq: 0.5, blur: 6, lift: 4.5, shadow: can.shade, shadowAlpha: 0.45, shine: 0.5, rim: 0.26, seed: 13, grain: 0.7, lite: 0.05, dark: 0.03, margin: 0.15 })}
${felt('can-rose', { fuzz: 0.8, freq: 0.5, blur: 2.6, lift: 2, shadow: gold.line, shadowAlpha: 0.5, shine: 0.5, rim: 0.3, seed: 3, grain: 0.7, lite: 0.05, dark: 0.03, margin: 0.2 })}
${felt('can-water', { fuzz: 0.6, freq: 0.6, blur: 2.4, lift: 2, shadow: water.shade, shadowAlpha: 0.55, shine: 0.6, rim: 0.4, seed: 4, grain: 0.8, lite: 0.03, dark: 0.02, margin: 0.2 })}
<linearGradient id="can-blue" gradientUnits="userSpaceOnUse" x1="0" y1="-26" x2="0" y2="28">${stops('0 1', can.fill)}</linearGradient>
<linearGradient id="can-gold" gradientUnits="userSpaceOnUse" x1="-30" y1="0" x2="30" y2="0">${stops('0 .45 1', gold.fill)}</linearGradient>
<linearGradient id="can-roseGold" x1="0" y1="0" x2="1" y2="1">${stops('0 .45 1', gold.fill)}</linearGradient>
<linearGradient id="can-heart" x1="0" y1="0" x2="0" y2="1">${stops('0 1', can.heart)}</linearGradient>
<linearGradient id="can-drop" x1="0" y1="0" x2="0" y2="1">${stops('0 1', water.fill)}</linearGradient>
</defs>
<g id="wateringCan" transform="translate(${AT.x} ${AT.y}) rotate(${AT.turn})">
  <g filter="url(#can-felt)">
    <g fill="none" stroke="${can.handle}" stroke-width="9" stroke-linecap="round">
${handles.map((d) => `      <path d="${d}"/>`).join('\n')}
    </g>
    <path d="${spout}" fill="url(#can-blue)"/>
    <path d="${body}" fill="url(#can-blue)"/>
  </g>
  <ellipse cx="0" cy="-24" rx="23" ry="4.2" fill="${can.inside}"/>
${bands.map((d) => `  <path d="${d}" fill="none" stroke="${gold.line}" stroke-width="4.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="url(#can-gold)" stroke-width="3" stroke-linecap="round"/>`).join('\n')}
  <path d="${heartPath(8, 3, 24, 21)}" fill="url(#can-heart)"/>
  <g id="rose" filter="url(#can-rose)"><path d="${rose}" fill="url(#can-roseGold)"/></g>
</g>
<g id="drops" filter="url(#can-water)" fill="url(#can-drop)">
${DROPS.map((one) => `  <path d="${drop(one)}"/>`).join('\n')}
</g>`;
