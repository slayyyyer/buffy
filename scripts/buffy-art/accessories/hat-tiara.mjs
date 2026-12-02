// The gold heart tiara, as the mock drew it: gold scrollwork, pearls and
// heart-cut gems, sitting on the crown of her head.
import { heartPath, n, sparkle, svg } from '../lib/svg.mjs';
import { MIRROR, REF } from '../lib/geometry.mjs';

const tiaraGold = [
  'M211 132 Q282 116.5 353 132',
  'M263 97 C253 85 237 86.5 233 102.5',
  'M226 114.5 C215 112 208 119 211 129.5',
  'M211 132 C204 133 201.5 126 206 123.5 C210 121.5 212.5 125.5 209 127',
];
const goldStrokes = (width, paint) =>
  `<g fill="none" stroke="${paint}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${tiaraGold
    .map((d) => `<path d="${d}"/><path d="${d}" transform="${MIRROR}"/>`)
    .join('')}</g>`;
const gem = (cx, cy, w, h, fill, facet) => `
  <path d="${heartPath(cx, cy, w, h)}" fill="none" stroke="#a66b12" stroke-width="${n(w * 0.17)}" stroke-linejoin="round"/>
  <path d="${heartPath(cx, cy, w, h)}" fill="url(#${fill})" stroke="url(#gold)" stroke-width="${n(w * 0.1)}" stroke-linejoin="round"/>
  <path d="${heartPath(cx, cy - h * 0.06, w * 0.56, h * 0.5)}" fill="url(#${facet})" opacity=".8"/>
  <path d="M${n(cx)} ${n(cy + h * 0.44)} L${n(cx)} ${n(cy - h * 0.2)} M${n(cx - w * 0.42)} ${n(cy - h * 0.12)} L${n(cx)} ${n(cy + h * 0.08)} L${n(cx + w * 0.42)} ${n(cy - h * 0.12)}" fill="none" stroke="#fff" stroke-width="${n(w * 0.025)}" opacity=".35"/>
  ${sparkle(cx - w * 0.22, cy - h * 0.2, w * 0.11)}`;
const pearl = (cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#pearl)" stroke="#b39aaa" stroke-width=".5"/><circle cx="${n(cx - r * 0.35)}" cy="${n(cy - r * 0.38)}" r="${n(r * 0.3)}" fill="#fff"/>`;

export default function draw() {
  return svg(
    [
      `<filter id="lift" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#9a2b5a" flood-opacity=".38"/></filter>`,
      `<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="72" x2="0" y2="134"><stop offset="0" stop-color="#fff9d6"/><stop offset=".35" stop-color="#fde474"/><stop offset=".72" stop-color="#f3c444"/><stop offset="1" stop-color="#d69e26"/></linearGradient>`,
      `<linearGradient id="ruby" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#ff9fd3"/><stop offset=".5" stop-color="#f2479e"/><stop offset="1" stop-color="#c3227a"/></linearGradient>`,
      `<linearGradient id="rubyFacet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd2ea"/><stop offset="1" stop-color="#ff7cc0"/></linearGradient>`,
      `<linearGradient id="blush" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb8dc"/><stop offset="1" stop-color="#f56bb0"/></linearGradient>`,
      `<linearGradient id="blushFacet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6f3"/><stop offset="1" stop-color="#ff9fd0"/></linearGradient>`,
      `<radialGradient id="pearl" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f5ebf0"/><stop offset="1" stop-color="#cdb7c6"/></radialGradient>`,
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#lift)">
  ${goldStrokes(5.4, '#b07a18')}
  ${goldStrokes(3.5, 'url(#gold)')}
  <path d="M230 127 Q282 114.5 334 127" fill="none" stroke="#fff8d2" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>
  ${pearl(219, 128, 5.2)}${pearl(345, 128, 5.2)}${pearl(252, 121, 5.8)}${pearl(312, 121, 5.8)}${pearl(282, 125.5, 6.2)}
  ${gem(234.5, 115.5, 21, 19.5, 'ruby', 'rubyFacet')}
  ${gem(329.5, 115.5, 21, 19.5, 'ruby', 'rubyFacet')}
  ${gem(282, 78.5, 18.5, 16, 'blush', 'blushFacet')}
  ${gem(282, 100.5, 43, 38, 'ruby', 'rubyFacet')}
</g>
`,
  );
}
