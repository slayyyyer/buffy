import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { loadClassic } from './helpers/classic.js';
import { clearOfHead, distanceToBox, inside, segmentDistance } from './helpers/buffy-head.js';
import { covers, cutRound, dense, partOf, shapesIn, share } from './helpers/svg-shapes.js';
import { drawAll } from '../scripts/buffy-art/draw.mjs';
import * as palette from '../scripts/buffy-art/lib/palette.mjs';
import { arm, cut } from '../scripts/buffy-art/lib/arms.mjs';
import {
  ABOVE_CHIN,
  C,
  CROWN,
  EYES,
  FACE_BOX,
  FLIP,
  HEAD_BOX,
  IDLE_ARM,
  IDLE_HANDS,
  MIRROR,
  PAST_FUZZ,
  PIXEL_GRID,
  RAISED_ARM,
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

// The poses that raise a mitten in front of her head, and how many each raises.
// Every other pose keeps its hands below her chin.
const RAISED = { wave: 1, celebrate: 2, happy: 2, flustered: 2, tapping: 1 };
// What each pose holds, and the mittens that hold it: the left or the right
// one, as the viewer sees her.
const HOLDS = {
  reading: { book: ['left', 'right'] },
  tea: { teacup: ['right'] },
  gardening: { wateringCan: ['right'] },
};
// Each typing pose, and the mitten down on the keys; the other is lifted.
const TYPING = { typingLeft: 'left', typingRight: 'right' };
// Every colour of her felt.
const feltColours = new Set(Object.values(palette).flatMap((part) => Object.values(part).flat()));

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
// of its capsule's two round ends), its radius and its group's id. An arm drawn
// again with a <use> mirrored across her centre line counts as an arm of its own.
function armsIn(svg) {
  const pattern = /<g id="([^"]+)" transform="[^"]+">\s*<g filter="[^"]+">(<g transform="translate\([^"]+">)\s*<path d="M(\S+) -22 L(\S+) -22 A(\S+) /g;
  const byId = new Map();
  for (const [, id, placed, hand, shoulder, r] of svg.matchAll(pattern)) {
    byId.set(id, { id, hand: onCanvas(placed, [Number(hand), 0]), shoulder: onCanvas(placed, [Number(shoulder), 0]), r: Number(r) * SCALE });
  }
  const mirrored = [...svg.matchAll(/<use href="#([^"]+)" xlink:href="#\1" transform="([^"]+)"\/>/g)]
    .filter(([, id, transform]) => byId.has(id) && transform === FLIP)
    .map(([, id]) => byId.get(id))
    .map(({ id, hand, shoulder, r }) => ({ id, hand: flip(hand), shoulder: flip(shoulder), r }));
  return [...byId.values(), ...mirrored];
}

// The corners of a path drawn with M, L, H and V, as canvas points.
function corners(d) {
  const out = [];
  for (const [, cmd, a, b] of d.matchAll(/([MLHV])(-?[\d.]+)(?: (-?[\d.]+))?/g)) {
    const last = out[out.length - 1];
    out.push(cmd === 'V' ? { x: last.x, y: Number(a) } : cmd === 'H' ? { x: Number(a), y: last.y } : { x: Number(a), y: Number(b) });
  }
  return out;
}

// Everything above the cut along her chin: a mitten in there rests in front of her head.
const aboveChin = corners(ABOVE_CHIN);
const raised = (hand) => inside(hand, aboveChin);
const raisedArms = (svg) => armsIn(svg).filter(({ hand }) => raised(hand));
const at = ({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`;
// Her centre line on the canvas, which flip() mirrors across: a hand left of
// it is her left one (on the viewer's left).
const MIDLINE = 256;

// The sides of a closed outline, and its points, one at least every unit.
const edges = (points) => points.map((a, i) => [a, points[(i + 1) % points.length]]);
const around = (points) => dense([...points, points[0]]);

// The screen's outline, and how far its bezel reaches past it: the bezel is a
// stroke round the outline, as the head draws it.
const screen = corners(SCREEN);
function bezelOf(all) {
  const stroke = all.get('head.svg').match(new RegExp(`<path d="${SCREEN}" fill="([^"]+)" stroke="\\1" stroke-width="(\\S+)"`));
  assert.ok(stroke, 'the head draws a bezel round the screen');
  return Number(stroke[2]) / 2;
}

// A pose's drawings: its back part and, when it has one, its front part.
const partsOf = (all, name) => [`poses/${name}.svg`, `poses/${name}-front.svg`].filter((rel) => all.has(rel)).map((rel) => all.get(rel));

// The arms of a pose, each once: a cut arm is drawn in both parts.
function armsOf(all, name) {
  const arms = partsOf(all, name).flatMap(armsIn);
  return [...new Map(arms.map((one) => [`${at(one.shoulder)} ${at(one.hand)}`, one])).values()];
}

// What a drawing shows besides her arms: its props and their trimmings.
function propsIn(svg) {
  const arms = new Set(armsIn(svg).map(({ id }) => id));
  return shapesIn(svg).filter(({ ids }) => !ids.some((id) => arms.has(id)));
}

