import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { loadClassic } from './helpers/classic.js';
import { drawAll } from '../scripts/buffy-art/draw.mjs';
import { arm, cut } from '../scripts/buffy-art/lib/arms.mjs';
import { FACE_BOX, HEAD_BOX, IDLE_ARM, IDLE_HANDS, PIXEL_GRID } from '../scripts/buffy-art/lib/geometry.mjs';
import poses from '../scripts/buffy-art/poses/index.mjs';

const { BUFFY_MANIFEST: manifest } = loadClassic(new URL('../overlay/characters/manifest.js', import.meta.url));
// The manifest comes from another realm: copy it into this one for strict comparisons.
const buffy = JSON.parse(JSON.stringify(manifest.characters.find((c) => c.id === 'buffy')));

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
  const clipOf = (half) => {
    // The clip wraps the arm, so the felt filter inside sees the whole arm.
    const [, id, inside] = half.match(/<g clip-path="url\(#([^)]+)\)">([\s\S]*)<\/g>$/) || [];
    assert.equal(inside, markup);
    return half.match(new RegExp(`<clipPath id="${id}">([\\s\\S]*?)</clipPath>`))[1];
  };
  assert.equal(clipOf(halves.front), `<path d="${inFront}"/>`);
  assert.equal(clipOf(halves.back), `<path d="M0 0 H512 V640 H0 Z ${inFront}" clip-rule="evenodd"/>`);
});
