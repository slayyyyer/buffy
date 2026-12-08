import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';

import { loadClassic } from './helpers/classic.js';
import { defaultCharacterPrefs, migrateLegacy, normalizePrefs, defaultPrefs } from '../src/prefs.js';
import { planRotation, rotationAfterApply } from '../src/rotation.js';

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

test('an install with no wardrobe at all starts in the reference look', () => {
  assert.deepEqual(migrateLegacy({}).characters.buffy.look, REFERENCE_LOOK);
});

// R27: her bows, glasses, wands and hats other than the tiara are hidden, not
// deleted. Their files and manifest asset entries stay, so showing them again
// is one edit to her `accessories` lists in the manifest.
const HIDDEN = {
  bow: ['pink', 'lavender', 'mint', 'gold'],
  hat: ['beret', 'party', 'sunhat'],
  glasses: ['round', 'heart', 'star'],
  wand: ['star', 'heart'],
};

test('her wardrobe offers no bow, glasses or wand, and no hat but the tiara', () => {
  const buffy = catalog.getCharacter('buffy');
  assert.deepEqual(catalog.allowedItems(buffy, 'bow'), ['none']);
  assert.deepEqual(catalog.allowedItems(buffy, 'glasses'), ['none']);
  assert.deepEqual(catalog.allowedItems(buffy, 'wand'), ['none']);
  assert.deepEqual(catalog.allowedItems(buffy, 'hat'), ['none', 'tiara']);
});

test('the hidden pieces keep their asset entries and files, so a manifest edit brings them back', () => {
  const buffy = catalog.getCharacter('buffy');
  for (const [slot, values] of Object.entries(HIDDEN)) {
    for (const value of values) {
      const rel = catalog.assetFor(buffy, slot, value);
      assert.equal(rel, manifestBuffy.accessoryAssets[slot][value]);
      assert.ok(fs.existsSync(new URL(`../overlay/characters/${rel}`, import.meta.url)), `${rel} is on disk`);
    }
  }
});

test('a stored look with every hidden piece stays available, and is stored unchanged', () => {
  const stored = { outfit: 'dress', bow: 'gold', hat: 'beret', glasses: 'heart', wand: 'star', theme: 'butter' };
  assert.equal(catalog.isLookAvailable(stored, 'buffy'), true);
  assert.equal(catalog.isLookAvailable(stored, 'buffy', () => false), false, 'a missing outfit file still counts');
  // Wear and daily rotation save what normalizeLook returns: the hidden pieces stay.
  assert.deepEqual(catalog.normalizeLook(stored, 'buffy'), stored);
  assert.equal(catalog.normalizeLook({ ...stored, hat: 'tiara' }, 'buffy').hat, 'tiara');
  // A value that was never one of her pieces is refused, and takes her default.
  assert.equal(catalog.isLookAvailable({ ...stored, bow: 'neon' }, 'buffy'), false);
  assert.equal(catalog.normalizeLook({ ...stored, bow: 'neon', hat: 'neon' }, 'buffy').bow, 'none');
  assert.equal(catalog.normalizeLook({ ...stored, hat: 'neon' }, 'buffy').hat, 'none');
});

