// What a drawing paints, read from its SVG text: every shape as outlines on
// the canvas, through the transforms of the groups and <use>s round it, and
// none drawn at opacity 0. It understands what the art script writes, and
// throws on a tag, an element or a path command it does not know rather than
// let a shape go unseen.
import { inside, segmentDistance } from './buffy-head.js';

const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const numbers = (text) => (text.match(NUMBER) ?? []).map(Number);

// ---------------------------------------------------------------- elements
// The SVG as a tree. Each element has its name, its attributes, its children,
// its parent, and the text it was read from.
function elements(svg) {
  const root = { name: '', attrs: {}, children: [], parent: null, text: svg };
  let open = root;
  const read = new Set();
  for (const { 0: tag, 1: close, 2: name, 3: attrs, 4: selfClosing, index } of svg.matchAll(/<(\/?)([\w:]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    read.add(index);
    if (close) {
      open.text = svg.slice(open.start, index + tag.length);
      open = open.parent;
      continue;
    }
    const pairs = [...attrs.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]);
    const element = { name, attrs: Object.fromEntries(pairs), children: [], parent: open, start: index, text: tag };
    open.children.push(element);
    if (!selfClosing) open = element;
  }
  // Any other tag, such as one with its attributes in single quotes, would
  // hide what it draws. Comments and the XML declaration draw nothing.
  for (const { 0: tag, index } of svg.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|</g)) {
    if (tag === '<' && !read.has(index)) throw new Error(`svg-shapes cannot read the tag ${svg.slice(index, index + 60)}`);
  }
  return root;
}

const descendants = (element) => element.children.flatMap((child) => [child, ...descendants(child)]);
const idsOf = (root) => new Map(descendants(root).filter(({ attrs }) => attrs.id).map((element) => [element.attrs.id, element]));
const target = (attribute) => attribute?.match(/^(?:url\()?#([^)]+)\)?$/)?.[1];

// ---------------------------------------------------------------- transforms
const times = ([a, b, c, d, e, f], [g, h, i, j, k, l]) => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
const STEPS = {
  matrix: (...m) => m,
  translate: (x, y = 0) => [1, 0, 0, 1, x, y],
  scale: (x, y = x) => [x, 0, 0, y, 0, 0],
  rotate: (degrees, x = 0, y = 0) => {
    const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    return [cos, sin, -sin, cos, x - x * cos + y * sin, y - x * sin - y * cos];
  },
};
const transformOf = (text = '') => [...text.matchAll(/(\w+)\(([^)]*)\)/g)].reduce((m, [, step, values]) => times(m, STEPS[step](...numbers(values))), [1, 0, 0, 1, 0, 0]);
const place = ([a, b, c, d, e, f]) => ({ x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f });

// ---------------------------------------------------------------- outlines
const CURVE = 24; // the steps a curve is read in
const steps = (count, point) => Array.from({ length: count }, (_, k) => point((k + 1) / count));

// The points of an elliptical arc from one point to another, by SVG's rules.
function arc(from, [rx, ry, degrees, large, sweep, x, y]) {
  const turn = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [dx, dy] = [(from.x - x) / 2, (from.y - y) / 2];
  const [ux, uy] = [cos * dx + sin * dy, cos * dy - sin * dx];
  const grow = Math.max(1, Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2));
  const [a, b] = [rx * grow, ry * grow];
  const side = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (a * b) ** 2 / ((a * uy) ** 2 + (b * ux) ** 2) - 1));
  const [cx, cy] = [(side * a * uy) / b, (-side * b * ux) / a];
  const start = Math.atan2((uy - cy) / b, (ux - cx) / a);
  const swing = (Math.atan2((-uy - cy) / b, (-ux - cx) / a) - start + 4 * Math.PI) % (2 * Math.PI);
  const all = sweep ? swing : swing - 2 * Math.PI;
  return steps(CURVE, (t) => {
    const [px, py] = [cx + a * Math.cos(start + all * t), cy + b * Math.sin(start + all * t)];
    return { x: cos * px - sin * py + (from.x + x) / 2, y: sin * px + cos * py + (from.y + y) / 2 };
  });
}

