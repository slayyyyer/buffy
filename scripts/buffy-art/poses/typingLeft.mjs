// Typing, her left hand down on the keys and her right one lifted off them.
// typingRight swaps the hands over the same keyboard.
import { reach } from '../lib/arms.mjs';
import { flip } from '../lib/geometry.mjs';
import { screen } from '../lib/palette.mjs';
import { blurFilter, svg } from '../lib/svg.mjs';
import keyboard, { TOP } from '../props/keyboard.mjs';

// Both arms come out beside her dress and are cut round their mittens, as
// reading's are. Her left arm pressing: the mitten down on the left end of the
// keys. Her left arm lifted: the mitten held up beside her bodice, off the
// keys. The right arms mirror them.
const DOWN = { shoulder: { x: 180, y: 463 }, hand: { x: 174, y: 517 } };
const UP = { shoulder: { x: 180, y: 463 }, hand: { x: 154, y: 484 } };
const mirror = ({ shoulder, hand }) => ({ shoulder: flip(shoulder), hand: flip(hand) });

export function typing(leftIsDown) {
  const [down, up] = leftIsDown ? [DOWN, mirror(UP)] : [mirror(DOWN), UP];
  const pressing = reach(down);
  const lifted = reach(up);
  // The shadows her mittens cast on the keys, trimmed to them: the pressing
  // one's, past its lower right, and a fainter, looser one under the lifted one.
  const shadows = `<defs>${blurFilter('press', 3.5)}${blurFilter('lift', 5)}<clipPath id="keyTop"><path d="${TOP}"/></clipPath></defs>
<g clip-path="url(#keyTop)">
<ellipse id="pressShadow" cx="${down.hand.x + 2}" cy="${down.hand.y + 6}" rx="29" ry="27" fill="${screen.inset}" opacity=".45" filter="url(#press)"/>
<ellipse id="liftShadow" cx="${up.hand.x + 2}" cy="${up.hand.y + 30}" rx="21" ry="8" fill="${screen.inset}" opacity=".3" filter="url(#lift)"/>
</g>`;
  return {
    back: () => svg('', `\n${pressing.back}\n${lifted.back}\n`),
    front: () => svg('', `\n${keyboard}\n${shadows}\n${pressing.front}\n${lifted.front}\n`),
    mittens: leftIsDown ? [pressing.mitten, lifted.mitten] : [lifted.mitten, pressing.mitten],
  };
}

export default typing(true);
