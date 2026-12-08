// What her outfits are made of, shared by every outfit module so they match:
// the shadow cloth casts on her and the blurs its sheen is drawn with, satin
// shading, knit, sleeve caps with their ruffles or ribbing, puff sleeves,
// bodices and collars, waistbands, skirts with stitched hems, gowns belling
// out below her hips, pearls, and footwear drawn over her boots.
// Outfits are drawn in reference pixels, inside <g transform="${REF}">, as
// blue-princess.mjs is.
import { felt } from './felt.mjs';
import { blurFilter, n, pt, stops } from './svg.mjs';
import { BOOT, C, MIRROR } from './geometry.mjs';

// ---------------------------------------------------------------- shading
// The filters every outfit shares, as blue-princess's: `cloth`, the soft
// shadow its cloth casts on her, in the outfit's own shade; and, for satin,
// `sheen` and `sheenSoft`, the blurs its highlights are drawn with, the soft
// one only for an outfit that draws with it (`soft`). Knit and fleece have no
// sheen: their felt lights them.
export function clothFilters(shade, alpha = 0.28, { satin = true, soft = satin } = {}) {
  const shadow = `<filter id="cloth" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.4" flood-color="${shade}" flood-opacity="${alpha}"/></filter>`;
  return [shadow, ...(satin ? [blurFilter('sheen', 1.3)] : []), ...(soft ? [blurFilter('sheenSoft', 2.4)] : [])].join('\n');
}

// A highlight where satin catches the light: a blurred light stroke.
export const sheen = (d, { width = 3, opacity = 0.7, soft = false, color = '#fff' } = {}) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}" filter="url(#${soft ? 'sheenSoft' : 'sheen'})"/>`;

// A gradient down the drawing from y0 to y1, in its own units, so every shape
// it fills is shaded alike. `offsets` as stops() takes them ('0 .5 1').
export const down = (id, y0, y1, offsets, colors) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}">${stops(offsets, colors)}</linearGradient>`;