test('daily rotation advances past a saved look that wears a hidden piece', () => {
  const saved = (id, name, look) => ({ id, name, look: { theme: 'plum', glasses: 'none', wand: 'none', hat: 'none', bow: 'none', ...look }, includeInRotation: true });
  const prefs = defaultPrefs();
  prefs.characters.buffy.looks = [
    saved('s1', 'Hoodie', { outfit: 'hoodie', bow: 'mint' }),
    saved('s2', 'Raincoat', { outfit: 'rainy' }),
  ];
  prefs.characters.buffy.rotation = { enabled: true, enabledOn: '2026-01-01' };
  let character = prefs.characters.buffy;
  const seen = [];
  for (let day = 2; day <= 14; day += 1) {
    const now = new Date(2026, 0, day, 9).getTime();
    const plan = planRotation({ prefs: { characters: { buffy: character } }, catalog: catalog.CATALOG, characterId: 'buffy', now });
    assert.equal(plan.rotate, true);
    seen.push(plan.name);
    // What main.cjs does: store the normalized look, then mark the day.
    character = rotationAfterApply({ ...character, look: catalog.normalizeLook(plan.look, 'buffy') }, plan, now);
  }
  const names = catalog.looksFor('buffy', { looks: [] }).map((p) => p.name).concat(['Hoodie', 'Raincoat']);
  for (const name of names) assert.ok(seen.includes(name), `${name} is reached`);
  assert.deepEqual(seen.slice(0, 6), seen.slice(6, 12), 'a six-look cycle repeats');
  // The look she wears after the hoodie day still names its mint bow.
  assert.equal(catalog.normalizeLook(saved('x', 'x', { outfit: 'hoodie', bow: 'mint' }).look, 'buffy').bow, 'mint');
});

test("another companion's pieces are not hidden", () => {
  const stored = { outfit: 'comet', bow: 'pink', hat: 'none', glasses: 'none', wand: 'none', theme: 'sky' };
  assert.equal(catalog.isLookAvailable(stored, 'pip'), false, 'pip has no pink bow');
  assert.equal(catalog.isLookAvailable({ ...stored, bow: 'gold' }, 'pip'), true);
  assert.deepEqual(catalog.allowedItems(catalog.getCharacter('pip'), 'bow'), ['none', 'gold']);
  assert.deepEqual(catalog.allowedItems(catalog.getCharacter('mallow'), 'hat'), ['none', 'sunhat']);
  assert.deepEqual(catalog.allowedItems(catalog.getCharacter('mochi'), 'bow'), ['none', 'pink']);
});

test('her built-in looks wear nothing that is hidden, and their words agree', () => {
  const buffy = catalog.getCharacter('buffy');
  const presets = catalog.looksFor('buffy', { looks: [] });
  for (const preset of presets) {
    for (const slot of ['bow', 'hat', 'glasses', 'wand']) {
      assert.ok(catalog.allowedItems(buffy, slot).includes(preset.look[slot]), `${preset.name} wears ${slot}/${preset.look[slot]}`);
    }
  }
  const byName = Object.fromEntries(presets.map((preset) => [preset.name, preset]));
  assert.equal(byName.Primrose.look.outfit, 'dress');
  assert.match(byName.Primrose.description, /one small bow/);
  assert.equal(byName['Quiet morning'].look.outfit, 'cozy');
  assert.doesNotMatch(byName['Quiet morning'].description, /glasses/);
  assert.equal(byName['Night garden'].look.outfit, 'starlight');
  assert.doesNotMatch(byName['Night garden'].description, /wand/);
  assert.match(byName['Night garden'].description, /gold stars/);
  assert.equal(byName.Tiara.look.hat, 'tiara');
});

test('the other companions keep their built-in looks', () => {
  const byId = Object.fromEntries(catalog.BUILTIN_PRESETS.map((preset) => [preset.id, { ...preset.look }]));
  assert.deepEqual(byId['builtin-comet-trail'], { outfit: 'comet', bow: 'gold', hat: 'none', glasses: 'star', wand: 'heart', theme: 'sky' });
  assert.deepEqual(byId['builtin-stargazer'], { outfit: 'stargazer', bow: 'none', hat: 'beret', glasses: 'star', wand: 'none', theme: 'butter' });
  assert.deepEqual(byId['builtin-moonlit-nap'], { outfit: 'marshmallow', bow: 'lavender', hat: 'none', glasses: 'round', wand: 'star', theme: 'lavender' });
  assert.deepEqual(byId['builtin-sunbeam'], { outfit: 'moonlight', bow: 'none', hat: 'sunhat', glasses: 'none', wand: 'none', theme: 'mint' });
});
