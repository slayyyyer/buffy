// The rosebud ballgown: deep rose satin, its skirt three layers of rounded
// petals belling out over her boots, deepening layer by layer and each
// petal's edge catching the light; a boned bodice with a wine satin waistband
// and a rosebud between two leaves at her waist; and deep rose puff sleeves
// cupped in pale rose petals.
import { clothFilters, down, gown, pearl, pearlShade, petalHem, puffShade, puffSleeve, sheen, sides } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { n, pt, svg } from '../lib/svg.mjs';

const WAIST = 318;
// The layers of petals, from the lowest up, each deep in the shadow of the
// layer over it and lighter towards its edge, as petals curl to the light:
// shaded from y `from`, about where the layer over it ends, down to its edge.
const TIERS = [
  { hem: 389, half: 101, petals: 8, depth: 8, from: 367, colors: ['#8c234d', '#b0406c', '#d06a90'] },
  { hem: 370, half: 86, petals: 7, depth: 7.5, from: 348, colors: ['#9a2c5a', '#bd4f7c', '#da7a9d'] },
  { hem: 352, half: 76, petals: 6, depth: 7, from: WAIST + 4, colors: ['#aa3d6b', '#c96188', '#e38cab'] },
].map(({ hem, half, petals, depth, from, colors }, i) => {
  const outline = gown({ top: WAIST, waist: 42, hem, half, hemEdge: (x0, x1, y) => petalHem(x0, x1, y, depth, petals) });
  // A crease up from between each two petals, towards her waist.
  const creases = Array.from({ length: petals - 1 }, (_, k) => {
    const x = C - half + ((k + 1) * 2 * half) / petals;
    const [dx, dy] = [C - x, WAIST - 40 - hem];
    const reach = 11 / Math.hypot(dx, dy);
    return `M${pt([x, hem + 1])} L${pt([x + dx * reach, hem + dy * reach])}`;
  }).join(' ');
  return {
    id: `tier${i}`,
    shade: down(`tier${i}`, from, hem + depth, '0 .55 1', colors),
    outline,
    edge: `M${n(C + half)} ${hem}${petalHem(C - half, C + half, hem, depth, petals)}`,
    creases,
  };
});
const bodice = `M247 285 L317 285 L323 ${WAIST} L241 ${WAIST} Z`;
const band = `M240 ${WAIST - 4} Q${C} ${WAIST} 324 ${WAIST - 4} L325 ${WAIST + 4} Q${C} ${WAIST + 8.5} 239 ${WAIST + 4} Z`;
// The boning down the bodice, curving in to her waist.
const boning = 'M261 290 Q259.5 303 261.5 315 M303 290 Q304.5 303 302.5 315 M282 293 L282 315';
// The rosebud at her waist: a leaf reaching out to her right (mirrored for her
// left), and the bud's petals wrapped round its heart.
const ROSE = [C, WAIST + 1.5];
const leaf = `M${C - 6} ${WAIST + 3} Q${C - 14} ${WAIST - 5} ${C - 23} ${WAIST + 1} Q${C - 14} ${WAIST + 9} ${C - 6} ${WAIST + 3} Z`;
const vein = `M${C - 7} ${WAIST + 2.8} Q${C - 14} ${WAIST + 1.5} ${C - 20} ${WAIST + 1.4}`;
const wraps = ([x, y]) =>
  `M${x - 6.5} ${y + 2.5} Q${x - 7} ${y - 5.5} ${x} ${y - 6} Q${x + 6.5} ${y - 5.5} ${x + 6} ${y + 1} M${x - 3.5} ${y + 1.5} Q${x - 3.5} ${y - 3} ${x + 0.5} ${y - 3} Q${x + 3.5} ${y - 2.5} ${x + 3} ${y + 0.5} M${x - 6} ${y + 4} Q${x} ${y + 8} ${x + 6} ${y + 3.5}`;
// Dewdrop pearls on the petals.
const DEW = [[238, 361], [327, 359], [259, 381], [307, 383], [214, 379], [352, 377]];

export default function draw() {
  return svg(
    [
      clothFilters('#5a1a34', 0.3),
      ...TIERS.map(({ shade }) => shade),
      sides('roseSides', '#6a1538', 206, 0.4),
      down('bodiceRose', 286, WAIST, '0 1', ['#cf5c86', '#a3325c']),
      down('wine', WAIST - 4, WAIST + 8, '0 1', ['#8c2b4d', '#621a37']),
      puffShade('puff', '0 .45 .85 1', ['#f2a9c1', '#d66b92', '#b2436d', '#922c56']),
      puffShade('bud', '0 .6 1', ['#f8bccb', '#e27f97', '#c0526f']),
      down('leafFill', WAIST - 5, WAIST + 9, '0 1', ['#a3c78c', '#62904f']),
      down('petalCuff', 300, 326, '0 1', ['#f9dbe3', '#ecb3c4']),
      pearlShade('pearl'),
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  ${TIERS.map(({ id, outline, edge, creases }, i) => `${i ? `<path d="${outline}" fill="#4a1229" opacity=".45" transform="translate(.6 2.6)" filter="url(#sheenSoft)"/>\n  ` : ''}<path d="${outline}" fill="url(#${id})"/>
  <path d="${outline}" fill="url(#roseSides)"/>
  <path d="${creases}" fill="none" stroke="#5e1a36" stroke-width="1.3" stroke-linecap="round" opacity=".35"/>
  <path d="${edge}" fill="none" stroke="#f6cdd8" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>`).join('\n  ')}
  ${sheen('M259 326 C253 334 248 342 245 350', { width: 3.4, opacity: 0.5, soft: true })}
  ${sheen('M305 326 C310 334 314 341 316 348', { width: 2.6, opacity: 0.3, soft: true })}
  ${DEW.map((p) => pearl(p, 1.4)).join('')}
  <path d="${bodice}" fill="url(#bodiceRose)"/>
  <path d="${bodice}" fill="url(#roseSides)"/>
  <path d="${boning}" fill="none" stroke="#e99ab3" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>
  ${sheen('M270 292 C268 300 268 306 270 312', { width: 2.6, opacity: 0.55, soft: true })}
  <path d="${band}" fill="url(#wine)"/>
  ${sheen(`M247 ${WAIST - 1.5} Q${C} ${WAIST + 2.5} 317 ${WAIST - 1.5}`, { width: 1.4, opacity: 0.5 })}
  <g id="sleeve">
    ${puffSleeve({ fill: 'url(#puff)', fold: '#6e2141', shine: 0.75, cuff: { bumps: 4, depth: 3.2, fill: 'url(#petalCuff)', edge: '#c77b93' } }).join('\n    ')}
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  <g id="leaf">
    <path d="${leaf}" fill="url(#leafFill)" stroke="#4f7a40" stroke-width=".6"/>
    <path d="${vein}" fill="none" stroke="#e3f0d6" stroke-width=".7" stroke-linecap="round" opacity=".8"/>
  </g>
  <use href="#leaf" xlink:href="#leaf" transform="${MIRROR}"/>
  <circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="8.2" fill="url(#bud)" stroke="#b44a68" stroke-width=".6"/>
  <path d="${wraps(ROSE)}" fill="none" stroke="#a83f5e" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>
  ${sheen(`M${ROSE[0] - 4.5} ${ROSE[1] - 4.5} Q${ROSE[0] - 1.5} ${ROSE[1] - 6.5} ${ROSE[0] + 2} ${ROSE[1] - 6}`, { width: 1.3, opacity: 0.8 })}
</g>
`,
  );
}
