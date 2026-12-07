// Gardening: she waters her potted sprout, which stands on the ground beside
// her, from the watering can tipped in her right mitten. Her left arm is at
// rest, as in idle.
import { arm, reach } from '../lib/arms.mjs';
import { IDLE_ARM } from '../lib/geometry.mjs';
import plant from '../props/plant.mjs';
import wateringCan from '../props/watering-can.mjs';
import { svg } from '../lib/svg.mjs';

const resting = arm({ ...IDLE_ARM, seed: 8 });
const holding = reach({ shoulder: { x: 330, y: 460 }, hand: { x: 368, y: 467 } });

export default {
  back: () => svg('', `\n${resting.markup}\n${holding.back}\n`),
  front: () => svg('', `\n${plant}\n${wateringCan}\n${holding.front}\n`),
  mittens: [resting.mitten, holding.mitten],
};