// Shading that rounds cloth towards her sides: `color` at `alpha` at x, fading
// out at her centre line and back in at the mirror of x. Fill a shape with it
// over its own fill.
export const sides = (id, color, x, alpha = 0.5) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="0" x2="${2 * C - x}" y2="0"><stop offset="0" stop-color="${color}" stop-opacity="${alpha}"/><stop offset=".5" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="${alpha}"/></linearGradient>`;

// A round gradient lit from its upper left, for a puff.
export const puffShade = (id, offsets, colors) => `<radialGradient id="${id}" cx=".36" cy=".3" r=".78">${stops(offsets, colors)}</radialGradient>`;

// ---------------------------------------------------------------- knit
// Knit and fleece: her own felt recipe, so the wool is as plush as she is,
// shading in the fabric's own `shade`, with its grain kept faint so it never
// turns to noise when she is small.
export const knit = (id, shade, { seed = 5, fuzz = 1.3, lift = 4 } = {}) =>
  felt(id, { fuzz, freq: 0.5, blur: 6, lift, shadow: shade, shadowAlpha: 0.4, shine: 0.36, rim: 0.22, grain: 0.95, seed, lite: 0.05, dark: 0.03 });

// A cable knitted down a column `width` wide round x, from y0 to y1: one twist
// of its rope every `pitch`. Stroke it in the knit's shadow, then again a
// little higher in its light, so it stands up off the knit.
export function cable(x, y0, y1, width, pitch) {
  const w = width / 2;
  const out = [];
  for (let y = y0; y + pitch <= y1 + 0.01; y += pitch) {
    out.push(`M${pt([x - w, y])} C${pt([x - w, y + pitch * 0.6])} ${pt([x + w, y + pitch * 0.4])} ${pt([x + w, y + pitch])}`);
  }
  return out.join(' ');
}

// Points along an arc round `centre` (angles in degrees, clockwise from +x, so
// 90 points straight down), along a quadratic curve and along a cubic one,
// from t = 0 to 1.
const polar = ([cx, cy], r, deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
export const onArc = (centre, r, from, to) => (t) => polar(centre, r, from + (to - from) * t);
export const onCurve = (a, c, b) => (t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * c[i] + t * t * b[i]);
export const onCubic = (a, b, c, d) => (t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);

// Ribbing: `count` lines across a band, each from a point on one edge to the
// point as far along the other (an edge is a function from 0..1 to a point).
export const ribs = (a, b, count) =>
  Array.from({ length: count }, (_, k) => (k + 0.5) / count).map((t) => `M${pt(a(t))} L${pt(b(t))}`).join(' ');

// ---------------------------------------------------------------- sleeves
// Where a sleeve caps her left shoulder: blue-princess's puff. Every pose's arm
// comes out from under a sleeve about this size. Much smaller, an arm's round
// end shows beside the bodice; much lower, waiting's mittens float on the skirt.
export const SHOULDER = { centre: [231, 302], r: 20 };

// The knit sleeve the cloud sweater and the tulip skirt's cardigan share: a
// puff larger and lower than SHOULDER, so it reaches over her arm's round end
// beside a knit body, and its cuff, a rimBand round its lower rim where her
// arm comes out; and the ribs across that cuff.
export const KNIT_SLEEVE = { centre: [229, 306], r: 23, cuff: { from: 72, to: 206, inner: 17.5, outer: 25.5 } };
const { centre: knitCentre, cuff: knitCuff } = KNIT_SLEEVE;
export const KNIT_CUFF_RIBS = ribs(onArc(knitCentre, knitCuff.inner, knitCuff.from, knitCuff.to), onArc(knitCentre, knitCuff.outer, knitCuff.from, knitCuff.to), 11);

// A band round part of a circle's rim, from `from` to `to` degrees, between
// radii `inner` and `outer`: a ruffle, a lace or ribbed cuff round a sleeve.
// Its outer edge is `bumps` scallops, each bulging `depth` past `outer`; with
// none, it is a plain arc, for ribbing.
export function rimBand(centre, { from, to, inner, outer, bumps = 0, depth = 0 }) {
  const large = to - from > 180 ? 1 : 0;
  let d = `M${pt(polar(centre, outer, from))}`;
  if (bumps) {
    // A quadratic bump's middle lies halfway between its control point and the
    // middle of its chord.
    const step = (to - from) / bumps;
    const control = 2 * (outer + depth) - outer * Math.cos((step * Math.PI) / 360);
    for (let k = 0; k < bumps; k += 1) d += ` Q${pt(polar(centre, control, from + (k + 0.5) * step))} ${pt(polar(centre, outer, from + (k + 1) * step))}`;
  } else d += ` A${n(outer)} ${n(outer)} 0 ${large} 1 ${pt(polar(centre, outer, to))}`;
  return `${d} L${pt(polar(centre, inner, to))} A${n(inner)} ${n(inner)} 0 ${large} 0 ${pt(polar(centre, inner, from))} Z`;
}

// A puff sleeve over her left shoulder, made as blue-princess's is: a round
// puff in `fill` (a puffShade gradient), two folds gathered down it in `fold`,
// a sheen across its top as bright as `shine` (none for knit, which has no
// sheen), and a `cuff` round its lower rim where her arm comes out: rimBand's
// options (blue-princess's span and radii unless given) with its `fill` and
// `edge`. The folds, sheen and cuff sit on the puff as blue-princess's sit on
// SHOULDER, grown or shrunk with it. Its parts, in drawing order, for a <g> to
// hold; mirror the <g> for the right sleeve.
export function puffSleeve({ fill, fold, shine = 0.85, cuff, centre = SHOULDER.centre, r = SHOULDER.r }) {
  const grow = r / SHOULDER.r;
  const at = (dx, dy) => pt([centre[0] + dx * grow, centre[1] + dy * grow]);
  const { fill: cuffFill, edge, ...band } = cuff;
  return [
    `<circle cx="${n(centre[0])}" cy="${n(centre[1])}" r="${n(r)}" fill="${fill}"/>`,
    `<path d="M${at(-2, -18)} Q${at(5, -7)} ${at(1, 5)} M${at(10.5, -10)} Q${at(16.5, -1)} ${at(12.5, 10)}" fill="none" stroke="${fold}" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>`,
    ...(shine ? [sheen(`M${at(-11, -10)} Q${at(-4.5, -17)} ${at(5.5, -15.5)}`, { width: 3, opacity: shine })] : []),
    `<path d="${rimBand(centre, { from: 66, to: 202, inner: 16 * grow, outer: 21 * grow, ...band })}" fill="${cuffFill}" stroke="${edge}" stroke-width=".8" stroke-linejoin="round"/>`,
  ];
}

// A frilled strap over her left shoulder, the cloud dress's: two tiers of
// ruffle fanning out from her armhole at FRILL, the smaller front tier drawn
// over the back one. The back tier reaches over her arm's round end as far as
// a puff sleeve does.
const FRILL = [248, 300];
const BACK_FRILL = rimBand(FRILL, { from: 118, to: 250, inner: 5, outer: 34, bumps: 5, depth: 3.4 });
const FRONT_FRILL = rimBand(FRILL, { from: 128, to: 250, inner: 4, outer: 23, bumps: 4, depth: 2.6 });

// A gradient for a frilled strap, lit from above her armhole, as puffShade is
// for a puff. `offsets` as stops() takes them.
export const frillShade = (id, offsets, colors) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(FRILL[0] - 12)}" cy="${n(FRILL[1] - 8)}" r="40">${stops(offsets, colors)}</radialGradient>`;

