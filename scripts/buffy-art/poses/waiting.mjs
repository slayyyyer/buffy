// Waiting patiently, her hands on her hips: each arm hangs straight down from
// under its sleeve, and its mitten rests in front of her skirt. Each arm is
// drawn whole and cut round its mitten on its own, so the mitten goes in front
// of the outfit and the rest stays under it.
import { arm, cut } from '../lib/arms.mjs';
import { PAST_FUZZ, SCALE, flip } from '../lib/geometry.mjs';
import { pt, svg } from '../lib/svg.mjs';

const HIP = { shoulder: { x: 190, y: 456 }, hand: { x: 184, y: 506 } };

// The outline round a mitten. Its top, towards the shoulder, is a half circle
// as wide as the arm, which meets the arm's sides smoothly, so the mitten looks
// as round there as at its end. The rest is a box that stands off the mitten,
// so its felt fuzz comes too.
function around({ shoulder, hand }, r) {
  const turn = Math.atan2(shoulder.y - hand.y, shoulder.x - hand.x);
  const at = (along, across) => pt([
    hand.x + along * Math.cos(turn) - across * Math.sin(turn),
    hand.y + along * Math.sin(turn) + across * Math.cos(turn),
  ]);
  const off = r + PAST_FUZZ * SCALE;
  const top = Array.from({ length: 33 }, (_, k) => (Math.PI * k) / 32).map((t) => at(r * Math.sin(t), r * Math.cos(t)));
  return `M${[at(-off, off), at(0, off), ...top, at(0, -off), at(-off, -off)].join(' L')} Z`;
}

function resting(placing) {
  const { markup, mitten } = arm({ ...placing, seed: 8 });
  return { ...cut(markup, around(placing, mitten.r)), mitten };
}
const left = resting(HIP);
const right = resting({ shoulder: flip(HIP.shoulder), hand: flip(HIP.hand) });

export default {
  back: () => svg('', `\n${left.back}\n${right.back}\n`),
  front: () => svg('', `\n${left.front}\n${right.front}\n`),
  mittens: [left.mitten, right.mitten],
};
