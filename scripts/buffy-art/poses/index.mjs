// Every pose the art script draws, by pose name. Each module's default export
// is { back(), front?(), mittens }: back() draws poses/<name>.svg, under the
// outfit; front() draws poses/<name>-front.svg, over the head; mittens are her
// hands, as canvas circles.
import * as idle from './idle.mjs';
import * as wave from './wave.mjs';
import * as celebrate from './celebrate.mjs';

export default { idle, wave, celebrate };
