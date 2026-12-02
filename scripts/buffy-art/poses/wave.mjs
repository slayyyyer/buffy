// Waving hello: her right arm raised as in celebrate, the mitten resting in
// front of her head against the lower inside corner of her headphone, and her
// left arm at rest as in idle. The raised arm is drawn whole and cut along her
// chin, so its shoulder stays under her sleeve and the rest goes in front of
// her head.
import { arm, cut } from '../lib/arms.mjs';
import { ABOVE_CHIN, IDLE_ARM, RAISED_ARM, flip } from '../lib/geometry.mjs';
import { svg } from '../lib/svg.mjs';

const resting = arm({ ...IDLE_ARM, seed: 8 });
const waving = arm({ shoulder: flip(RAISED_ARM.shoulder), hand: flip(RAISED_ARM.hand), seed: 8 });
const { back, front } = cut(waving.markup, ABOVE_CHIN);

export default {
  back: () => svg('', `\n${resting.markup}\n${back}\n`),
  front: () => svg('', `\n${front}\n`),
  mittens: [resting.mitten, waving.mitten],
};
