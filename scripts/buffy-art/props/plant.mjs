// Her potted sprout: a round terracotta pot of felt, two fat leaves and a tiny
// pink flower.
import { felt } from '../lib/felt.mjs';
import { heartPath, n, stops } from '../lib/svg.mjs';

// The pot's rim and body, top to bottom, its heart, and the tint it shades
// with; the soil; the leaves, outer side to stem, their veins and their shade;
// the flower's petals and its middle.
const pot = { rim: ['#f6b48f', '#e08a62'], body: ['#e5946c', '#c5653f'], heart: '#fff0e4', shade: '#7d2f18' };
const soil = '#6d3a2a';
const leaf = { fill: ['#b6e88f', '#62b85c'], vein: '#d8f7bd', stem: '#5aa653', shade: '#25703a' };
const flower = { petal: '#f0639a', middle: '#f8cf58', shade: '#a82458' };

// Drawn round the middle of the pot's rim, then moved to where it stands: on
// the ground beside her right boot, its base (48 below the middle of its rim)
// on the line her shadow lies on, y 630.4. The pot and its soil go first, and
// the sprout grows out of the soil.
const AT = { x: 465, y: 582.4 };
const body = 'M-27 6 L27 6 L21 41 Q20 48 12 48 L-12 48 Q-20 48 -21 41 Z';
const stem = 'M-0.5 -5 C-0.7 -18.2 2.6 -30.4 0 -44';
const leftLeaf = 'M-1 -13 C-8 -14 -33 -13 -33 -32 C-33 -38 -29 -39 -25 -38 C-10 -36 -1 -28 -1 -13 Z';
const rightLeaf = 'M1 -13 C6 -16 32 -18 30 -38 C29 -44 25 -44 21 -42 C8 -36 1 -27 1 -13 Z';
const petals = Array.from({ length: 5 }, (_, k) => {
  const turn = ((-90 + 72 * k) * Math.PI) / 180;
  return `<circle cx="${n(6.2 * Math.cos(turn))}" cy="${n(6.2 * Math.sin(turn))}" r="5.2"/>`;
}).join('');

export default `<defs>
${felt('plant-pot', { fuzz: 1.2, freq: 0.5, blur: 5.5, lift: 4, shadow: pot.shade, shadowAlpha: 0.45, shine: 0.4, rim: 0.24, seed: 11, grain: 0.7, lite: 0.05, dark: 0.06 })}
${felt('plant-leaves', { fuzz: 1.1, freq: 0.5, blur: 4, lift: 3.2, shadow: leaf.shade, shadowAlpha: 0.45, shine: 0.4, rim: 0.24, seed: 5, grain: 0.7, lite: 0.05, dark: 0.03 })}
${felt('plant-flower', { fuzz: 0.7, freq: 0.6, blur: 2.2, lift: 1.8, shadow: flower.shade, shadowAlpha: 0.45, shine: 0.5, rim: 0.24, seed: 2, grain: 0.8, lite: 0.04, dark: 0.03, margin: 0.2 })}
<linearGradient id="plant-rim" x1="0" y1="0" x2="0" y2="1">${stops('0 1', pot.rim)}</linearGradient>
<linearGradient id="plant-body" x1="0" y1="0" x2="0" y2="1">${stops('0 1', pot.body)}</linearGradient>
<linearGradient id="plant-left" x1="0" y1="0" x2="1" y2="1">${stops('0 1', leaf.fill)}</linearGradient>
<linearGradient id="plant-right" x1="1" y1="0" x2="0" y2="1">${stops('0 1', leaf.fill)}</linearGradient>
</defs>
<g id="plant" transform="translate(${AT.x} ${AT.y})">
  <g filter="url(#plant-pot)">
    <path d="${body}" fill="url(#plant-body)"/>
    <rect x="-32" y="-7" width="64" height="17" rx="8" fill="url(#plant-rim)"/>
  </g>
  <path d="${heartPath(-7, 29, 17, 15)}" fill="${pot.heart}" opacity=".92"/>
  <ellipse cx="0" cy="-4.5" rx="25" ry="3.6" fill="${soil}"/>
  <g filter="url(#plant-leaves)">
    <path d="${stem}" fill="none" stroke="${leaf.stem}" stroke-width="6.5" stroke-linecap="round"/>
    <path d="${leftLeaf}" fill="url(#plant-left)"/>
    <path d="${rightLeaf}" fill="url(#plant-right)"/>
  </g>
  <g fill="none" stroke="${leaf.vein}" stroke-width="2.2" stroke-linecap="round" opacity=".85">
    <path d="M-26 -32 Q-14 -27 -6 -18"/>
    <path d="M23 -36 Q13 -29 6 -20"/>
  </g>
  <g filter="url(#plant-flower)" transform="translate(0 -47)"><g fill="${flower.petal}">${petals}</g><circle r="4.2" fill="${flower.middle}"/></g>
</g>`;
