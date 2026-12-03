// Flustered: both hands up, clutching the sides of her head by the bottoms of
// her headphones. Her cheeks are her screen, so the mittens sit beside it,
// further out along the lines of celebrate's raised arms. Each arm is drawn
// whole and cut along her chin on its own, so its shoulder stays in her sleeve
// and the rest goes in front of her head.
import { arm, cut } from '../lib/arms.mjs';
import { ABOVE_CHIN, RAISED_ARM, flip } from '../lib/geometry.mjs';
import { svg } from '../lib/svg.mjs';

const CLUTCH = { shoulder: RAISED_ARM.shoulder, hand: { x: 75, y: 380 } };
const left = arm({ ...CLUTCH, seed: 8 });
const right = arm({ shoulder: flip(CLUTCH.shoulder), hand: flip(CLUTCH.hand), seed: 8 });
const halves = [left, right].map(({ markup }) => cut(markup, ABOVE_CHIN));

export default {
  back: () => svg('', `\n${halves.map((half) => half.back).join('\n')}\n`),
  front: () => svg('', `\n${halves.map((half) => half.front).join('\n')}\n`),
  mittens: [left.mitten, right.mitten],
};
