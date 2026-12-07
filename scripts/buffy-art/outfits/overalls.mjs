// The garden overalls: dusty rose felt overalls with gold topstitching, a bib
// on two straps fastened with gold buttons, a leaf-shaped pocket on the bib,
// and legs rolled up into cuffs over sage garden boots; under them, a cream
// tee with a sage neckband and puff sleeves banded in sage.
import { clothFilters, down, footwear, knit, puffShade, puffSleeve, sides, stitches } from '../lib/cloth.mjs';
import { C, MIRROR, REF } from '../lib/geometry.mjs';
import { svg } from '../lib/svg.mjs';

const WAIST = 316;
const tee = 'M247 285 L317 285 L323 318 L241 318 Z';
// Both legs, from her waist to their cuffs, parted between her boots. They
// round out over her hips as the default dress's skirt does, no wider, so
// they tuck in her arms' round ends and leave her arms in sight.
const legs = `M240 ${WAIST} L324 ${WAIST} L324.5 318.5 Q328 321.5 336.5 325 C343 328.5 350 333.5 353 341 C355 347 355.5 356 356.5 366 L356.5 370 L285.5 370 L284.5 357 Q282 352 279.5 357 L278.5 370 L207.5 370 L207.5 366 C208.5 356 209 347 211 341 C214 333.5 221 328.5 227.5 325 Q236 321.5 239.5 318.5 Z`;
// The tee's puff sleeve: a little larger than the default dress's, so it
// reaches down over her arm's round end where her hip rounds in.
const SLEEVE = { centre: [230, 304.5], r: 21.5 };
// The left leg's cuff, rolled up over the top of her boot.
const cuff = 'M205 361 Q242.5 365.5 280 361 L280.5 372.5 Q242.5 377 204.5 372.5 Z';
const BIB_TOP = 300;
const bib = `M255 ${BIB_TOP} L309 ${BIB_TOP} L312 ${WAIST + 2} L252 ${WAIST + 2} Z`;
// The left strap, from the bib's corner up over her shoulder.
const strap = `M255 ${BIB_TOP + 1} L262 ${BIB_TOP + 1} L257.5 288 L250 288 Z`;
// The leaf pocket, across the bib, with its stem, midrib and veins.
const leaf = 'M266.5 315.5 C269 304.5 283 298.5 298.5 302 C295 313.5 281 319 266.5 315.5 Z';
const veins = 'M263 318.5 Q264.5 316.5 266.5 315.5 Q282 309.5 296.5 303 M276 312 L275 306.5 M284 309 L283.5 304 M280.5 311 L285 314 M289 306.5 L293.5 308.5';

const boots = footwear('gardenBoot', {
  upper: ['#b3cba5', '#8fae81', '#6f8f63'],
  shade: '#3e5636',
  sole: '#5d7b52',
  trim: '<path d="M222 397 C219 386 222 376 228 371" fill="none" stroke="#eef6e6" stroke-width="3" stroke-linecap="round" opacity=".55"/>',
});

export default function draw() {
  return svg(
    [
      clothFilters('#6b3443', 0.26, { satin: false }),
      knit('roseFelt', '#8a4458', { seed: 13, fuzz: 1 }),
      boots.defs,
      down('rose', 298, 374, '0 .5 1', ['#efc0ca', '#dc9fb0', '#be7f92']),
      sides('roseSides', '#a35d72', 206, 0.4),
      down('roll', 360, 377, '0 1', ['#f8dbe2', '#ebbcc8']),
      down('tee', 285, 320, '0 1', ['#fffcf4', '#f2e5cd']),
      puffShade('teePuff', '0 .4 .8 1', ['#ffffff', '#fbf3e4', '#ecdcc0', '#dbc5a0']),
      down('leafFill', 301, 317, '0 1', ['#b6d3a6', '#80a571']),
      down('gold', 299, 307, '0 1', ['#ffe39a', '#d9a33a']),
    ].join('\n'),
    `
<g transform="${REF}">
  ${boots.markup}
  <g filter="url(#cloth)">
    <path d="${tee}" fill="url(#tee)"/>
    <path d="M261 291 Q${C} 300 303 291" fill="none" stroke="#9dbd8e" stroke-width="3.4" stroke-linecap="round"/>
    <g filter="url(#roseFelt)">
      <path d="${legs}" fill="url(#rose)"/>
      <path d="${legs}" fill="url(#roseSides)"/>
      <g id="cuff"><path d="${cuff}" fill="url(#roll)"/></g>
      <use href="#cuff" xlink:href="#cuff" transform="${MIRROR}"/>
      <g id="strap"><path d="${strap}" fill="url(#rose)"/></g>
      <use href="#strap" xlink:href="#strap" transform="${MIRROR}"/>
      <path d="${bib}" fill="url(#rose)"/>
      <path d="${bib}" fill="url(#roseSides)"/>
    </g>
    <path d="M209 366 Q242.5 370 280 366 M284 366 Q321.5 370 355 366" fill="none" stroke="#d9a0b0" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>
    <g fill="none" stroke="#e2ae52" stroke-width=".9" stroke-dasharray="2 1.6" stroke-linecap="round" opacity=".9">
      <path d="M257.5 ${BIB_TOP + 3} L306.5 ${BIB_TOP + 3} L309 ${WAIST} M255 ${WAIST} L257.5 ${BIB_TOP + 3}"/>
      <path d="M241.5 ${WAIST + 4.5} Q234.5 324.5 229.5 328 C223 332 216.5 337.5 214.5 344 C212.5 350.5 212 356 211.5 361 M322.5 ${WAIST + 4.5} Q329.5 324.5 334.5 328 C341 332 347.5 337.5 349.5 344 C351.5 350.5 352 356 352.5 361"/>
      <path d="M241 ${WAIST + 3.5} L323 ${WAIST + 3.5}"/>
      <path d="M282 ${WAIST + 4} L282 350"/>
    </g>
    <path d="${leaf}" fill="url(#leafFill)"/>
    <path d="${veins}" fill="none" stroke="#5e8752" stroke-width=".9" stroke-linecap="round"/>
    ${stitches(leaf, '#f4fbe9', { width: 0.7, dash: '1.4 1.2' })}
    <g id="button">
      <circle cx="258.5" cy="${BIB_TOP + 3.5}" r="2.9" fill="url(#gold)" stroke="#a8741c" stroke-width=".6"/>
    </g>
    <use href="#button" xlink:href="#button" transform="${MIRROR}"/>
    <g id="sleeve">
      ${puffSleeve({ ...SLEEVE, fill: 'url(#teePuff)', fold: '#cdb48d', shine: 0, cuff: { fill: '#a2c093', edge: '#7f9f72' } }).join('\n      ')}
    </g>
    <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  </g>
</g>
`,
  );
}
