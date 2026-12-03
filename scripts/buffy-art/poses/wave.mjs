// Waving hello: her right arm raised as in celebrate, the mitten resting in
// front of her lower head beside the screen's corner, and her left arm at rest
// as in idle. The raised arm is drawn whole and cut along her chin, so its
// shoulder stays in her sleeve and the rest goes in front of her head. Felt
// motion lines beside the waving mitten show she is waving.
import { arm, cut } from '../lib/arms.mjs';
import { felt } from '../lib/felt.mjs';
import { ABOVE_CHIN, IDLE_ARM, RAISED_ARM, flip } from '../lib/geometry.mjs';
import { rim } from '../lib/palette.mjs';
import { pt, svg } from '../lib/svg.mjs';

const resting = arm({ ...IDLE_ARM, seed: 8 });
const waving = arm({ shoulder: flip(RAISED_ARM.shoulder), hand: flip(RAISED_ARM.hand), seed: 8 });
const { back, front } = cut(waving.markup, ABOVE_CHIN);

// Two short arcs ripple out from the waving mitten on the side away from her
// head: past the lower corner of her rim and under her headphone cup, where
// they stand against the background. They share a centre `out` units from the
// mitten's middle, `angle` degrees clockwise from the canvas's +x, and each
// runs `span` degrees round it.
const RIPPLE = { angle: 40, out: 31, radii: [15, 27], span: 88 };

// An arc as a quadratic curve: its control point sits on the middle angle,
// pushed out so the curve meets the circle at both ends.
function arc({ x, y }, radius, from, to) {
  const [a, b] = [from, to].map((degrees) => (degrees * Math.PI) / 180);
  const at = (r, angle) => pt([x + r * Math.cos(angle), y + r * Math.sin(angle)]);
  return `M${at(radius, a)} Q${at(radius / Math.cos((b - a) / 2), (a + b) / 2)} ${at(radius, b)}`;
}

const turn = (RIPPLE.angle * Math.PI) / 180;
const centre = { x: waving.mitten.x + RIPPLE.out * Math.cos(turn), y: waving.mitten.y + RIPPLE.out * Math.sin(turn) };
const [from, to] = [RIPPLE.angle - RIPPLE.span / 2, RIPPLE.angle + RIPPLE.span / 2];
const motion = `<defs>${felt('waveLinesFelt', { fuzz: 0.8, freq: 0.8, blur: 1.6, lift: 1.2, shadow: rim.shade, shadowAlpha: 0.45, shine: 0.5, rim: 0.15, seed: 6, grain: 0.9, lite: 0.05, dark: 0.05, margin: 0.3 })}</defs>
<g id="waveLines" filter="url(#waveLinesFelt)" fill="none" stroke="${rim.fill[1]}" stroke-width="6" stroke-linecap="round">
${RIPPLE.radii.map((radius) => `  <path d="${arc(centre, radius, from, to)}"/>`).join('\n')}
</g>`;

export default {
  back: () => svg('', `\n${resting.markup}\n${back}\n`),
  front: () => svg('', `\n${front}\n${motion}\n`),
  mittens: [resting.mitten, waving.mitten],
};
