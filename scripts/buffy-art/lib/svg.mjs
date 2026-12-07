// The text of a drawing: numbers, paths, small shapes and filters, and the SVG
// document around them. Every drawing carries its own filters and gradients on
// Buffy's 512x640 canvas, because each one is loaded as an image on its own.

export const n = (v) => Number(v.toFixed(2));
export const pt = ([x, y]) => `${n(x)} ${n(y)}`;

export const svg = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 640" width="512" height="640">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`;

// A gradient's stops: the offsets as written ('0 .55 1') and a colour for each.
export const stops = (offsets, colors) =>
  offsets.split(' ').map((offset, i) => `<stop offset="${offset}" stop-color="${colors[i]}"/>`).join('');

// A closed path through the points, each corner rounded by up to r.
export function roundPoly(pts, r) {
  let d = '';
  const N = pts.length;
  for (let i = 0; i < N; i += 1) {
    const p0 = pts[(i + N - 1) % N];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % N];
    const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const a = [p1[0] + ((p0[0] - p1[0]) * rr) / l1, p1[1] + ((p0[1] - p1[1]) * rr) / l1];
    const b = [p1[0] + ((p2[0] - p1[0]) * rr) / l2, p1[1] + ((p2[1] - p1[1]) * rr) / l2];
    d += `${i ? 'L' : 'M'}${pt(a)} Q${pt(p1)} ${pt(b)} `;
  }
  return `${d}Z`;
}

export function heartPath(cx, cy, w, h) {
  const x = (u) => n(cx + u * w);
  const y = (v) => n(cy + v * h);
  return `M${x(0)} ${y(0.5)} C${x(-0.12)} ${y(0.37)} ${x(-0.5)} ${y(0.12)} ${x(-0.5)} ${y(-0.17)} C${x(-0.5)} ${y(-0.42)} ${x(-0.29)} ${y(-0.54)} ${x(-0.14)} ${y(-0.5)} C${x(-0.06)} ${y(-0.48)} ${x(0)} ${y(-0.41)} ${x(0)} ${y(-0.32)} C${x(0)} ${y(-0.41)} ${x(0.06)} ${y(-0.48)} ${x(0.14)} ${y(-0.5)} C${x(0.29)} ${y(-0.54)} ${x(0.5)} ${y(-0.42)} ${x(0.5)} ${y(-0.17)} C${x(0.5)} ${y(0.12)} ${x(0.12)} ${y(0.37)} ${x(0)} ${y(0.5)} Z`;
}

// A five-pointed star, point up, `r` to its points and `inset` of that to the
// corners between them, every corner rounded by up to `round`.
export function starPath(cx, cy, r, { inset = 0.45, round = 0 } = {}) {
  const corners = Array.from({ length: 10 }, (_, k) => {
    const turn = -Math.PI / 2 + (k * Math.PI) / 5;
    const reach = k % 2 ? r * inset : r;
    return [cx + reach * Math.cos(turn), cy + reach * Math.sin(turn)];
  });
  return round ? roundPoly(corners, round) : `M${corners.map(pt).join(' L')} Z`;
}

// A four-pointed twinkle.
export function sparkle(cx, cy, r, color = '#fff', opacity = 1) {
  const s = r * 0.22;
  return `<path d="M${n(cx)} ${n(cy - r)} Q${n(cx + s)} ${n(cy - s)} ${n(cx + r)} ${n(cy)} Q${n(cx + s)} ${n(cy + s)} ${n(cx)} ${n(cy + r)} Q${n(cx - s)} ${n(cy + s)} ${n(cx - r)} ${n(cy)} Q${n(cx - s)} ${n(cy - s)} ${n(cx)} ${n(cy - r)} Z" fill="${color}" opacity="${opacity}"/>`;
}

export const blurFilter = (id, s) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;

// An id that is the same on every run and differs between different contents,
// so two parts built by one helper can share a drawing without their ids clashing.
export function uid(prefix, text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${prefix}${(hash >>> 0).toString(36)}`;
}
