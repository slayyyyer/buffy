// Tapping at her screen: her right arm reaches up to the screen's lower right
// corner, the mitten pressed as close to the glass as the bezel allows, and
// her left arm rests as in idle. The pixel face draws the tap itself, a mitten
// reaching in at the screen's lower right. The raised arm is drawn whole and
// cut along her chin, so its shoulder stays in her sleeve and the rest goes in
// front of her head.
import { arm, cut } from '../lib/arms.mjs';
import { ABOVE_CHIN, IDLE_ARM, RAISED_ARM, flip } from '../lib/geometry.mjs';
import { svg } from '../lib/svg.mjs';

const resting = arm({ ...IDLE_ARM, seed: 8 });
const reaching = arm({ shoulder: flip(RAISED_ARM.shoulder), hand: flip(RAISED_ARM.hand), seed: 8 });
const { back, front } = cut(reaching.markup, ABOVE_CHIN);

export default {
  back: () => svg('', `\n${resting.markup}\n${back}\n`),
  front: () => svg('', `\n${front}\n`),
  mittens: [resting.mitten, reaching.mitten],
};