// The box round a part of a pose's front part, as drawn. The part must be
// there, and felted.
function boxOf(all, name, id) {
  const front = all.get(`poses/${name}-front.svg`) ?? '';
  const points = shapesIn(front).filter(({ ids }) => ids.includes(id)).flatMap(({ outlines, half }) => outlines.flat().map((p) => ({ ...p, half })));
  assert.ok(points.length, `${name} draws no ${id}`);
  assert.ok(partOf(front, id).refers.some(([, text]) => text.includes('<feTurbulence')), `${name}'s ${id} is not felted`);
  return {
    left: Math.min(...points.map((p) => p.x - p.half)),
    right: Math.max(...points.map((p) => p.x + p.half)),
    top: Math.min(...points.map((p) => p.y - p.half)),
    bottom: Math.max(...points.map((p) => p.y + p.half)),
  };
}

// Points round a circle, or round the arc between two angles.
function ring({ x, y }, r, from = 0, to = 2 * Math.PI) {
  return Array.from({ length: 37 }, (_, k) => {
    const t = from + ((to - from) * k) / 36;
    return { x: x + r * Math.cos(t), y: y + r * Math.sin(t) };
  });
}

test('the art script reproduces every drawing it owns', async () => {
  for (const [rel, svg] of await drawAll()) {
    // The script writes LF; a Windows checkout may have turned it into CRLF.
    const file = fs.readFileSync(new URL(`../overlay/characters/buffy/${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    // assert.ok, not assert.equal: a failure names the file instead of printing both drawings.
    assert.ok(file === svg, `${rel} differs from what the art script draws: run npm run art:buffy`);
  }
});

// R27: these were drawn by hand before the felt redraw and are kept, unchanged
// and hidden from her wardrobe, so that showing them again is a manifest edit.
const KEPT_HIDDEN = [
  'accessories/bow-gold.svg',
  'accessories/bow-lavender.svg',
  'accessories/bow-mint.svg',
  'accessories/bow-pink.svg',
  'accessories/glasses-heart.svg',
  'accessories/glasses-round.svg',
  'accessories/glasses-star.svg',
  'accessories/hat-beret.svg',
  'accessories/hat-party.svg',
  'accessories/hat-sunhat.svg',
  'accessories/wand-heart.svg',
  'accessories/wand-star.svg',
];

test('every Buffy drawing comes from the art script', async () => {
  const root = new URL('../overlay/characters/buffy/', import.meta.url);
  const onDisk = fs
    .readdirSync(root, { recursive: true })
    .map((file) => String(file).replace(/\\/g, '/'))
    .filter((file) => file.endsWith('.svg'));
  const drawn = [...(await drawAll()).keys()];
  assert.deepEqual(
    onDisk.filter((file) => !KEPT_HIDDEN.includes(file)).sort(),
    [...drawn].sort(),
    'a drawing on disk the script does not draw, or a drawing the script has not written',
  );
  for (const file of KEPT_HIDDEN) assert.ok(onDisk.includes(file), `${file} is kept`);
  assert.ok(!drawn.some((file) => KEPT_HIDDEN.includes(file)), 'the script does not draw a kept file');
});

test('the art script is repeatable', async () => {
  assert.deepEqual([...(await drawAll())], [...(await drawAll())]);
});

test('every drawing is self-contained', async () => {
  for (const [rel, svg] of await drawAll()) {
    assert.ok(svg.startsWith('<svg'), `${rel} is an SVG`);
    assert.ok(svg.includes('viewBox="0 0 512 640"'), `${rel} is drawn on the 512x640 canvas`);
    assert.ok(!/undefined|NaN/.test(svg), `${rel} has no undefined or NaN in it`);
    // An id given twice links to whichever part comes first, and draws the wrong one.
    const named = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const twice = named.find((id, i) => named.indexOf(id) !== i);
    assert.ok(!twice, `${rel} gives two parts the id ${twice}`);
    const ids = new Set(named);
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

// Her outfits, by id: every one her manifest offers but 'none', which has no
// drawing. The checks of her outfits below take them from here too, so an
// outfit added later can't slip past them.
const OUTFITS = buffy.outfits.filter((id) => id !== 'none');

// An outfit's drawing, by id.
function outfit(all, id) {
  const svg = all.get(`outfits/${id}.svg`);
  assert.ok(svg, `the art script draws no ${id}`);
  return svg;
}

test('the art script draws every outfit', async () => {
  const drawn = [...(await drawAll()).keys()].filter((rel) => rel.startsWith('outfits/'));
  assert.deepEqual(drawn.sort(), OUTFITS.map((id) => `outfits/${id}.svg`).sort());
});

// The poses whose arms come out from under her sleeves (Rule 3 of the outfits):
// in each, no outfit may leave the round end of an arm showing beside the bodice
// as a ball.
const CAPPED = ['idle', 'wave', 'flustered', 'waiting', 'typingLeft', 'typingRight'];
// An outfit whose style truly can't cap her shoulders as the blue princess
// dress does, by id: how many more canvas units of an arm's end it may leave
// showing, and why. None needs one yet.
const UNCAPPED = {};

// Whether a drawing paints a point. A drawing has hundreds of shapes and a
// point lies in few of them, so each shape's box is tried first.
function painter(svg) {
  const boxed = shapesIn(svg).map((shape) => {
    const points = shape.outlines.flat();
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    return { shape, left: Math.min(...xs) - shape.half, right: Math.max(...xs) + shape.half, top: Math.min(...ys) - shape.half, bottom: Math.max(...ys) + shape.half };
  });
  const paints = (p) => boxed.some(({ shape, left, right, top, bottom }) => p.x >= left && p.x <= right && p.y >= top && p.y <= bottom && covers(shape, p));
  // How far left and right the shapes that can paint on a row reach, or null
  // when none can.
  paints.span = (y) => {
    const on = boxed.filter(({ top, bottom }) => y >= top && y <= bottom);
    if (!on.length) return null;
    return { left: Math.min(...on.map(({ left }) => left)), right: Math.max(...on.map(({ right }) => right)) };
  };
  return paints;
}

// How much of the round end at an arm's shoulder shows, in canvas units along
// its edge, sampled a degree at a time just inside the arm's outline, where
// none of the drawings painted over the arm covers it. Only the middle of the
// round end counts, 60° either side of the way away from the hand: past that,
// the half circle turns into the arm's sides, which a skirt leaves in sight.
function showing({ shoulder, hand, r }, over) {
  const away = Math.atan2(shoulder.y - hand.y, shoulder.x - hand.x);
  const edge = r - 1.5;
  let degrees = 0;
  for (let deg = -59.5; deg < 60; deg += 1) {
    const turn = away + (deg * Math.PI) / 180;
    const p = { x: shoulder.x + edge * Math.cos(turn), y: shoulder.y + edge * Math.sin(turn) };
    if (!over.some((paints) => paints(p))) degrees += 1;
  }
  return (degrees * edge * Math.PI) / 180;
}

// Rule 3's check, made from all the drawings: a function of an outfit, its id
// and its drawing, that lists each arm in the CAPPED poses whose round end
// shows more under that outfit than under the blue princess dress. Her head is
// drawn over every outfit, so it covers an arm's end too. The blue princess
// dress is the floor. A sleeve's edge may land as far again as her felt's fuzz
// reaches, too little to read as a ball, and an outfit in UNCAPPED as much
// more as it is allowed.
function shoulderCheck(all) {
  const head = painter(all.get('head.svg'));
  const princess = painter(all.get('outfits/blue-princess.svg'));
  const slack = PAST_FUZZ * SCALE;
  const arms = CAPPED.flatMap((name) => {
    const two = armsOf(all, name);
    assert.equal(two.length, 2, `${name} draws her two arms`);
    return two.map((arm) => ({ name, arm, floor: showing(arm, [head, princess]) }));
  });
  return (id, svg) => {
    const paints = painter(svg);
    const most = slack + (UNCAPPED[id]?.extra ?? 0);
    return arms.flatMap(({ name, arm, floor }) => {
      const shown = showing(arm, [head, paints]);
      return shown <= floor + most ? [] : [`${id} in ${name}: ${shown.toFixed(1)} of the arm's end at ${at(arm.shoulder)} shows, where the blue princess dress leaves ${floor.toFixed(1)}`];
    });
  };
}

test('every outfit caps her shoulders as well as the blue princess dress does', async () => {
  const all = await drawAll();
  const bare = shoulderCheck(all);
  for (const id of OUTFITS) assert.deepEqual(bare(id, outfit(all, id)), []);
});

test('the shoulder check fails an outfit whose sleeves are taken off', async () => {
  const all = await drawAll();
  const bare = shoulderCheck(all);
  // The pajamas' left puff sleeve, and the <use> that mirrors it for the right.
  const dressed = all.get('outfits/pajamas.svg');
  const stripped = dressed.replace(/<g id="sleeve">[\s\S]*?<\/g>/, '').replace(/<use href="#sleeve"[^>]*\/>/, '');
  assert.ok(dressed.includes('<g id="sleeve">') && !/id="sleeve"|#sleeve/.test(stripped), 'both sleeves are taken off');
  assert.deepEqual(bare('pajamas', dressed), [], 'the pajamas fail with their sleeves on');
  assert.ok(bare('pajamas', stripped).length, 'the check passes the pajamas with their sleeves taken off');
});

// Rule 4 of the outfits: from below her sleeves down to where a skirt may
// flare, every outfit keeps about as narrow as her dresses, so a strip of her
// arm shows beside it and a mitten drawn over it never reads as a loose ball.
// The canvas rows from below where her sleeves end and waiting's mitten
// starts (its top is at y 477) to the last one above y 505, where a gown's
// skirt starts to flare (HIP in lib/cloth.mjs).
const NARROW = { from: 480, to: 504 };
// An outfit whose style truly runs wider there, by id: how many more canvas
// units either side of her centre line it may reach, on which rows, and why.
// The rows are where its cuffs meet her mittens.
const WIDER = {
  cozy: { extra: 10, rows: { from: 480, to: 488 }, why: 'R39: a knit sweater with full sleeves, whose ribbed cuffs end where her mittens start, so they read as hands coming out of sleeves' },
  hoodie: { extra: 14.5, rows: { from: 480, to: 492 }, why: 'R39: an oversized hoodie with full sleeves, whose ribbed cuffs end where her mittens start, so they read as hands coming out of sleeves' },
  'tulip-skirt': { extra: 5.5, rows: { from: 480, to: 481 }, why: "R39: its cardigan's sleeves are the cloud sweater's knit sleeves, whose ribbed cuffs end where her mittens start" },
};

// How far a drawing reaches either side of her centre line on each canvas row
// from `from` to `to`: the outermost point it paints on the row, found a
// quarter unit at a time in from the canvas's edge, on whichever side reaches
// further. Each search starts at the quarter unit just outside the boxes of
// the shapes on the row, since nothing further out is painted.
function reaches(svg, { from, to }) {
  const paints = painter(svg);
  return Array.from({ length: to - from + 1 }, (_, k) => {
    const y = from + k;
    const span = paints.span(y);
    if (!span) return 0;
    let reach = 0;
    for (let x = Math.max(0, Math.floor(span.left * 4) / 4); x < MIDLINE; x += 0.25) {
      if (paints({ x, y })) {
        reach = MIDLINE - x;
        break;
      }
    }
    // On her right, only a point further out than her left reaches can count.
    for (let x = Math.min(512, Math.ceil(span.right * 4) / 4); x > MIDLINE + reach; x -= 0.25) {
      if (paints({ x, y })) {
        reach = x - MIDLINE;
        break;
      }
    }
    return reach;
  });
}

// Rule 4's check, made from all the drawings: a function of an outfit, its id
// and its drawing, that lists each row in NARROW where the outfit reaches
// further from her centre line than the wider of the cloud dress and the blue
// princess dress does. Its edge may land as far out again as her felt's fuzz
// reaches, as a sleeve's may in the shoulder check: the strip of arm beside it
// narrows by less than the fuzz round the arm's own edge. An outfit in WIDER
// may reach as much more as it is allowed on its rows.
function widthCheck(all) {
  const [dress, princess] = ['dress', 'blue-princess'].map((id) => reaches(all.get(`outfits/${id}.svg`), NARROW));
  const slack = PAST_FUZZ * SCALE;
  return (id, svg) => {
    const wider = WIDER[id];
    return reaches(svg, NARROW).flatMap((reach, k) => {
      const y = NARROW.from + k;
      const limit = Math.max(dress[k], princess[k]);
      const most = slack + (wider && y >= wider.rows.from && y <= wider.rows.to ? wider.extra : 0);
      return reach <= limit + most ? [] : [`${id} at y ${y}: reaches ${reach.toFixed(2)} from her centre line, where the dress and the blue princess dress reach ${limit.toFixed(2)}`];
    });
  };
}

test('every outfit keeps as narrow as her dresses down to where a skirt may flare', async () => {
  const all = await drawAll();
  const narrow = widthCheck(all);
  for (const id of OUTFITS) assert.deepEqual(narrow(id, outfit(all, id)), []);
});

test('the width check fails an outfit whose skirt runs wider above where it may flare', async () => {
  const all = await drawAll();
  const narrow = widthCheck(all);
  // The berry pinafore's skirt, and the shading over it, stretched a fifth
  // wider either side of her centre line: wider on every row, those above
  // y 505 too.
  const dressed = all.get('outfits/pinafore.svg');
  const berry = dressed.match(/<path d="([^"]+)" fill="url\(#berry\)"\/>/);
  assert.ok(berry, 'the pinafore draws its berry skirt');
  const [, skirt] = berry;
  const stretched = dressed.replaceAll(`<path d="${skirt}"`, `<path d="${skirt}" transform="matrix(1.2 0 0 1 ${-0.2 * C} 0)"`);
  assert.equal(stretched.split(' transform="matrix(1.2 0 0 1 ').length, 3, 'the skirt and its shading are stretched');
  assert.deepEqual(narrow('pinafore', dressed), [], 'the pinafore fails as drawn');
  assert.ok(narrow('pinafore', stretched).length, 'the check passes the pinafore with its skirt stretched wider');
});

test('the width check gives an outfit its extra only on its own rows', async () => {
  const all = await drawAll();
  const narrow = widthCheck(all);
  const { extra, rows } = WIDER.cozy;
  // The cloud sweater with a patch on its left side on one row, reaching half
  // its extra past where the dresses and the fuzz reach on that row.
  const patched = (y) => {
    const [dress, princess] = ['dress', 'blue-princess'].map((id) => reaches(outfit(all, id), { from: y, to: y })[0]);
    const reach = Math.max(dress, princess) + PAST_FUZZ * SCALE + extra / 2;
    return outfit(all, 'cozy').replace('</svg>', `<rect x="${MIDLINE - reach}" y="${y - 0.5}" width="4" height="1" fill="#c33"/></svg>`);
  };
  // The last row its cuffs meet her mittens on, where it reaches less than
  // the patch does, and one well below it.
  assert.deepEqual(narrow('cozy', patched(rows.to)), [], 'the check fails the cloud sweater with its extra used where its cuffs meet her mittens');
  const below = NARROW.to - 8;
  assert.deepEqual(narrow('cozy', patched(below)).map((line) => line.split(':')[0]), [`cozy at y ${below}`], 'the extra is allowed below its cuffs');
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

// Only its outline and sheen are mirrored: the felt over both arms is lit from the upper left.
test('an arm reaching to her right mirrors the outline and the sheen of one reaching to her left', () => {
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

test('no outfit defines a cloth filter it never uses', async () => {
  const all = await drawAll();
  for (const id of OUTFITS) {
    const svg = outfit(all, id);
    for (const filter of ['cloth', 'sheen', 'sheenSoft']) {
      if (svg.includes(`<filter id="${filter}"`)) assert.ok(svg.includes(`url(#${filter})`), `${id} defines ${filter} and never uses it`);
    }
  }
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

test('the art script draws every pose', async () => {
  const all = await drawAll();
  for (const pose of buffy.supportedPoses) assert.ok(all.has(`poses/${pose}.svg`), pose);
});

test('each pose raises the mittens it should in front of her head, and keeps the rest below her chin', async () => {
  const all = await drawAll();
  for (const [name, { default: pose }] of Object.entries(poses)) {
    const count = RAISED[name] ?? 0;
    assert.equal(pose.mittens.filter(raised).length, count, `${name} raises ${count} mittens`);
    assert.equal(raisedArms(all.get(`poses/${name}.svg`)).length, count, `${name} raises ${count} arms`);
    // A raised arm is cut along her chin, and the part over her head goes in the front part.
    if (count) assert.ok(all.has(`poses/${name}-front.svg`), `${name} has a front part`);
  }
});

test('her raised mittens rest in front of her lower head', () => {
  const lowerHead = { ...HEAD_BOX, y: HEAD_BOX.y + HEAD_BOX.height / 4, height: HEAD_BOX.height / 2 };
  const head = headOutline().map(toCanvas);
  for (const [name, count] of Object.entries(RAISED)) {
    const up = (poses[name]?.default.mittens ?? []).filter(raised);
    assert.equal(up.length, count, `${name} raises ${count}`);
    for (const m of up) {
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
  for (const [name, count] of Object.entries(RAISED)) {
    const up = raisedArms(all.get(`poses/${name}.svg`) ?? '');
    assert.equal(up.length, count, `${name} raises ${count}`);
    for (const { shoulder } of up) {
      const puff = puffs[shoulder.x < MIDLINE ? 0 : 1];
      const depth = puff.r - Math.hypot(shoulder.x - puff.x, shoulder.y - puff.y);
      assert.ok(depth > 0, `${name}: the shoulder at ${at(shoulder)} is ${(-depth).toFixed(1)} outside the puff at ${at(puff)}`);
    }
  }
});

test('an arm cut in two shows its whole mitten in front, and keeps its shoulder under her outfit', async () => {
  const all = await drawAll();
  for (const name of Object.keys(poses)) {
    const [back, front = ''] = [all.get(`poses/${name}.svg`), all.get(`poses/${name}-front.svg`)];
    // An arm cut in the back part goes in the front part too, through the same
    // cut: left out of either, it loses a hand or a shoulder.
    for (const { id, hand } of armsIn(back)) {
      assert.equal(cutRound(front, id, 'clip-path'), cutRound(back, id, 'mask'), `${name}: the arm to ${at(hand)} is not cut alike in its two parts`);
    }
    if (!front) continue;
    // Any arm drawn in a front part is one cut in two, whichever pose it is in.
    const arms = armsIn(front);
    assert.ok(arms.length, `${name} draws no arm in front`);
    const up = arms.filter(({ hand }) => raised(hand)).length;
    assert.equal(up, RAISED[name] ?? 0, `${name} raises ${up} arms in front`);
    for (const { id, shoulder, hand, r } of arms) {
      // What its cut lets through into the front part, and leaves out of the back one.
      const line = cutRound(front, id, 'clip-path');
      assert.ok(line, `${name}: the arm to ${at(hand)} is in front whole`);
      assert.equal(cutRound(back, id, 'mask'), line, `${name}: the arm to ${at(hand)} is cut along another line in the back part`);
      const through = corners(line);
      assert.ok(inside(hand, through), `${name}: the mitten at ${at(hand)} is not in front`);
      for (const p of ring(hand, r - 0.1)) assert.ok(inside(p, through), `${name}: the mitten at ${at(hand)} is cut off at ${at(p)}`);
      // The shoulder's round end, the half circle away from the hand, is never
      // drawn over her outfit or her head.
      const away = Math.atan2(shoulder.y - hand.y, shoulder.x - hand.x);
      for (const p of ring(shoulder, r, away - Math.PI / 2, away + Math.PI / 2)) {
        assert.ok(!inside(p, through), `${name}: the shoulder's round end is in front at ${at(p)}`);
      }
    }
  }
});

test('the cut along her chin runs below her head, clear of its felt fuzz', () => {
  // Her rim must all lie above the cut, at least 3 reference pixels from it, so
  // the felt fuzz round her rim never reaches the cut; the cut's own corners
  // must keep as far off.
  const rim = headOutline().map(toCanvas);
  const fuzz = 3 * SCALE - 0.01; // the cut's corners are written to 0.01
  for (const p of around(rim)) {
    assert.ok(raised(p), `her rim at ${at(p)} is below the cut`);
    const clear = Math.min(...edges(aboveChin).map(([a, b]) => segmentDistance(p, a, b)));
    assert.ok(clear >= fuzz, `her rim at ${at(p)} is ${clear.toFixed(2)} from the cut`);
  }
  for (const q of aboveChin) {
    const clear = Math.min(...edges(rim).map(([a, b]) => segmentDistance(q, a, b)));
    assert.ok(clear >= fuzz, `the cut's corner at ${at(q)} is ${clear.toFixed(2)} from her rim`);
  }
});

test('the cuff runs as far in from the shoulder on a long arm as on the idle arm', () => {
  // How far the cuff's wavy edge lies in from the shoulder's end, along the
  // arm, in reference pixels: the capsule's shoulder half is `L<end> -22 A22`,
  // and the edge's middle line is 4 in from where its path starts.
  const depth = (markup) => {
    const [centre, radius] = markup.match(/<path d="M\S+ -22 L(\S+) -22 A(\S+) /).slice(1).map(Number);
    const edge = Number(markup.match(/<path d="M(\S+) -30 Q/)[1]) - 4;
    return centre + radius - edge;
  };
  const idle = depth(arm({ ...IDLE_ARM, seed: 8 }).markup);
  // On the idle arm, the mock's, the edge crosses the mitten's middle.
  assert.equal(idle, 32);
  const longer = { shoulder: RAISED_ARM.shoulder, hand: { x: RAISED_ARM.hand.x - 40, y: RAISED_ARM.hand.y - 60 } };
  for (const placing of [RAISED_ARM, longer]) {
    const { markup } = arm({ ...placing, seed: 8 });
    const length = Math.hypot(placing.hand.x - placing.shoulder.x, placing.hand.y - placing.shoulder.y);
    assert.ok(Math.abs(depth(markup) - idle) < 0.02, `on an arm ${length.toFixed(1)} long the cuff runs ${depth(markup)} in, not ${idle}`);
  }
});

test('no arm reaches the screen or its bezel', async () => {
  const all = await drawAll();
  const bezel = bezelOf(all);
  const outline = around(screen);
  for (const name of Object.keys(poses)) {
    const arms = armsOf(all, name);
    assert.equal(arms.length, 2, `${name} draws her two arms`);
    for (const { shoulder, hand, r } of arms) {
      assert.ok(!inside(hand, screen) && !inside(shoulder, screen), `${name}: an arm ends on the screen`);
      const gap = Math.min(...outline.map((p) => segmentDistance(p, shoulder, hand))) - r - bezel;
      assert.ok(gap > 0, `${name}: the arm to ${at(hand)} reaches ${(-gap).toFixed(1)} onto the screen's bezel`);
    }
  }
});

test('no prop reaches the screen or its bezel, and every prop stays on the canvas', async () => {
  const all = await drawAll();
  for (const [name, props] of Object.entries(HOLDS)) {
    const front = all.get(`poses/${name}-front.svg`) ?? '';
    for (const prop of Object.keys(props)) assert.ok(partOf(front, prop), `${name} draws no ${prop} in front`);
  }
  // Her face is drawn over a pose's front part, so whatever a pose draws
  // besides her arms, in either part, keeps off the screen and its bezel, with
  // 2 units to spare for its felt fuzz.
  const off = bezelOf(all) + 2;
  for (const name of Object.keys(poses)) {
    for (const shape of partsOf(all, name).flatMap(propsIn)) {
      const { ids, outlines, half } = shape;
      const what = `${name}'s ${ids.join(' ')}`;
      assert.ok(!covers(shape, FACE_BOX), `${what} covers the middle of the screen`);
      for (const p of outlines.flat()) {
        assert.ok(p.x - half >= 0 && p.x + half <= 512 && p.y - half >= 0 && p.y + half <= 640, `${what} leaves the canvas at ${at(p)}`);
        const gap = inside(p, screen) ? 0 : Math.min(...edges(screen).map(([a, b]) => segmentDistance(p, a, b)));
        assert.ok(gap > off + half, `${what} comes within ${(gap - half).toFixed(1)} of the screen at ${at(p)}`);
      }
    }
  }
});

test('the keyboard is the same drawing in both typing poses, and her hands are not', async () => {
  const all = await drawAll();
  // She swaps between the two several times a second: if the keyboard's place
  // or its grain differed, it would shimmer.
  const [left, right] = ['typingLeft', 'typingRight'].map((name) => partOf(all.get(`poses/${name}-front.svg`) ?? '', 'keyboard'));
  assert.ok(left && right, 'both typing poses draw a keyboard');
  // assert.ok, not assert.deepEqual: a failure says so instead of printing both drawings.
  assert.ok(JSON.stringify(left) === JSON.stringify(right), 'the keyboard is drawn differently in the two typing poses');
  // Only her hands move.
  const hands = ['typingLeft', 'typingRight'].map((name) => armsOf(all, name).map(({ hand }) => hand).sort((p, q) => p.x - q.x));
  for (const i of [0, 1]) assert.notEqual(at(hands[0][i]), at(hands[1][i]), 'a hand stays where it was');
});

test('as she types, one mitten presses the keys and the other is lifted off them', async () => {
  const all = await drawAll();
  for (const [name, down] of Object.entries(TYPING)) {
    const front = all.get(`poses/${name}-front.svg`) ?? '';
    const keyboard = propsIn(front).filter(({ ids }) => ids.includes('keyboard'));
    assert.ok(keyboard.length, `${name} draws no keyboard in front`);
    const mitten = (side) => {
      const [one, ...more] = armsOf(all, name).filter(({ hand }) => (hand.x < MIDLINE) === (side === 'left'));
      assert.ok(one && !more.length, `${name} has one ${side} mitten`);
      assert.ok(front.indexOf(`<g id="${one.id}"`) > front.indexOf('<g id="keyboard"'), `${name}: the ${side} mitten is behind the keyboard`);
      return { ...one.hand, over: share({ ...one.hand, r: one.r }, keyboard) };
    };
    const pressing = mitten(down);
    const lifted = mitten(down === 'left' ? 'right' : 'left');
    assert.ok(pressing.over >= 0.5, `${name}: only ${(100 * pressing.over).toFixed(0)}% of the pressing mitten at ${at(pressing)} is on the keys`);
    // 20 higher at least, allowing for the hands being read back from numbers written to 0.01.
    assert.ok(pressing.y - lifted.y >= 20 - 0.05, `${name}: the lifted hand at ${at(lifted)} is only ${(pressing.y - lifted.y).toFixed(2)} above the pressing one`);
    assert.ok(lifted.over < 1 / 3, `${name}: ${(100 * lifted.over).toFixed(0)}% of the lifted mitten at ${at(lifted)} is over the keyboard`);
    // The shadows her mittens cast fall on the keys, trimmed so none reaches past them.
    const shadows = shapesIn(front).filter(({ ids }) => ids.some((id) => id.endsWith('Shadow')));
    assert.ok(shadows.length, `${name} casts no shadow on the keys`);
    for (const { ids, clips } of shadows) {
      assert.ok(clips.length, `${name}'s ${ids.at(-1)} is not trimmed`);
      for (const p of clips.flat(2)) assert.ok(keyboard.some((shape) => covers(shape, p)), `${name}'s ${ids.at(-1)} is trimmed past the keyboard at ${at(p)}`);
    }
  }
});

test('her book is one piece across its fold, so nothing shows through its spine', async () => {
  const front = (await drawAll()).get('poses/reading-front.svg');
  // Halves meeting at the fold would let the background through wherever the
  // fold falls between two pixels.
  const book = shapesIn(front).filter(({ ids, filled }) => ids.includes('book') && filled);
  const atFold = book.filter(({ outlines }) => outlines.flat().some(({ x }) => Math.abs(x - 256) < 5));
  assert.ok(atFold.length >= 3, `only ${atFold.length} parts of the book reach its fold`);
  for (const { outlines } of atFold) {
    const xs = outlines.flat().map(({ x }) => x);
    const [from, to] = [Math.min(...xs), Math.max(...xs)];
    assert.ok(from < 246 && to > 266, `a part of the book runs only from x ${from.toFixed(1)} to ${to.toFixed(1)}, stopping at its fold`);
  }
});

test('each prop is held: its mittens rest over it, and no other touches it', async () => {
  const all = await drawAll();
  for (const [name, props] of Object.entries(HOLDS)) {
    const front = all.get(`poses/${name}-front.svg`) ?? '';
    for (const [prop, holders] of Object.entries(props)) {
      const drawn = propsIn(front).filter(({ ids }) => ids.includes(prop));
      assert.ok(drawn.length, `${name} draws no ${prop} in front`);
      for (const side of ['left', 'right']) {
        const [one, ...more] = armsOf(all, name).filter(({ hand }) => (hand.x < MIDLINE) === (side === 'left'));
        assert.ok(one && !more.length, `${name} has one ${side} mitten`);
        const { id, hand, r } = one;
        const over = share({ ...hand, r }, drawn);
        if (!holders.includes(side)) {
          assert.equal(over, 0, `${name}: ${(100 * over).toFixed(0)}% of the ${side} mitten at ${at(hand)} is on the ${prop}`);
          continue;
        }
        // A fair part of the mitten is over it, and drawn after it, where a hand would be.
        assert.ok(over >= 0.2, `${name}: only ${(100 * over).toFixed(0)}% of the ${side} mitten at ${at(hand)} is over the ${prop}`);
        assert.ok(front.indexOf(`<g id="${id}"`) > front.indexOf(`<g id="${prop}"`), `${name}: the ${side} mitten is behind the ${prop}`);
      }
    }
  }
});

test('her tea steams from its cup and her watering can drips from its rose, in felt', async () => {
  const all = await drawAll();
  const [cup, steam] = [boxOf(all, 'tea', 'teacup'), boxOf(all, 'tea', 'steam')];
  assert.ok(Math.abs(steam.bottom - cup.top) < 6, `the steam starts ${(cup.top - steam.bottom).toFixed(1)} above the cup`);
  assert.ok(steam.left > cup.left && steam.right < cup.right, 'the steam is not over the cup');
  assert.ok(cup.top - steam.top > 30, `the steam rises only ${(cup.top - steam.top).toFixed(1)}`);
  const [rose, drops] = [boxOf(all, 'gardening', 'rose'), boxOf(all, 'gardening', 'drops')];
  assert.ok(Math.abs(drops.top - rose.bottom) < 6, `the drops start ${(drops.top - rose.bottom).toFixed(1)} below the rose`);
  assert.ok(drops.left < rose.right && drops.right > rose.left, 'the drops do not fall from the rose');
  assert.ok(drops.bottom - rose.bottom > 30, `the drops fall only ${(drops.bottom - rose.bottom).toFixed(1)}`);
});

test('as she gardens, she waters the sprout in its pot on the ground', async () => {
  const all = await drawAll();
  const front = all.get('poses/gardening-front.svg') ?? '';
  // The ground is the line her shadow lies on: overlay/character-system.js:1202
  // draws the shadow at `(baseY ?? height) - drawHeight * 0.015`, 98.5% of the
  // way down her drawing. She hovers above it, but the pot stands on it.
  const GROUND = 640 * 0.985;
  // The outer edge of her right boot, as the viewer sees her: the mirror of her left boot's at x 157.2.
  const RIGHT_BOOT = 354.8;
  const plant = boxOf(all, 'gardening', 'plant');
  assert.ok(Math.abs(plant.bottom - GROUND) <= 3, `the pot stands on y ${plant.bottom.toFixed(1)}, not on the ground at ${GROUND.toFixed(1)}`);
  // Beside her, not in front of her, and on the canvas.
  assert.ok(plant.left > RIGHT_BOOT, `the plant reaches x ${plant.left.toFixed(1)}, over her right boot at ${RIGHT_BOOT}`);
  assert.ok(plant.right <= 512, `the plant leaves the canvas at x ${plant.right.toFixed(1)}`);
  // The drops land on the sprout: they fall over it, and the lowest stops
  // among its flower and leaves, in the top 40% of the plant, above the pot's rim.
  const drops = boxOf(all, 'gardening', 'drops');
  assert.ok(drops.left >= plant.left && drops.right <= plant.right, `the drops fall from x ${drops.left.toFixed(1)} to ${drops.right.toFixed(1)}, off the plant from ${plant.left.toFixed(1)} to ${plant.right.toFixed(1)}`);
  assert.ok(drops.bottom >= plant.top, `the drops stop ${(plant.top - drops.bottom).toFixed(1)} above the sprout`);
  const leaves = plant.top + 0.4 * (plant.bottom - plant.top);
  assert.ok(drops.bottom <= leaves, `the drops fall to y ${drops.bottom.toFixed(1)}, past the sprout's leaves at ${leaves.toFixed(1)}`);
  // No mitten holds it.
  const shapes = propsIn(front).filter(({ ids }) => ids.includes('plant'));
  for (const { hand, r } of armsOf(all, 'gardening')) {
    const over = share({ ...hand, r }, shapes);
    assert.equal(over, 0, `${(100 * over).toFixed(0)}% of the mitten at ${at(hand)} is over the plant`);
  }
  // Her left mitten rests at her side: her left arm is idle's, all of it under her outfit.
  const [left, ...more] = armsOf(all, 'gardening').filter(({ hand }) => hand.x < MIDLINE);
  assert.ok(left && !more.length, 'gardening has one left arm');
  const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.05;
  assert.ok(near(left.shoulder, IDLE_ARM.shoulder) && near(left.hand, IDLE_ARM.hand), `her left arm runs from ${at(left.shoulder)} to ${at(left.hand)}, not as idle's does`);
  assert.ok(!armsIn(front).some(({ hand }) => hand.x < MIDLINE) && !partOf(front, left.id), 'her left arm is drawn in front');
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
  for (const { points, stroke, width } of lines) {
    assert.ok(feltColours.has(stroke), `a motion line is drawn in ${stroke}, which is not one of her felt colours`);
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

test("three felt z's drift up off her head as she sleeps, out against the background", async () => {
  const [, attrs, body] = (await drawAll()).get('poses/sleepy.svg').match(/<g id="zzz"([^>]*)>([\s\S]*?)<\/g>/) ?? [];
  assert.ok(body, "sleepy draws its z's");
  const attr = (name) => attrs.match(new RegExp(`\\s${name}="([^"]+)"`))?.[1];
  assert.ok(attr('filter'), "the z's are felted");
  assert.ok(feltColours.has(attr('stroke')), `the z's are drawn in ${attr('stroke')}, which is not one of her felt colours`);
  const half = Number(attr('stroke-width')) / 2;
  const zs = [...body.matchAll(/<path d="([^"]+)"\/>/g)].map(([, d]) => corners(d));
  assert.equal(zs.length, 3);
  for (const z of zs) {
    for (const [a, b] of z.slice(1).map((end, i) => [z[i], end])) {
      for (let k = 0; k <= 20; k += 1) {
        const p = { x: a.x + ((b.x - a.x) * k) / 20, y: a.y + ((b.y - a.y) * k) / 20 };
        // Her head is drawn over them: off it, its headphones and the canvas's edges.
        assert.ok(clearOfHead(p) > half, `a z at ${at(p)} is on her head`);
        assert.ok(p.x + half < 512 && p.y - half > 0, `a z at ${at(p)} leaves the canvas`);
      }
    }
  }
  // Each is smaller than the one before it, and has drifted above it.
  const tops = zs.map((z) => Math.min(...z.map((p) => p.y)));
  const heights = zs.map((z, i) => Math.max(...z.map((p) => p.y)) - tops[i]);
  for (const i of [1, 2]) {
    assert.ok(tops[i] < tops[i - 1], `z ${i + 1} is not above z ${i}`);
    assert.ok(heights[i] < heights[i - 1], `z ${i + 1} is no smaller than z ${i}`);
  }
});
