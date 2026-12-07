import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import { loadClassic } from './helpers/classic.js';
import { SHEET_NAMES, sheetCells } from '../scripts/buffy-art/sheets.mjs';

const require = createRequire(import.meta.url);
const catalog = require('../overlay/catalog.cjs');

const { BUFFY_MANIFEST: manifest } = loadClassic(new URL('../overlay/characters/manifest.js', import.meta.url));
const buffy = manifest.characters.find((c) => c.id === 'buffy');

test('the poses sheet shows every Buffy pose', () => {
  assert.deepEqual(
    sheetCells('poses', { manifest }).map((c) => c.label).sort(),
    [...buffy.supportedPoses].sort(),
  );
});

test('the outfits sheet shows every outfit', () => {
  assert.deepEqual(sheetCells('outfits', { manifest }).map((c) => c.label), [...buffy.outfits]);
});

test('the outfits sheet can dress every outfit over one pose', () => {
  // As the poses sheet draws waiting: working on an edit.
  const cells = sheetCells('outfits', { manifest, pose: 'waiting' });
  assert.deepEqual(cells.map((c) => c.label), [...buffy.outfits]);
  for (const { label, options } of cells) {
    assert.equal(options.look.outfit, label);
    assert.deepEqual([options.state, options.category, options.poseOverride], ['working', 'editing', 'waiting'], label);
  }
  const [tea] = sheetCells('outfits', { manifest, pose: 'tea' });
  assert.deepEqual([tea.options.state, tea.options.hobby, tea.options.poseOverride], ['idle', { id: 'tea' }, 'tea']);
  // With no pose she stands idle.
  for (const { options } of sheetCells('outfits', { manifest })) assert.deepEqual([options.state, options.poseOverride], ['idle', undefined]);
  assert.throws(() => sheetCells('outfits', { manifest, pose: 'cartwheel' }), /cartwheel/);
});

test('the accessories sheet shows every accessory', () => {
  const expected = [];
  for (const [slot, values] of Object.entries(buffy.accessories)) {
    for (const value of values) if (value !== 'none') expected.push(`${slot}:${value}`);
  }
  assert.deepEqual(sheetCells('accessories', { manifest }).map((c) => c.label).sort(), expected.sort());
});

test('every sheet dresses Buffy in a look she can wear', () => {
  for (const name of SHEET_NAMES) {
    for (const cell of sheetCells(name, { manifest })) {
      if (!cell.fallback) {
        assert.equal(catalog.isLookAvailable(cell.options.look, 'buffy'), true, `${name}/${cell.label}`);
      }
    }
  }
});

test('the faces sheet draws one cell per expression, and none when there are none', () => {
  assert.deepEqual(sheetCells('faces', { manifest }), []);
  const expressions = {
    calm: { state: 'idle', pose: 'idle', blink: false, gaze: { x: 0, y: 0 } },
    blinking: { state: 'idle', blink: true, gaze: { x: 1, y: 0 } },
  };
  const cells = sheetCells('faces', { manifest, expressions });
  assert.deepEqual(cells.map((c) => c.label), ['calm', 'blinking']);
  const blink = cells[1].options;
  assert.equal(blink.reducedMotion, false);
  assert.ok(blink.now % 4300 < 115);
  assert.ok(blink.cursor.x > cells[1].width / 2);
  assert.equal(cells[0].options.poseOverride, 'idle');
});

test('the faces and icon sheets frame a square on her head', () => {
  // The head box, like the face box, is a centre and a size.
  const head = buffy.headBox;
  for (const name of ['faces', 'icon']) {
    const [{ options }] = sheetCells(name, { manifest, expressions: { calm: { state: 'idle' } } });
    const { crop } = options;
    assert.equal(crop.width, crop.height, name);
    assert.deepEqual([crop.x + crop.width / 2, crop.y + crop.height / 2], [head.x, head.y], name);
    assert.ok(crop.width >= head.width && crop.height >= head.height, name);
  }
});

test('the fallback sheet uses the fallback renderer, and the sizes and icon sheets have their frames', () => {
  assert.ok(sheetCells('fallback', { manifest }).every((c) => c.fallback === true));
  assert.deepEqual(
    sheetCells('sizes', { manifest }).map((c) => [c.width, c.height]),
    [[234, 300], [150, 64], [300, 300], [380, 650], [665, 1138]],
  );
  const icon = sheetCells('icon', { manifest });
  assert.equal(icon.length, 1);
  assert.deepEqual([icon[0].width, icon[0].height], [512, 512]);
});
