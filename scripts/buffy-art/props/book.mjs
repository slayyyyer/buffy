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

// Each part of the book is one piece across its fold, so nothing shows through
// the spine: drawn down her left half, from the top of the spine at x = 256 to
// its foot, and back up her right half, the left one mirrored. A half is its
// start and then its segments, each a command and its points.
function both([start, ...segments]) {
  const p = ([x, y]) => `${n(x)} ${n(y)}`;
  const ends = [start, ...segments.map((points) => points.at(-1))];
  // Each segment of the left half run backwards and mirrored, last first.
  const reversed = segments.map(([command, ...points], i) => [command, ...points.slice(0, -1).reverse(), ends[i]]).reverse();
  const mirrored = reversed.map(([command, ...points]) => [command, ...points.map(([x, y]) => [512 - x, y])]);
  return `M${p(start)} ${[...segments, ...mirrored].map(([command, ...points]) => `${command}${points.map(p).join(' ')}`).join(' ')} Z`;
}
// The cover, the pages' edges and the pages' faces.
const outline = {
  cover: both([[256, 477], ['C', [238, 462], [192, 455], [149, 463]], ['Q', [141, 464], [141, 471]], ['L', [138, 537]], ['Q', [138, 546], [147, 545]], ['C', [187, 537], [236, 543], [256, 562]]]),
  edge: both([[256, 483], ['C', [240, 469], [196, 462], [157, 469]], ['Q', [152, 470], [152, 475]], ['L', [150, 530]], ['Q', [150, 535], [155, 534]], ['C', [191, 527], [238, 534], [256, 551]]]),
  face: both([[256, 481], ['C', [240, 467], [198, 460], [160, 467]], ['Q', [156, 468], [156, 472]], ['L', [154, 523]], ['Q', [154, 528], [159, 527]], ['C', [193, 520], [240, 527], [256, 544]]]),
};
const text = [483, 495, 507].map((y) => `M196 ${y} Q220 ${y - 1} 243 ${y + 7}`);
// A stop of the shadow in the fold, darkest at the spine.
const fold = (offset, opacity) => `<stop offset="${offset}" stop-color="${pages.fold}" stop-opacity="${opacity}"/>`;

export default `<defs>
${felt('book-cover', { fuzz: 1.2, freq: 0.5, blur: 4, lift: 3, shadow: cover.shade, shadowAlpha: 0.5, shine: 0.4, rim: 0.28, seed: 4, grain: 0.7, lite: 0.05, dark: 0.04 })}
${felt('book-pages', { fuzz: 0.8, freq: 0.5, blur: 5, lift: 3, shadow: pages.shade, shadowAlpha: 0.4, shine: 0.4, rim: 0.2, seed: 9, grain: 0.7, lite: 0.03, dark: 0.03 })}
${felt('book-heart', { fuzz: 0.8, freq: 0.5, blur: 3, lift: 2.4, shadow: heart.shade, shadowAlpha: 0.45, shine: 0.5, rim: 0.22, seed: 3, grain: 0.7, lite: 0.05, dark: 0.04 })}
<linearGradient id="book-lavender" gradientUnits="userSpaceOnUse" x1="0" y1="460" x2="0" y2="560">${stops('0 1', cover.fill)}</linearGradient>
<linearGradient id="book-faces" gradientUnits="userSpaceOnUse" x1="154" y1="0" x2="358" y2="0">${stops('0 .3 .5 .7 1', [...pages.face, ...pages.face.slice(0, -1).reverse()])}</linearGradient>
<linearGradient id="book-fold" gradientUnits="userSpaceOnUse" x1="226" y1="0" x2="286" y2="0">${fold(0, 0)}${fold('.5', '.5')}${fold(1, 0)}</linearGradient>
<linearGradient id="book-pink" x1="0" y1="0" x2="0" y2="1">${stops('0 1', heart.fill)}</linearGradient>
</defs>
<g id="book">
  <g filter="url(#book-cover)"><path d="${outline.cover}" fill="url(#book-lavender)"/></g>
  <g filter="url(#book-pages)">
    <path d="${outline.edge}" fill="${pages.edge}"/>
    <path d="${outline.face}" fill="url(#book-faces)"/>
    <path d="${outline.face}" fill="url(#book-fold)"/>
  </g>
  <g fill="none" stroke="${line}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="10 8">
${text.map((d) => `    <path d="${d}"/>`).join('\n')}
  </g>
  <g filter="url(#book-heart)"><path d="${heartPath(294, 500, 38, 34)}" fill="url(#book-pink)"/></g>
  <path d="${heartPath(294, 499.5, 28, 25)}" fill="none" stroke="${heart.stitch}" stroke-width="1.8" stroke-dasharray="4 3.4" stroke-linecap="round"/>
</g>`;
