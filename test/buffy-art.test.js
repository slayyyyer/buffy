import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { loadClassic } from './helpers/classic.js';
import { clearOfHead } from './helpers/buffy-head.js';
import { drawAll } from '../scripts/buffy-art/draw.mjs';
import * as palette from '../scripts/buffy-art/lib/palette.mjs';
import { arm, cut } from '../scripts/buffy-art/lib/arms.mjs';
import {
  ABOVE_CHIN,
  CROWN,
  EYES,
  FACE_BOX,
  HEAD_BOX,
  IDLE_ARM,
  IDLE_HANDS,
  MIRROR,
  PIXEL_GRID,
  REF,
  SCALE,
  SCREEN,
  flip,
  headOutline,
  toCanvas,
} from '../scripts/buffy-art/lib/geometry.mjs';
import poses from '../scripts/buffy-art/poses/index.mjs';

const { BUFFY_MANIFEST: manifest } = loadClassic(new URL('../overlay/characters/manifest.js', import.meta.url));
// The manifest comes from another realm: copy it into this one for strict comparisons.
const buffy = JSON.parse(JSON.stringify(manifest.characters.find((c) => c.id === 'buffy')));

// How far a point lies outside a box given by its centre and size (0 inside it).
function distanceToBox({ x, y }, box) {
  const dx = Math.max(0, Math.abs(x - box.x) - box.width / 2);
  const dy = Math.max(0, Math.abs(y - box.y) - box.height / 2);
  return Math.hypot(dx, dy);
}

// Where a point of an arm's own drawing (around its middle, mitten towards -x)
// lands on the canvas, through the arm's placing transform.
function onCanvas(markup, [x, y]) {
  const [, tx, ty, deg, over] = markup.match(/<g transform="translate\((\S+) (\S+)\) rotate\(([^)]+)\)( scale\(1 -1\))?">/);
  const turn = (Number(deg) * Math.PI) / 180;
  const v = over ? -y : y;
  return toCanvas([Number(tx) + x * Math.cos(turn) - v * Math.sin(turn), Number(ty) + x * Math.sin(turn) + v * Math.cos(turn)]);
}

// The ids that sit inside a clipped or masked group: a <use> of one draws it
// without that cut.
function clippedIds(svg) {
  const open = [];
  const ids = new Set();
  for (const [, close, attrs, selfClosing] of svg.matchAll(/<(\/?)[\w:]+([^>]*?)(\/?)>/g)) {
    if (close) {
      open.pop();
      continue;
    }
    const id = attrs.match(/\sid="([^"]+)"/)?.[1];
    if (id && open.some((a) => /\s(clip-path|mask)="/.test(a))) ids.add(id);
    if (!selfClosing) open.push(attrs);
  }
  return ids;
}

// Every arm drawn in an SVG, on the canvas: its shoulder and hand (the middles
// of its capsule's two round ends) and its radius.
function armsIn(svg) {
  return [...svg.matchAll(/<g transform="translate\([^"]+">\s*<path d="M(\S+) -22 L(\S+) -22 A(\S+) /g)].map(([placed, hand, shoulder, r]) => ({
    hand: onCanvas(placed, [Number(hand), 0]),
    shoulder: onCanvas(placed, [Number(shoulder), 0]),
    r: Number(r) * SCALE,
  }));
}
const raisedArms = (svg) => armsIn(svg).filter(({ hand }) => !IDLE_HANDS.some((h) => Math.hypot(h.x - hand.x, h.y - hand.y) < 0.1));
const at = ({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`;

// The corners of a path drawn with M, L, H and V, as canvas points.
function corners(d) {
  const out = [];
  for (const [, cmd, a, b] of d.matchAll(/([MLHV])(-?[\d.]+)(?: (-?[\d.]+))?/g)) {
    const last = out[out.length - 1];
    out.push(cmd === 'V' ? { x: last.x, y: Number(a) } : cmd === 'H' ? { x: Number(a), y: last.y } : { x: Number(a), y: Number(b) });
  }
  return out;
}

function inside({ x, y }, polygon) {
  let isIn = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [a, b] = [polygon[i], polygon[j]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) isIn = !isIn;
  }
  return isIn;
}

// Points round a circle, or round the arc between two angles.
function ring({ x, y }, r, from = 0, to = 2 * Math.PI) {
  return Array.from({ length: 37 }, (_, k) => {
    const t = from + ((to - from) * k) / 36;
    return { x: x + r * Math.cos(t), y: y + r * Math.sin(t) };
  });
}

// How far a point lies from the segment a-b.
function segmentDistance(p, a, b) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

test('the art script reproduces every drawing it owns', async () => {
  for (const [rel, svg] of await drawAll()) {
    // The script writes LF; a Windows checkout may have turned it into CRLF.
    const file = fs.readFileSync(new URL(`../overlay/characters/buffy/${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    // assert.ok, not assert.equal: a failure names the file instead of printing both drawings.
    assert.ok(file === svg, `${rel} differs from what the art script draws: run npm run art:buffy`);
  }
});