// The subpaths of a path, each a list of points; a closed one ends where it started.
function subpaths(d) {
  const out = [];
  const tokens = d.match(new RegExp(`[a-z]|${NUMBER.source}`, 'gi'));
  let command = null;
  let last = null;
  const read = (count) => Array.from({ length: count }, () => Number(tokens.shift()));
  const line = (points) => out[out.length - 1].push(...points);
  while (tokens.length) {
    if (/[a-z]/i.test(tokens[0])) command = tokens.shift();
    const from = last;
    if (command === 'Z') line([out[out.length - 1][0]]);
    else if (command === 'M') {
      const [x, y] = read(2);
      out.push([{ x, y }]);
      command = 'L';
    } else if (command === 'L') {
      const [x, y] = read(2);
      line([{ x, y }]);
    } else if (command === 'H') line([{ x: read(1)[0], y: from.y }]);
    else if (command === 'V') line([{ x: from.x, y: read(1)[0] }]);
    else if (command === 'Q') {
      const [cx, cy, x, y] = read(4);
      const at = (a, b, c, t) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
      line(steps(CURVE, (t) => ({ x: at(from.x, cx, x, t), y: at(from.y, cy, y, t) })));
    } else if (command === 'C') {
      const [bx, by, cx, cy, x, y] = read(6);
      const at = (a, b, c, e, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e;
      line(steps(CURVE, (t) => ({ x: at(from.x, bx, cx, x, t), y: at(from.y, by, cy, y, t) })));
    } else if (command === 'A') line(arc(from, read(7)));
    else throw new Error(`svg-shapes does not read the path command ${command}`);
    last = out[out.length - 1].at(-1);
  }
  return out;
}

const circle = (cx, cy, rx, ry) => {
  const points = steps(4 * CURVE, (t) => ({ x: cx + rx * Math.cos(2 * Math.PI * t), y: cy + ry * Math.sin(2 * Math.PI * t) }));
  return [points.at(-1), ...points];
};

function box({ x = 0, y = 0, width, height, rx = 0, ry = rx }) {
  const [left, top, right, bottom] = [Number(x), Number(y), Number(x) + Number(width), Number(y) + Number(height)];
  const [a, b] = [Number(rx), Number(ry)];
  const corner = (cx, cy, from) => steps(CURVE, (t) => ({ x: cx + a * Math.cos(from + (t * Math.PI) / 2), y: cy + b * Math.sin(from + (t * Math.PI) / 2) }));
  const points = [
    ...corner(left + a, top + b, Math.PI),
    ...corner(right - a, top + b, 1.5 * Math.PI),
    ...corner(right - a, bottom - b, 0),
    ...corner(left + a, bottom - b, 0.5 * Math.PI),
  ];
  return [points.at(-1), ...points];
}

const SHAPES = {
  path: ({ d }) => subpaths(d),
  rect: (attrs) => [box(attrs)],
  circle: ({ cx = 0, cy = 0, r }) => [circle(Number(cx), Number(cy), Number(r), Number(r))],
  ellipse: ({ cx = 0, cy = 0, rx, ry }) => [circle(Number(cx), Number(cy), Number(rx), Number(ry))],
};

// The points of a line, one at least every unit.
export function dense(points) {
  return points.flatMap((a, i) => {
    const b = points[i + 1] ?? a;
    const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
    return Array.from({ length: count }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / count, y: a.y + ((b.y - a.y) * k) / count }));
  });
}

