// Waiting patiently, her hands on her hips: each arm hangs straight down from
// under its sleeve, and its mitten rests in front of her skirt. Each arm is
// drawn whole and cut round its mitten on its own, so the mitten goes in front
// of the outfit and the rest stays under it.
import { mirrored, reach } from '../lib/arms.mjs';
import { svg } from '../lib/svg.mjs';

const HIP = { shoulder: { x: 190, y: 456 }, hand: { x: 184, y: 506 } };
const left = reach(HIP);
const right = reach(mirrored(HIP));

export default {
  back: () => svg('', `\n${left.back}\n${right.back}\n`),
  front: () => svg('', `\n${left.front}\n${right.front}\n`),
  mittens: [left.mitten, right.mitten],
};
