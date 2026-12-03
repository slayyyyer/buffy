// Her teacup: a round felt cup, rose pink under a scalloped cream top, with a
// gold rim and a heart, full of tea, and the steam curling off it.
import { felt } from '../lib/felt.mjs';
import { heartPath, n, stops } from '../lib/svg.mjs';

// The cup's rose and its cream, top to bottom, its heart, and the tint they
// shade with; the gold rim and its shadow line; the tea, lit side first; the
// steam, and the tint it shades with.
const cup = { rose: ['#f780ab', '#dd4b82'], cream: ['#fffaf0', '#fbe3cf'], heart: '#fff1f6', shade: '#8f2350' };
const gold = { fill: ['#fff2b8', '#f6cd57', '#d4951f'], line: '#a5711a' };
const tea = ['#e8a35f', '#b5652f'];
const steam = { fill: '#f9c9dc', shade: '#c8487f' };

// Drawn round the middle of its rim, RX by RY, and DEEP down to its foot, then
// moved to where she holds it.
const AT = { x: 410, y: 468 };
const [RX, RY, DEEP] = [38, 9.5, 52];
const bowl = `M${-RX} 0 C${-RX} ${n(DEEP * 0.5)} ${9 - RX} ${n(DEEP * 0.82)} ${19 - RX} ${n(DEEP * 0.93)} Q${24 - RX} ${DEEP} ${29 - RX} ${DEEP} L${RX - 29} ${DEEP} Q${RX - 24} ${DEEP} ${RX - 19} ${n(DEEP * 0.93)} C${RX - 9} ${n(DEEP * 0.82)} ${RX} ${n(DEEP * 0.5)} ${RX} 0 Z`;
const [SCALLOPS, SPAN] = [5, 2 * RX + 4];
const scallop = (k) => `Q${n(SPAN / 2 - ((k + 0.5) * SPAN) / SCALLOPS)} 27 ${n(SPAN / 2 - ((k + 1) * SPAN) / SCALLOPS)} 13`;
const icing = `M${-SPAN / 2} -2 L${SPAN / 2} -2 L${SPAN / 2} 13 ${Array.from({ length: SCALLOPS }, (_, k) => scallop(k)).join(' ')} Z`;
const handle = `M${RX - 5} 10 C${RX + 22} 4 ${RX + 22} 36 ${RX - 11} 35`;
const curls = ['M-12 -15 C-30 -26 8 -35 -10 -48', 'M10 -15 C-8 -28 29 -40 11 -55'];

export default `<defs>
${felt('teacup-felt', { fuzz: 1.2, freq: 0.5, blur: 6, lift: 4.5, shadow: cup.shade, shadowAlpha: 0.45, shine: 0.42, rim: 0.24, seed: 7, grain: 0.7, lite: 0.05, dark: 0.05, margin: 0.15 })}
${felt('teacup-steam', { fuzz: 1, freq: 0.6, blur: 2.2, lift: 1.8, shadow: steam.shade, shadowAlpha: 0.45, shine: 0.9, rim: 0.3, seed: 6, grain: 0.8, lite: 0.04, dark: 0.03, margin: 0.4 })}
<clipPath id="teacup-bowl"><path d="${bowl}"/></clipPath>
<linearGradient id="teacup-rose" x1="0" y1="0" x2="0" y2="1">${stops('0 1', cup.rose)}</linearGradient>
<linearGradient id="teacup-cream" x1="0" y1="0" x2="0" y2="1">${stops('0 1', cup.cream)}</linearGradient>
<linearGradient id="teacup-gold" x1="0" y1="0" x2="1" y2="0">${stops('0 .45 1', gold.fill)}</linearGradient>
<radialGradient id="teacup-tea" cx=".4" cy=".35" r=".8">${stops('0 1', tea)}</radialGradient>
</defs>
<g id="teacup" transform="translate(${AT.x} ${AT.y})">
  <g filter="url(#teacup-felt)">
    <path d="${handle}" fill="none" stroke="${cup.rose[1]}" stroke-width="10" stroke-linecap="round"/>
    <path d="${bowl}" fill="url(#teacup-rose)"/>
    <g clip-path="url(#teacup-bowl)"><path d="${icing}" fill="url(#teacup-cream)"/></g>
    <ellipse rx="${RX}" ry="${RY}" fill="${cup.cream[1]}"/>
  </g>
  <ellipse cy="1" rx="${RX - 5}" ry="${RY - 2.5}" fill="url(#teacup-tea)"/>
  <ellipse rx="${RX - 1}" ry="${RY - 0.5}" fill="none" stroke="${gold.line}" stroke-width="4"/>
  <ellipse rx="${RX - 1}" ry="${RY - 0.5}" fill="none" stroke="url(#teacup-gold)" stroke-width="2.6"/>
  <path d="${heartPath(6, 36, 15, 13)}" fill="${cup.heart}"/>
</g>
<g id="steam" transform="translate(${AT.x} ${AT.y})" filter="url(#teacup-steam)" fill="none" stroke="${steam.fill}" stroke-width="8" stroke-linecap="round">
${curls.map((d) => `  <path d="${d}"/>`).join('\n')}
</g>`;