// A number as the outfits' own attributes write it, with no leading zero.
const short = (v) => `${v}`.replace(/^0\./, '.');

// The frilled strap's parts, in drawing order, for a <g> to hold; mirror the
// <g> for the right strap. Each tier is filled with `fill` (a frillShade
// gradient), then with `overlay` when given (a pattern, as the sundress's
// dots), and its last fill is piped with the tier's `edge`: a colour and a
// width. A tier's `folds`, a colour, a width and an opacity, gather it in
// towards her armhole; a tier may have none. The front tier casts a soft
// shadow in `shade` on the back one, and a sheen as bright as `shine` runs
// across the back tier's top.
export function frillStrap({ fill, overlay, shade, shine, back, front }) {
  const at = (dx, dy) => pt([FRILL[0] + dx, FRILL[1] + dy]);
  const tier = (d, { edge: [color, width] }) => {
    const fills = overlay ? [fill, overlay] : [fill];
    return fills.map((paint, i) => `<path d="${d}" fill="${paint}"${i === fills.length - 1 ? ` stroke="${color}" stroke-width="${short(width)}" stroke-linejoin="round"` : ''}/>`);
  };
  const folds = (d, { folds: spec }) => (spec ? [`<path d="${d}" fill="none" stroke="${spec[0]}" stroke-width="${short(spec[1])}" stroke-linecap="round" opacity="${short(spec[2])}"/>`] : []);
  return [
    ...tier(BACK_FRILL, back),
    ...folds(`M${at(-4, -2)} Q${at(-19, 0)} ${at(-32, -3)} M${at(-4, 4)} Q${at(-20, 12)} ${at(-28, 18)} M${at(-2, 8)} Q${at(-12, 20)} ${at(-17, 30)}`, back),
    `<path d="${FRONT_FRILL}" fill="${shade}" opacity=".35" transform="translate(.8 2)" filter="url(#sheen)"/>`,
    ...tier(FRONT_FRILL, front),
    ...folds(`M${at(-3, 0)} Q${at(-13, 3)} ${at(-19, 2)} M${at(-3, 5)} Q${at(-10, 12)} ${at(-14, 17)}`, front),
    sheen(`M${at(-12, -16)} Q${at(-23, -12)} ${at(-27, -1)}`, { width: 2.6, opacity: shine }),
  ];
}

// ---------------------------------------------------------------- bodices
// A bodice cut straight across under her chin, from x 247 to 317 at y 285,
// where her head is drawn over it, down to her waist at y `waist`, `half`
// either side of her centre line there.
export const straightBodice = (waist, half) =>
  `M247 285 L317 285 L${n(C + half)} ${n(waist)} L${n(C - half)} ${n(waist)} Z`;

// ---------------------------------------------------------------- collars
// A Peter Pan collar's left half, rounding out from her centre line under her
// chin, in `fill` with a fine `edge`; mirror it for the right half. Her head
// is drawn over its top.
export const collar = (fill, edge) =>
  `<path d="M282 287 C276 298 262 299.5 254.5 295 C250 292.5 250 287.5 252.5 285 L282 285 Z" fill="${fill}" stroke="${edge}" stroke-width=".9" stroke-linejoin="round"/>`;

