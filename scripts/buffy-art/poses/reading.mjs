// Reading: an open storybook in front of her, held by its sides in both mittens.
import { mirrored, reach } from '../lib/arms.mjs';
import book from '../props/book.mjs';
import { svg } from '../lib/svg.mjs';

const HOLD = { shoulder: { x: 180, y: 463 }, hand: { x: 151, y: 515 } };
const left = reach(HOLD);
const right = reach(mirrored(HOLD));

export default {
  back: () => svg('', `\n${left.back}\n${right.back}\n`),
  front: () => svg('', `\n${book}\n${left.front}\n${right.front}\n`),
  mittens: [left.mitten, right.mitten],
};
