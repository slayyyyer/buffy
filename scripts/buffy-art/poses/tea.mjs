// Tea: a steaming cup in her right mitten, held out beside her, and her left
// arm at rest as in idle.
import { arm, reach } from '../lib/arms.mjs';
import { IDLE_ARM, flip } from '../lib/geometry.mjs';
import teacup from '../props/teacup.mjs';
import { svg } from '../lib/svg.mjs';

const resting = arm({ ...IDLE_ARM, seed: 8 });
const holding = reach({ shoulder: { x: 330, y: 466 }, hand: { x: 378, y: 506 } });

export default {
  back: () => svg('', `\n${resting.markup}\n${holding.back}\n`),
  front: () => svg('', `\n${teacup}\n${holding.front}\n`),
  mittens: [resting.mitten, holding.mitten],
};