// ---------------------------------------------------------------- waists
// A waistband round her waist at y `waist`, `half` either side of her centre
// line, from `above` over her waist to `below` under it, its lower ends
// leaning out by `flare`. Both its edges bow down at her front as her waist
// rounds towards us, through a point 4 below their ends, or `dip` below for
// its lower edge.
export const waistband = (waist, { half, above, below, flare, dip = 4 }) =>
  `M${n(C - half)} ${n(waist - above)} Q${C} ${n(waist - above + 4)} ${n(C + half)} ${n(waist - above)} L${n(C + half + flare)} ${n(waist + below)} Q${C} ${n(waist + below + dip)} ${n(C - half - flare)} ${n(waist + below)} Z`;

// ---------------------------------------------------------------- skirts
// A scalloped hem: `count` scallops, each bulging `depth` below y, drawn from
// x1 back to x0, to close a skirt drawn left to right along its waist.
export function scallopHem(x0, x1, y, depth, count) {
  const w = (x1 - x0) / count;
  let d = '';
  for (let k = 0; k < count; k += 1) d += ` Q${n(x1 - k * w - w / 2)} ${n(y + depth)} ${n(x1 - (k + 1) * w)} ${y}`;
  return d;
}

// An A-line skirt shaped as the default dress's: from her waist at y `top`,
// `waist` either side of her centre line, to a hem at y `hem`, `flare` further
// out each side, flaring most near the hem. Keep it no wider than the default
// dress's above canvas y 505 (reference y 348), so her arms show beside it.
// `hemEdge` draws the hem from its right end back to its left one; plain, it
// is straight.
export function skirt({ top, waist, hem, flare, hemEdge = (x0, x1, y) => ` L${n(x0)} ${y}` }) {
  const [left, right] = [C - waist, C + waist];
  const h = hem - top;
  return `M${n(left)} ${top} L${n(right)} ${top} C${n(right + 0.48 * flare)} ${n(top + 0.32 * h)} ${n(right + 0.85 * flare)} ${n(top + 0.68 * h)} ${n(right + flare)} ${hem}${hemEdge(left - flare, right + flare, hem)} C${n(left - 0.85 * flare)} ${n(top + 0.68 * h)} ${n(left - 0.48 * flare)} ${n(top + 0.32 * h)} ${n(left)} ${top} Z`;
}

// Where a gown may start to flare: canvas y 505, where the default dress's
// skirt is 73 either side of her centre line. Above it a skirt keeps no wider,
// so her arms show beside it.
export const HIP = { y: 348, half: 73 };

// A bell of cloth hung from her waist, as a gown's skirt and the tutu's
// layers are: straight across her waist at y `top`, `waist` either side of
// her centre line, down her right along two curves through the six points
// `right` (the second ending at the right end of its hem), back along the hem
// by `edge`, and up the mirror image of her right.
export function bell(top, waist, right, edge) {
  const left = right.map(([x, y]) => [2 * C - x, y]);
  const curve = (...points) => `C${points.map(pt).join(' ')}`;
  return `M${pt([C - waist, top])} L${pt([C + waist, top])} ${curve(...right.slice(0, 3))} ${curve(...right.slice(3))}${edge} ${curve(left[4], left[3], left[2])} ${curve(left[1], left[0], [C - waist, top])} Z`;
}

// Whether a point lies `depth` or more under the top edge of a bell drawn with
// `top`, `waist` and `right`: the edge read in short straight steps along the
// two curves bell() draws down her right, from the waist out to the hem's
// end. Her left mirrors her right.
export function underBell(top, waist, right, depth) {
  const edge = [[[C + waist, top], ...right.slice(0, 3)], right.slice(2)].flatMap((curve) => Array.from({ length: 33 }, (_, k) => onCubic(...curve)(k / 32)));
  return ([x, y]) => {
    const u = C + Math.abs(x - C);
    const j = edge.findIndex(([ex]) => ex >= u);
    if (j < 0) return false;
    if (j === 0) return y >= top + depth;
    const [[x0, y0], [x1, y1]] = [edge[j - 1], edge[j]];
    return y >= y0 + ((u - x0) / (x1 - x0)) * (y1 - y0) + depth;
  };
}