// ---------------------------------------------------------------- what is painted
// Every shape an SVG paints, in the order it paints them:
//   ids       the ids of the groups it sits in, outermost first, then its own
//   outlines  its outlines on the canvas, a point at least every unit
//   filled    whether it is filled in
//   half      how far its stroke reaches past its outlines (0 with no stroke)
//   clips     the outlines of each clip path round it
// The outlines are the shape's own, before any clip.
export function shapesIn(svg) {
  const root = elements(svg);
  const byId = idsOf(root);
  const out = [];
  const paint = (element, around, groups, style, clipped) => {
    const { name, attrs, children } = element;
    if (name === 'defs' || Number(attrs.opacity ?? 1) === 0) return;
    // A <use> draws what it refers to moved by its x and y, after its own transform.
    const moved = name === 'use' ? STEPS.translate(Number(attrs.x ?? 0), Number(attrs.y ?? 0)) : STEPS.translate(0);
    const matrix = times(times(around, transformOf(attrs.transform)), moved);
    const ids = attrs.id ? [...groups, attrs.id] : groups;
    const { fill = style.fill, stroke = style.stroke } = attrs;
    const width = Number(attrs['stroke-width'] ?? style.width);
    const outline = (shape) => SHAPES[shape.name](shape.attrs).map((points) => points.map(place(times(matrix, transformOf(shape === element ? '' : shape.attrs.transform)))));
    const clip = byId.get(target(attrs['clip-path']));
    const clips = clip ? [...clipped, clip.children.flatMap(outline)] : clipped;
    if (SHAPES[name]) {
      const size = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]));
      out.push({ ids, outlines: outline(element).map(dense), filled: fill !== 'none', half: stroke === 'none' ? 0 : (width / 2) * size, clips });
    } else if (name === 'use') {
      paint(byId.get(target(attrs.href)), matrix, ids, { fill, stroke, width }, clips);
    } else if (name === 'svg' || name === 'g') {
      for (const child of children) paint(child, matrix, ids, { fill, stroke, width }, clips);
    } else throw new Error(`svg-shapes does not read <${name}>`);
  };
  for (const child of root.children) paint(child, [1, 0, 0, 1, 0, 0], [], { fill: '#000', stroke: 'none', width: 1 }, []);
  return out;
}

// Whether a shape paints a point of the canvas.
export function covers({ outlines, filled, half, clips }, p) {
  if (!clips.every((clip) => clip.some((points) => inside(p, points)))) return false;
  if (filled && outlines.some((points) => inside(p, points))) return true;
  return half > 0 && outlines.some((points) => points.some((a, i) => segmentDistance(p, a, points[i + 1] ?? a) <= half));
}

// The share of a circle that shapes paint, from 0 to 1.
export function share({ x, y, r }, shapes) {
  const points = [];
  for (let dx = -r; dx <= r; dx += 2) {
    for (let dy = -r; dy <= r; dy += 2) if (Math.hypot(dx, dy) <= r) points.push({ x: x + dx, y: y + dy });
  }
  return points.filter((p) => shapes.some((shape) => covers(shape, p))).length / points.length;
}

// ---------------------------------------------------------------- parts
// The part of an SVG with this id, as everything its look depends on: its own
// text, the text of all it refers to, and the tags of the groups round it.
// null when the SVG has no such part.
export function partOf(svg, id) {
  const root = elements(svg);
  const byId = idsOf(root);
  const part = byId.get(id);
  if (!part) return null;
  const refers = new Map();
  const gather = ({ text }) => {
    for (const [, to] of text.matchAll(/(?:url\(|\shref=")#([^)"]+)/g)) {
      if (refers.has(to)) continue;
      refers.set(to, byId.get(to).text);
      gather(byId.get(to));
    }
  };
  gather(part);
  const around = [];
  for (let up = part.parent; up.parent; up = up.parent) around.push([up.name, up.attrs]);
  return { text: part.text, refers: [...refers], around };
}

// The path that cuts the part with this id: the path inside the nearest
// clip-path or mask (`by`) round it. null when nothing cuts it.
export function cutRound(svg, id, by) {
  const root = elements(svg);
  const byId = idsOf(root);
  for (let up = byId.get(id)?.parent; up; up = up.parent) {
    const cutter = byId.get(target(up.attrs[by]));
    if (cutter) return cutter.children.find(({ name }) => name === 'path').attrs.d;
  }
  return null;
}
