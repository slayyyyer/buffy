// Every pose the art script draws, by pose name. Each module's default export
// is { back(), front?(), mittens }: back() draws poses/<name>.svg, under the
// outfit; front() draws poses/<name>-front.svg, over the head; mittens are her
// hands, as canvas circles.
import * as idle from './idle.mjs';
import * as wave from './wave.mjs';
import * as celebrate from './celebrate.mjs';
import * as happy from './happy.mjs';
import * as sleepy from './sleepy.mjs';
import * as flustered from './flustered.mjs';
import * as tapping from './tapping.mjs';
import * as squish from './squish.mjs';
import * as waiting from './waiting.mjs';
import * as typingLeft from './typingLeft.mjs';
import * as typingRight from './typingRight.mjs';
import * as reading from './reading.mjs';
import * as tea from './tea.mjs';
import * as gardening from './gardening.mjs';

export default {
  idle, wave, celebrate, happy, sleepy, flustered, tapping, squish, waiting, typingLeft, typingRight, reading, tea, gardening,
};