// A gown's skirt: from her waist at y `top`, `waist` either side of her centre
// line, out along the default dress's line to HIP, then down and out to a hem
// at y `hem`, below HIP, `half` either side, belling out most near the hem.
// `hemEdge` as skirt()'s.
export function gown({ top, waist, hem, half, hemEdge = (x0, x1, y) => ` L${n(x0)} ${y}` }) {
  const [h, drop] = [HIP.y - top, hem - HIP.y];
  // Its right side, a curve to HIP and another on to the hem, meeting smoothly.
  const right = [
    [C + waist + 0.55 * (HIP.half - waist), top + 0.3 * h],
    [C + HIP.half - 2, HIP.y - 0.35 * h],
    [C + HIP.half, HIP.y],
    [C + HIP.half + 0.08 * drop, HIP.y + 0.45 * drop],
    [C + half - 0.3 * (half - HIP.half), hem - 0.2 * drop],
    [C + half, hem],
  ];
  return bell(top, waist, right, hemEdge(C - half, C + half, hem));
}

// A hem of rounded petals, as scallopHem draws scallops: `count` petals, each
// bulging `depth` below y and a little wider than its share, so they overlap
// like a flower's.
export function petalHem(x0, x1, y, depth, count) {
  const w = (x1 - x0) / count;
  let d = '';
  for (let k = 0; k < count; k += 1) {
    const [from, to] = [x1 - k * w, x1 - (k + 1) * w];
    d += ` C${n(from + 0.12 * w)} ${n(y + (4 / 3) * depth)} ${n(to - 0.12 * w)} ${n(y + (4 / 3) * depth)} ${n(to)} ${y}`;
  }
  return d;
}

// A running stitch along a path: short dashes of thread.
export const stitches = (d, color, { width = 1, dash = '2.2 1.8', opacity = 0.85 } = {}) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-linecap="round" opacity="${opacity}"/>`;

// A pearl at a point, `r` round, lit from its upper left: a trim, a button.
// Fill it with pearlShade's gradient, `id`.
export const pearlShade = (id) => puffShade(id, '0 .6 1', ['#ffffff', '#fbf3ea', '#e0cfc0']);
export const pearl = ([x, y], r, id = 'pearl') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${id})"/>`;

// ---------------------------------------------------------------- footwear
// Footwear an outfit brings, drawn over her boots in their own outline, and a
// stroke past it so her felt boots never show round its fuzz: slippers, rain
// boots. Both feet are one felted group, lit from her upper left as her boots
// are. `upper` colours it top to bottom and `shade` its felt; a `sole` band
// runs along its bottom; `trim` is drawn on her left foot and mirrored.
export function footwear(id, { upper, shade, sole, soleTop = 398, trim = '', options = {} }) {
  const defs = [
    felt(`${id}Felt`, { fuzz: 1.2, blur: 7, lift: 5, shadow: shade, shadowAlpha: 0.42, shine: 0.4, rim: 0.2, seed: 9, grain: 0.9, lite: 0.05, dark: 0.03, ...options }),
    `<clipPath id="${id}Clip"><path d="${BOOT.outline}"/><path d="${BOOT.outline}" transform="${MIRROR}"/></clipPath>`,
    down(`${id}Upper`, 358, 409, '0 .55 1', upper),
  ].join('\n');
  const foot = (mirror) => `<path d="${BOOT.outline}"${mirror ? ` transform="${MIRROR}"` : ''} fill="url(#${id}Upper)" stroke="url(#${id}Upper)" stroke-width="3"/>`;
  const band = `M200 ${soleTop} Q242 ${soleTop + 3} 284 ${soleTop} L284 414 L200 414 Z`;
  const trimmed = trim ? `
  <g id="${id}Trim">${trim}</g>
  <use href="#${id}Trim" xlink:href="#${id}Trim" transform="${MIRROR}"/>` : '';
  const markup = `<g filter="url(#${id}Felt)">
  ${foot(false)}
  ${foot(true)}
  <g clip-path="url(#${id}Clip)">
    <path d="${band}" fill="${sole}"/>
    <path d="${band}" transform="${MIRROR}" fill="${sole}"/>
  </g>${trimmed}
</g>`;
  return { defs, markup };
}
