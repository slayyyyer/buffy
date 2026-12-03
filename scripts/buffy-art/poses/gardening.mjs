// Gardening: a potted sprout in her left mitten and a watering can, tipped, in
// her right one, each held out beside her.
import { reach } from '../lib/arms.mjs';
import plant from '../props/plant.mjs';
import wateringCan from '../props/watering-can.mjs';
import { svg } from '../lib/svg.mjs';

const left = reach({ shoulder: { x: 180, y: 463 }, hand: { x: 138, y: 516 } });
const right = reach({ shoulder: { x: 330, y: 460 }, hand: { x: 366, y: 484 } });

export default {
  back: () => svg('', `\n${left.back}\n${right.back}\n`),
  front: () => svg('', `\n${plant}\n${left.front}\n${wateringCan}\n${right.front}\n`),
  mittens: [left.mitten, right.mitten],
};
