// Squished: as she is pressed flat she braces both arms out wide, the mittens
// well out past her skirt, both under the outfit's sleeves like idle's.
import { arm } from '../lib/arms.mjs';
import { FLIP, flip } from '../lib/geometry.mjs';
import { svg } from '../lib/svg.mjs';

const left = arm({ shoulder: { x: 168, y: 472 }, hand: { x: 100, y: 492 }, seed: 8, id: 'arm' });

export default {
  back: () => svg('', `\n${left.markup}\n<use href="#arm" xlink:href="#arm" transform="${FLIP}"/>\n`),
  mittens: [left.mitten, flip(left.mitten)],
};
