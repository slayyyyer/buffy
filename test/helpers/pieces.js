// The accessory slots, and every piece a test's table of a character's slot
// runs through: those the catalog knows, those the character lists or has art
// for, and a crown no catalog knows.
import { createRequire } from 'node:module';

const { CATALOG } = createRequire(import.meta.url)('../../overlay/catalog.cjs');

export const ACCESSORY_SLOTS = ['bow', 'hat', 'glasses', 'wand'];

export function piecesFor(character, slot) {
  const known = CATALOG.slots.find((one) => one.id === slot).items.map((item) => item.id);
  return [...new Set([...known, ...(character.accessories?.[slot] ?? []), ...Object.keys(character.accessoryAssets?.[slot] ?? {}), 'crown'])];
}
