import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';

import { loadClassic } from './helpers/classic.js';
import { defaultCharacterPrefs, migrateLegacy, normalizePrefs, defaultPrefs } from '../src/prefs.js';

const require = createRequire(import.meta.url);
const catalog = require('../overlay/catalog.cjs');
const { BUFFY_MANIFEST: manifest } = loadClassic(new URL('../overlay/characters/manifest.js', import.meta.url));
const manifestBuffy = manifest.characters.find((character) => character.id === 'buffy');

const REFERENCE_LOOK = { outfit: 'blue-princess', bow: 'none', hat: 'tiara', glasses: 'none', wand: 'none', theme: 'plum' };
const NEUTRAL_LOOK = { outfit: 'dress', bow: 'none', hat: 'none', glasses: 'none', wand: 'none', theme: 'plum' };

test('Buffy can wear the tiara', () => {
  const buffy = catalog.getCharacter('buffy');
  assert.ok(catalog.allowedItems(buffy, 'hat').includes('tiara'));
  assert.equal(catalog.assetFor(buffy, 'hat', 'tiara'), 'buffy/accessories/hat-tiara.svg');
  assert.ok(manifestBuffy.accessories.hat.includes('tiara'));
  assert.equal(manifestBuffy.accessoryAssets.hat.tiara, 'buffy/accessories/hat-tiara.svg');
});

test('new installs start in the reference look', () => {
  assert.deepEqual(defaultCharacterPrefs().look, REFERENCE_LOOK);
  assert.deepEqual(defaultPrefs().characters.buffy.look, REFERENCE_LOOK);
});

test('the manifest agrees with the saved default', () => {
  assert.deepEqual({ ...manifestBuffy.defaultLook }, REFERENCE_LOOK);
});

test('a built-in preset offers the reference look', () => {
  const presets = catalog.looksFor('buffy', { looks: [] });
  const tiara = presets.find((preset) => preset.id === 'builtin-tiara');
  assert.ok(tiara);
  assert.ok(isDeepStrictEqual({ ...tiara.look }, REFERENCE_LOOK));
});

test('an upgraded install keeps its saved look', () => {
  const saved = { outfit: 'dress', bow: 'pink', hat: 'none', glasses: 'none', wand: 'none', theme: 'plum' };
  const prefs = defaultPrefs();
  prefs.characters.buffy.look = { ...saved };
  const next = normalizePrefs(JSON.parse(JSON.stringify(prefs)), { now: Date.now() });
  assert.deepEqual(next.characters.buffy.look, saved);
});

test('a stored look with a key missing fills it from the neutral look, not the new default', () => {
  const prefs = JSON.parse(JSON.stringify(defaultPrefs()));
  prefs.characters.buffy.look = { outfit: 'cozy' };
  const next = normalizePrefs(prefs, { now: Date.now() });
  assert.deepEqual(next.characters.buffy.look, { ...NEUTRAL_LOOK, outfit: 'cozy' });
});

test('a saved look with a key missing fills it from the neutral look', () => {
  const prefs = JSON.parse(JSON.stringify(defaultPrefs()));
  prefs.characters.buffy.looks = [{ id: 'a', name: 'Cosy', look: { outfit: 'cozy' } }];
  const next = normalizePrefs(prefs, { now: Date.now() });
  assert.deepEqual(next.characters.buffy.looks[0].look, { ...NEUTRAL_LOOK, outfit: 'cozy' });
});

test('migrating a v1 wardrobe does not hand her a tiara', () => {
  const prefs = migrateLegacy({ wardrobe: { outfit: 'princess', bow: 'pink' } });
  assert.equal(prefs.characters.buffy.look.hat, 'none');
  assert.equal(prefs.characters.buffy.look.outfit, 'dress');
  assert.equal(prefs.characters.buffy.look.bow, 'pink');
});

test('a legacy preset does not gain a tiara', () => {
  const prefs = migrateLegacy({
    wardrobe: { outfit: 'dress', presets: [{ id: 'p1', name: 'Pajama party', look: { outfit: 'sleepover', bow: 'pink' } }] },
  });
  assert.equal(prefs.characters.buffy.looks[0].look.hat, 'none');
});

test('a install with no wardrobe at all starts in the reference look', () => {
  assert.deepEqual(migrateLegacy({}).characters.buffy.look, REFERENCE_LOOK);
});
