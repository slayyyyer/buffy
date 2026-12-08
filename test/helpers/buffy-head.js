// Buffy's head as the art script draws it, on her 512x640 canvas: the outline
// of her rim, and her headphone cups as boxes (a centre and a size), so a test
// can tell whether something sits on her head or out against the background.
// Also the plane geometry those tests share: points in polygons, near
// segments and outside boxes.
import { C, MIRROR, headOutline, toCanvas } from '../../scripts/buffy-art/lib/geometry.mjs';
import head from '../../scripts/buffy-art/parts/head.mjs';

export const RIM = headOutline().map(toCanvas);

// The left cup is drawn whole (its side and its ring) in the group #phone, in
// reference pixels, and the right cup is that group mirrored.
function cups() {
  const markup = head();
  if (!markup.includes(`<use href="#phone" xlink:href="#phone" transform="${MIRROR}"/>`)) throw new Error('the right cup no longer mirrors the left');
  const phone = markup.match(/<g id="phone"[^>]*>([\s\S]*?)<\/g>/)[1];
  const [x, y, width, height] = phone.match(/<rect x="(\S+)" y="(\S+)" width="(\S+)" height="(\S+)"/).slice(1).map(Number);
  const [cx, cy, rx, ry] = phone.match(/<ellipse cx="(\S+)" cy="(\S+)" rx="(\S+)" ry="(\S+)"/).slice(1).map(Number);
  const [left, right] = [Math.min(x, cx - rx), Math.max(x + width, cx + rx)];
  const [top, bottom] = [Math.min(y, cy - ry), Math.max(y + height, cy + ry)];
  return [[left, right], [2 * C - right, 2 * C - left]].map(([l, r]) => {
    const a = toCanvas([l, top]);
    const b = toCanvas([r, bottom]);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, width: b.x - a.x, height: b.y - a.y };
  });
}
export const CUPS = cups();

// Whether a point lies inside a polygon (a list of points).
export function inside({ x, y }, polygon) {
  let isIn = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [a, b] = [polygon[i], polygon[j]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) isIn = !isIn;
  }
  return isIn;
}

// How far a point lies from the segment a-b (from a, if a and b are one point).
export function segmentDistance(p, a, b) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

// How far a point lies outside a box given by its centre and size (0 inside it).
export function distanceToBox({ x, y }, box) {
  const dx = Math.max(0, Math.abs(x - box.x) - box.width / 2);
  const dy = Math.max(0, Math.abs(y - box.y) - box.height / 2);
  return Math.hypot(dx, dy);
}

// How far a point lies clear of her head: of her rim and both headphone cups.
// 0 on her head.
export function clearOfHead(p) {
  if (inside(p, RIM)) return 0;
  const rim = Math.min(...RIM.map((a, i) => segmentDistance(p, a, RIM[(i + 1) % RIM.length])));
  return Math.min(rim, ...CUPS.map((cup) => distanceToBox(p, cup)));
}