test('the art script is repeatable', async () => {
  assert.deepEqual([...(await drawAll())], [...(await drawAll())]);
});

test('every drawing is self-contained', async () => {
  for (const [rel, svg] of await drawAll()) {
    assert.ok(svg.startsWith('<svg'), `${rel} is an SVG`);
    assert.ok(svg.includes('viewBox="0 0 512 640"'), `${rel} is drawn on the 512x640 canvas`);
    assert.ok(!/undefined|NaN/.test(svg), `${rel} has no undefined or NaN in it`);
    const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, target] of svg.matchAll(/\bhref="([^"]*)"/g)) {
      assert.ok(target.startsWith('#') && ids.has(target.slice(1)), `${rel} links to ${target}`);
    }
    for (const [, target] of svg.matchAll(/url\(([^)]*)\)/g)) {
      assert.ok(target.startsWith('#') && ids.has(target.slice(1)), `${rel} uses url(${target})`);
    }
  }
});

test("Buffy's manifest matches the art geometry", () => {
  assert.deepEqual(buffy.face, FACE_BOX);
  assert.deepEqual(buffy.headBox, HEAD_BOX);
  assert.deepEqual(buffy.pixelFace, PIXEL_GRID);
});

test("Buffy's manifest draws the art script's head, and her idle arms in compact", () => {
  assert.equal(buffy.head, 'buffy/head.svg');
  assert.equal(buffy.compactPose, 'idle');
});

test('the art script draws her body, head, idle arms and the blue princess dress', async () => {
  const all = await drawAll();
  for (const rel of ['base.svg', 'head.svg', 'poses/idle.svg', 'outfits/blue-princess.svg']) assert.ok(all.has(rel), rel);
});

