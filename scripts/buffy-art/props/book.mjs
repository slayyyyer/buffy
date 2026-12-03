// Her storybook, open in front of her: a lavender felt cover round two fat
// cream pages, lines of stitches on the left one and a pink heart on the right.
import { felt } from '../lib/felt.mjs';
import { heartPath, n, stops } from '../lib/svg.mjs';

// The cover, top to bottom, and the tint it shades with; the pages' edges,
// their faces from the outer side to the fold, the shadow in the fold and the
// tint they shade with; the stitched lines; the heart, its stitches and shade.
const cover = { fill: ['#cfb8f5', '#a27fd8'], shade: '#553393' };
const pages = { edge: '#f0d4bb', face: ['#fffaf0', '#fff6e8', '#f9e6d6'], fold: '#c98a92', shade: '#c08c78' };
const line = '#ae8edb';
const heart = { fill: ['#ff9dc1', '#ec5a91'], stitch: '#ffe3ee', shade: '#b02d61' };

// Her left half, and the right one mirrored. The spine runs down x = 256.
function half(isRight) {
  const p = (x, y) => `${n(isRight ? 512 - x : x)} ${n(y)}`;
  return {
    cover: `M${p(256, 477)} C${p(238, 462)} ${p(192, 455)} ${p(149, 463)} Q${p(141, 464)} ${p(141, 471)} L${p(138, 537)} Q${p(138, 546)} ${p(147, 545)} C${p(187, 537)} ${p(236, 543)} ${p(256, 562)} Z`,
    edge: `M${p(256, 483)} C${p(240, 469)} ${p(196, 462)} ${p(157, 469)} Q${p(152, 470)} ${p(152, 475)} L${p(150, 530)} Q${p(150, 535)} ${p(155, 534)} C${p(191, 527)} ${p(238, 534)} ${p(256, 551)} Z`,
    face: `M${p(256, 481)} C${p(240, 467)} ${p(198, 460)} ${p(160, 467)} Q${p(156, 468)} ${p(156, 472)} L${p(154, 523)} Q${p(154, 528)} ${p(159, 527)} C${p(193, 520)} ${p(240, 527)} ${p(256, 544)} Z`,
  };
}
const [left, right] = [half(false), half(true)];
const text = [483, 495, 507].map((y) => `M196 ${y} Q220 ${y - 1} 243 ${y + 7}`);

export default `<defs>
${felt('book-cover', { fuzz: 1.2, freq: 0.5, blur: 4, lift: 3, shadow: cover.shade, shadowAlpha: 0.5, shine: 0.4, rim: 0.28, seed: 4, grain: 0.7, lite: 0.05, dark: 0.04 })}
${felt('book-pages', { fuzz: 0.8, freq: 0.5, blur: 5, lift: 3, shadow: pages.shade, shadowAlpha: 0.4, shine: 0.4, rim: 0.2, seed: 9, grain: 0.7, lite: 0.03, dark: 0.03 })}
${felt('book-heart', { fuzz: 0.8, freq: 0.5, blur: 3, lift: 2.4, shadow: heart.shade, shadowAlpha: 0.45, shine: 0.5, rim: 0.22, seed: 3, grain: 0.7, lite: 0.05, dark: 0.04 })}
<linearGradient id="book-lavender" gradientUnits="userSpaceOnUse" x1="0" y1="460" x2="0" y2="560">${stops('0 1', cover.fill)}</linearGradient>
<linearGradient id="book-left" gradientUnits="userSpaceOnUse" x1="154" y1="0" x2="256" y2="0">${stops('0 .6 1', pages.face)}</linearGradient>
<linearGradient id="book-right" gradientUnits="userSpaceOnUse" x1="358" y1="0" x2="256" y2="0">${stops('0 .6 1', pages.face)}</linearGradient>
<linearGradient id="book-foldLeft" gradientUnits="userSpaceOnUse" x1="226" y1="0" x2="256" y2="0"><stop offset="0" stop-color="${pages.fold}" stop-opacity="0"/><stop offset="1" stop-color="${pages.fold}" stop-opacity=".5"/></linearGradient>
<linearGradient id="book-foldRight" gradientUnits="userSpaceOnUse" x1="286" y1="0" x2="256" y2="0"><stop offset="0" stop-color="${pages.fold}" stop-opacity="0"/><stop offset="1" stop-color="${pages.fold}" stop-opacity=".5"/></linearGradient>
<linearGradient id="book-pink" x1="0" y1="0" x2="0" y2="1">${stops('0 1', heart.fill)}</linearGradient>
</defs>
<g id="book">
  <g filter="url(#book-cover)">
    <path d="${left.cover}" fill="url(#book-lavender)"/>
    <path d="${right.cover}" fill="url(#book-lavender)"/>
  </g>
  <g filter="url(#book-pages)">
    <path d="${left.edge}" fill="${pages.edge}"/>
    <path d="${right.edge}" fill="${pages.edge}"/>
    <path d="${left.face}" fill="url(#book-left)"/>
    <path d="${right.face}" fill="url(#book-right)"/>
    <path d="${left.face}" fill="url(#book-foldLeft)"/>
    <path d="${right.face}" fill="url(#book-foldRight)"/>
  </g>
  <g fill="none" stroke="${line}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="10 8">
${text.map((d) => `    <path d="${d}"/>`).join('\n')}
  </g>
  <g filter="url(#book-heart)"><path d="${heartPath(294, 500, 38, 34)}" fill="url(#book-pink)"/></g>
  <path d="${heartPath(294, 499.5, 28, 25)}" fill="none" stroke="${heart.stitch}" stroke-width="1.8" stroke-dasharray="4 3.4" stroke-linecap="round"/>
</g>`;
