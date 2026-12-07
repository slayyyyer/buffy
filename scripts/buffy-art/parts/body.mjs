// Her body (base.svg): a small felt torso and hot-pink boots with stepped
// soles. Her head is a layer of its own (head.mjs), and each pose brings her arms.
import { felt } from '../lib/felt.mjs';
import { stops, svg } from '../lib/svg.mjs';
import { BOOT, MIRROR, REF } from '../lib/geometry.mjs';
import { boots, torso as torsoColors } from '../lib/palette.mjs';

const { outline: leftBoot, sole: leftSole, soleEdge: leftSoleEdge } = BOOT;
const torso = 'M248 287 L316 287 C326 300 330 328 326 352 L238 352 C234 328 238 300 248 287 Z';

export default function body() {
  return svg(
    [
      felt('bootFelt', { fuzz: 1, blur: 7, lift: 5, shadow: boots.shade, shadowAlpha: 0.5, shine: 0.36, rim: 0.2, seed: 4, grain: 0.9, lite: 0.05, dark: 0.06 }),
      felt('bodyFelt', { fuzz: 1, blur: 7, lift: 4, shadow: torsoColors.shade, shadowAlpha: 0.4, shine: 0.3, rim: 0.18, seed: 6, grain: 0.9, lite: 0.05, dark: 0.06 }),
      `<clipPath id="bootClip"><path d="${leftBoot}"/><path d="${leftBoot}" transform="${MIRROR}"/></clipPath>`,
      `<linearGradient id="bootFill" gradientUnits="userSpaceOnUse" x1="0" y1="358" x2="0" y2="409">${stops('0 .55 1', boots.fill)}</linearGradient>`,
      `<linearGradient id="bodyFill" gradientUnits="userSpaceOnUse" x1="0" y1="287" x2="0" y2="352">${stops('0 1', torsoColors.fill)}</linearGradient>`,
    ].join('\n'),
    `
<g transform="${REF}">
  <g filter="url(#bodyFelt)"><path d="${torso}" fill="url(#bodyFill)"/></g>
  <g filter="url(#bootFelt)">
    <path d="${leftBoot}" fill="url(#bootFill)"/>
    <path d="${leftBoot}" transform="${MIRROR}" fill="url(#bootFill)"/>
    <g clip-path="url(#bootClip)">
      <path d="${leftSole}" fill="${boots.sole}"/>
      <path d="${leftSole}" transform="${MIRROR}" fill="${boots.sole}"/>
      <path d="${leftSoleEdge}" fill="none" stroke="${boots.soleLine}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="${leftSoleEdge}" transform="${MIRROR}" fill="none" stroke="${boots.soleLine}" stroke-width="1.7" stroke-linejoin="round"/>
    </g>
  </g>
</g>
`,
  );
}
