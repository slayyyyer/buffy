// Typing, her left hand down on the keys and her right one lifted off them.
// typingRight swaps the hands over the same keyboard.
import { pastSleeve, reach } from '../lib/arms.mjs';
import { flip } from '../lib/geometry.mjs';
import { screen } from '../lib/palette.mjs';
import { blurFilter, svg } from '../lib/svg.mjs';
import keyboard from '../props/keyboard.mjs';

// Her left arm pressing: out of its sleeve, down in front of her skirt and onto
// the keys. Her left arm lifted: the mitten held up in front of its sleeve,
// clear of her chin and of the keys, and the shoulder in under her bodice, so
// the cuff is out of sight behind the mitten. The right arms mirror them.
const DOWN = { shoulder: { x: 182, y: 468 }, hand: { x: 195, y: 515 } };
const UP = { shoulder: { x: 216, y: 441 }, hand: { x: 180, y: 464 } };
const mirror = ({ shoulder, hand }) => ({ shoulder: flip(shoulder), hand: flip(hand) });

export function typing(leftIsDown) {
  const down = leftIsDown ? DOWN : mirror(DOWN);
  const pressing = reach(down, pastSleeve);
  const lifted = reach(leftIsDown ? mirror(UP) : UP);
  // The shadow the pressing mitten casts on the keys, past its lower right.
  const shadow = `<defs>${blurFilter('press', 3.5)}</defs>
<ellipse id="pressShadow" cx="${down.hand.x + 2}" cy="${down.hand.y + 6}" rx="29" ry="27" fill="${screen.inset}" opacity=".45" filter="url(#press)"/>`;
  return {
    back: () => svg('', `\n${pressing.back}\n${lifted.back}\n`),
    front: () => svg('', `\n${keyboard}\n${shadow}\n${pressing.front}\n${lifted.front}\n`),
    mittens: leftIsDown ? [pressing.mitten, lifted.mitten] : [lifted.mitten, pressing.mitten],
  };
}

export default typing(true);
