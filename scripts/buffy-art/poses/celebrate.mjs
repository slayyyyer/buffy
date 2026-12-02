// Cheering: both arms raised in a V, the mittens resting in front of her head
// against the lower inside corners of her headphones. Each arm is drawn whole
// and cut along her chin on its own, so its shoulder stays under her sleeve and
// the rest goes in front of her head.
import { arm, cut } from '../lib/arms.mjs';
import { ABOVE_CHIN, RAISED_ARM, flip } from '../lib/geometry.mjs';
import { svg } from '../lib/svg.mjs';

const left = arm({ ...RAISED_ARM, seed: 8 });
const right = arm({ shoulder: flip(RAISED_ARM.shoulder), hand: flip(RAISED_ARM.hand), seed: 8 });
const halves = [left, right].map(({ markup }) => cut(markup, ABOVE_CHIN));

export default {
  back: () => svg('', `\n${halves.map((half) => half.back).join('\n')}\n`),
  front: () => svg('', `\n${halves.map((half) => half.front).join('\n')}\n`),
  mittens: [left.mitten, right.mitten],
};