test('every front part is in the manifest, and every manifest front part is drawn', async () => {
  const drawn = [...(await drawAll()).keys()].filter((rel) => rel.endsWith('-front.svg'));
  const listed = Object.entries(buffy.posesFront).map(([pose, asset]) => {
    assert.equal(asset, `buffy/poses/${pose}-front.svg`, `${pose}'s front part`);
    return asset.replace(/^buffy\//, '');
  });
  assert.deepEqual(drawn.sort(), listed.sort());
});

test("her idle arm is the mock's, with a mitten at each idle hand", () => {
  const { markup, mitten } = arm({ ...IDLE_ARM, seed: 8 });
  // The mock drew this limb around (198.5, 330) in reference pixels, turned -14°.
  assert.ok(markup.includes('<g transform="translate(198.5 330) rotate(-14)">'), 'placed and turned as the mock');
  assert.ok(markup.includes('<path d="M-5 -22 L5 -22 A22 22 0 0 1 5 22 L-5 22 A22 22 0 0 1 -5 -22 Z"'), "the mock's capsule");
  assert.ok(markup.includes('d="M-1 -30 Q-8 -22.5 -1.5 -15 Q-8.5 -7.5 -1.5 0 Q-8.5 7.5 -1.5 15 Q-8 22.5 -1 30 L40 30 L40 -30 Z"'), "the mock's cuff");
  assert.deepEqual(mitten, { ...IDLE_HANDS[0], r: 28.6 });
  assert.deepEqual(poses.idle.default.mittens, IDLE_HANDS.map((hand) => ({ ...hand, r: 28.6 })));
});

test('an arm cut in two keeps the whole felted arm on both sides of the cut', () => {
  const { markup } = arm({ ...IDLE_ARM, seed: 8 });
  const inFront = 'M100 440 H200 V520 H100 Z';
  const halves = cut(markup, inFront);
  const cutOf = (half, attribute, element) => {
    // The cut wraps the arm, so the felt filter inside sees the whole arm.
    const [, id, inside] = half.match(new RegExp(`<g ${attribute}="url\\(#([^)]+)\\)">([\\s\\S]*)</g>$`)) || [];
    assert.equal(inside, markup);
    return half.match(new RegExp(`<${element} id="${id}"([^>]*)>([\\s\\S]*?)</${element}>`)).slice(1);
  };
  assert.deepEqual(cutOf(halves.front, 'clip-path', 'clipPath'), ['', `<path d="${inFront}"/>`]);
  // The back is the whole canvas but the front, and runs 3 units under the
  // front's edge so the two antialiased edges leave no hairline between them.
  assert.deepEqual(cutOf(halves.back, 'mask', 'mask'), [
    ' maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="640"',
    `<rect width="512" height="640" fill="#fff"/><path d="${inFront}" fill="#000" stroke="#fff" stroke-width="6"/>`,
  ]);
});

test('an arm reaching to her right is the mirror image of one reaching to her left', () => {
  const left = arm({ ...IDLE_ARM, seed: 8 });
  const right = arm({ shoulder: flip(IDLE_ARM.shoulder), hand: flip(IDLE_ARM.hand), seed: 8 });
  const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.05;
  // The mitten's round end lands on the hand.
  const end = (markup) => onCanvas(markup, [Number(markup.match(/<path d="M(\S+) -22 L/)[1]), 0]);
  assert.ok(near(end(left.markup), IDLE_ARM.hand), 'the left mitten is at its hand');
  assert.ok(near(end(right.markup), flip(IDLE_ARM.hand)), 'the right mitten is at its hand');
  // It is drawn turned over, so its sheen lands where the left one's would in a mirror: on top.
  const sheen = (markup) => onCanvas(markup, markup.match(/<ellipse cx="(\S+)" cy="(\S+)"/).slice(1).map(Number));
  const [a, b] = [sheen(left.markup), sheen(right.markup)];
  assert.ok(near(b, flip(a)), `the right sheen at ${b.x},${b.y} mirrors the left one at ${a.x},${a.y}`);
  assert.ok(a.y < IDLE_ARM.hand.y, 'the sheen sits above the hand');
  assert.ok(right.markup.includes(' scale(1 -1)">'), 'turned over');
});

test('her eyes, idle hands and crown sit where the plan puts them', () => {
  const within = (p, [x, y], tolerance) => Math.hypot(p.x - x, p.y - y) <= tolerance;
  assert.ok(within(EYES[0], [190, 350], 1) && within(EYES[1], [322, 350], 1), `eyes at ${JSON.stringify(EYES)}`);
  // The plan's idle arms are the arms' middles; a hand is the middle of its
  // mitten's round end, about 6 px further out along the arm. 8 px admits that.
  const [left, right] = IDLE_HANDS;
  assert.ok(within(left, [147, 482], 8) && left.x < 147, `left idle hand at ${left.x},${left.y}`);
  assert.ok(within(right, [365, 482], 8) && right.x > 365, `right idle hand at ${right.x},${right.y}`);
  // The crown is the top of her head, on her centre line (the head spans y 123-433).
  assert.ok(within(CROWN, [256, 123], 1), `crown at ${CROWN.x},${CROWN.y}`);
});

test('no drawing carries an empty defs', async () => {
  for (const [rel, svg] of await drawAll()) assert.ok(!svg.includes('<defs></defs>'), rel);
});

test('no drawing reuses a part from inside a cut', async () => {
  // A <use> of a cut arm's own id would draw the whole arm, uncut.
  const { markup } = arm({ ...IDLE_ARM, seed: 8, id: 'probe' });
  for (const half of Object.values(cut(markup, 'M0 0 H10 V10 Z'))) assert.ok(clippedIds(half).has('probe'), 'the arm sits inside its cut');
  for (const [rel, svg] of await drawAll()) {
    const clipped = clippedIds(svg);
    for (const [, target] of svg.matchAll(/<use href="#([^"]+)"/g)) {
      assert.ok(!clipped.has(target), `${rel} draws #${target} without the cut around it`);
    }
  }
});

test('no pose puts a mitten on the screen', () => {
  for (const [name, { default: pose }] of Object.entries(poses)) {
    for (const m of pose.mittens) {
      assert.ok(distanceToBox(m, FACE_BOX) > m.r, `${name} mitten at ${m.x},${m.y}`);
    }
  }
});

test('the art script draws wave and celebrate', async () => {
  const all = await drawAll();
  // Raised mittens cross in front of her head, so each has a front part too.
  for (const pose of ['wave', 'celebrate']) {
    for (const rel of [`poses/${pose}.svg`, `poses/${pose}-front.svg`]) assert.ok(all.has(rel), rel);
  }
});

test('her raised mittens rest in front of her lower head', () => {
  const lowerHead = { ...HEAD_BOX, y: HEAD_BOX.y + HEAD_BOX.height / 4, height: HEAD_BOX.height / 2 };
  const head = headOutline().map(toCanvas);
  // Wave raises one mitten and celebrate both; a mitten left down hangs where idle's does.
  for (const [name, count] of [['wave', 1], ['celebrate', 2]]) {
    const raised = (poses[name]?.default.mittens ?? []).filter((m) => !IDLE_HANDS.some((h) => h.x === m.x && h.y === m.y));
    assert.equal(raised.length, count, `${name} raises ${count}`);
    for (const m of raised) {
      assert.equal(distanceToBox(m, lowerHead), 0, `${name} mitten at ${m.x},${m.y}`);
      // All of it on her head, so it rests in front of it rather than hanging below her chin.
      assert.ok(ring(m, m.r).every((p) => inside(p, head)), `${name} mitten at ${at(m)} hangs below her head`);
    }
  }
});

test("her raised arms' shoulders are tucked into the sleeves of her default dress", async () => {
  const all = await drawAll();
  // The dress's puff sleeves, as drawn: the left one in reference pixels, the right one its mirror image.
  const dress = all.get(`outfits/${buffy.defaultLook.outfit}.svg`);
  assert.ok(dress.includes(`<g transform="${REF}"`), 'the dress is drawn in reference pixels');
  assert.ok(dress.includes(`<use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>`), 'the right sleeve mirrors the left');
  const [cx, cy, r] = dress.match(/<g id="sleeve">\s*<circle cx="(\S+)" cy="(\S+)" r="(\S+)"/).slice(1).map(Number);
  const puffs = [{ ...toCanvas([cx, cy]), r: r * SCALE }];
  puffs.push(flip(puffs[0]));
  const cut = corners(ABOVE_CHIN);
  for (const [name, count] of [['wave', 1], ['celebrate', 2]]) {
    const raised = raisedArms(all.get(`poses/${name}.svg`));
    assert.equal(raised.length, count, `${name} raises ${count}`);
    for (const { shoulder, hand, r: radius } of raised) {
      const puff = puffs[shoulder.x < 256 ? 0 : 1];
      const depth = puff.r - Math.hypot(shoulder.x - puff.x, shoulder.y - puff.y);
      assert.ok(depth > 0, `${name}: the shoulder at ${at(shoulder)} is ${(-depth).toFixed(1)} outside the puff at ${at(puff)}`);
      // The shoulder's round end, the half circle away from the hand, stays
      // under the cut along her chin, so it is never drawn over her head.
      const away = Math.atan2(shoulder.y - hand.y, shoulder.x - hand.x);
      for (const p of ring(shoulder, radius, away - Math.PI / 2, away + Math.PI / 2)) {
        assert.ok(!inside(p, cut), `${name}: the shoulder's round end reaches ${at(p)}, above her chin`);
      }
    }
  }
});

test('no raised arm reaches the screen or its bezel', async () => {
  const all = await drawAll();
  // The bezel is a stroke round the screen's outline, as the head draws it.
  const stroke = all.get('head.svg').match(new RegExp(`<path d="${SCREEN}" fill="([^"]+)" stroke="\\1" stroke-width="(\\S+)"`));
  assert.ok(stroke, 'the head draws a bezel round the screen');
  const bezel = Number(stroke[2]) / 2;
  const screen = corners(SCREEN);
  // The screen's outline, a point at least every unit.
  const outline = screen.flatMap((a, i) => {
    const b = screen[(i + 1) % screen.length];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
    return Array.from({ length: steps }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps }));
  });
  for (const name of ['wave', 'celebrate']) {
    for (const { shoulder, hand, r } of raisedArms(all.get(`poses/${name}.svg`))) {
      assert.ok(!inside(hand, screen) && !inside(shoulder, screen), `${name}: an arm ends on the screen`);
      const gap = Math.min(...outline.map((p) => segmentDistance(p, shoulder, hand))) - r - bezel;
      assert.ok(gap > 0, `${name}: the arm to ${at(hand)} reaches ${(-gap).toFixed(1)} onto the screen's bezel`);
    }
  }
});

// The curves in the group with this id, as points along each: every path in
// it is one quadratic curve (M x y Q x y x y) in canvas units, stroked as the
// path or else the group says.
function curvesIn(svg, id) {
  const [, attrs = '', body = ''] = svg.match(new RegExp(`<g id="${id}"([^>]*)>([\\s\\S]*?)</g>`)) || [];
  const attr = (text, name) => text.match(new RegExp(`\\s${name}="([^"]+)"`))?.[1];
  const along = (a, b, c, t) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
  return [...body.matchAll(/<path d="M(\S+) (\S+) Q(\S+) (\S+) (\S+) (\S+)"([^>]*)>/g)].map(([, ...rest]) => {
    const [x0, y0, cx, cy, x1, y1] = rest.slice(0, 6).map(Number);
    return {
      points: Array.from({ length: 21 }, (_, k) => ({ x: along(x0, cx, x1, k / 20), y: along(y0, cy, y1, k / 20) })),
      stroke: attr(rest[6], 'stroke') ?? attr(attrs, 'stroke'),
      width: Number(attr(rest[6], 'stroke-width') ?? attr(attrs, 'stroke-width')),
    };
  });
}

test('her waving mitten has two or three felt motion lines beside it, out against the background', async () => {
  // In the front part, drawn over her outfit and head, so nothing hides them.
  const front = (await drawAll()).get('poses/wave-front.svg');
  const lines = curvesIn(front, 'waveLines');
  assert.ok(lines.length >= 2 && lines.length <= 3, `wave draws ${lines.length} motion lines`);
  // Their felt filter reaches a share of the group's box past each side, and
  // that box leaves the strokes out: it must reach past the strokes' round
  // ends (and the fuzz), or it clips them flat.
  const filter = front.match(/<g id="waveLines" filter="url\(#([^)]+)\)"/)?.[1];
  const region = front.match(new RegExp(`<filter id="${filter}" x="(\\S+)%" y="(\\S+)%" width="(\\S+)%" height="(\\S+)%"`))?.slice(1).map(Number);
  assert.ok(region, 'the motion lines are felted');
  const points = lines.flatMap((line) => line.points);
  const reach = Math.max(...lines.map((line) => line.width / 2)) + 1;
  for (const [axis, start, size] of [['x', region[0], region[2]], ['y', region[1], region[3]]]) {
    const span = Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
    for (const share of [-start, size + start - 100]) {
      assert.ok((share / 100) * span >= reach, `the felt filter reaches ${((share / 100) * span).toFixed(1)} past the lines along ${axis}; their round ends and fuzz need ${reach}`);
    }
  }
  const [mitten] = poses.wave.default.mittens.filter((m) => !IDLE_HANDS.some((h) => h.x === m.x && h.y === m.y));
  // The side away from her head: out from the middle of her head through the mitten.
  const out = { x: mitten.x - HEAD_BOX.x, y: mitten.y - HEAD_BOX.y };
  const felt = new Set(Object.values(palette).flatMap((part) => Object.values(part).flat()));
  for (const { points, stroke, width } of lines) {
    assert.ok(felt.has(stroke), `a motion line is drawn in ${stroke}, which is not one of her felt colours`);
    for (const p of points) {
      // Beside the mitten: clear of it, and no further out than its own width.
      const gap = Math.hypot(p.x - mitten.x, p.y - mitten.y) - mitten.r - width / 2;
      assert.ok(gap > 0 && gap < 2 * mitten.r, `a motion line at ${at(p)} is ${gap.toFixed(1)} from the mitten`);
      assert.ok((p.x - mitten.x) * out.x + (p.y - mitten.y) * out.y > 0, `a motion line at ${at(p)} is on her head's side of the mitten`);
      // Out against the background: off her head, its headphones and her screen, and on the canvas.
      assert.ok(clearOfHead(p) > width / 2, `a motion line at ${at(p)} is on her head`);
      assert.ok(distanceToBox(p, FACE_BOX) > width / 2, `a motion line at ${at(p)} is on her screen`);
      assert.ok(p.x + width / 2 < 512 && p.y + width / 2 < 640, `a motion line at ${at(p)} leaves the canvas`);
    }
  }
});
