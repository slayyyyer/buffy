// Her arms at rest, as the mock drew them: a stubby felt arm on her left and
// its mirror image on her right, both under the outfit's sleeves. Compact mode
// draws these too.
import { arm } from '../lib/arms.mjs';
import { FLIP, IDLE_ARM, flip } from '../lib/geometry.mjs';
import { svg } from '../lib/svg.mjs';

const left = arm({ ...IDLE_ARM, seed: 8, id: 'arm' });

export default {
  back: () => svg('', `\n${left.markup}\n<use href="#arm" xlink:href="#arm" transform="${FLIP}"/>\n`),
  mittens: [left.mitten, flip(left.mitten)],
};
