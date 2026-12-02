#!/usr/bin/env node
/**
 * Buffy's art script: draws the SVGs under overlay/characters/buffy/ from
 * shared parts (the felt recipe, the palette, her geometry), starting from the
 * approved mock. The SVGs are committed; edit the script, not the files.
 *
 *   npm run art:buffy                              writes them in place
 *   node scripts/buffy-art/draw.mjs --out <dir>    writes them under <dir>
 */
import fs from 'node:fs';
import path from 'node:path';

import body from './parts/body.mjs';
import head from './parts/head.mjs';
import poses from './poses/index.mjs';
import outfits from './outfits/index.mjs';
import accessories from './accessories/index.mjs';

const BUFFY = path.resolve(import.meta.dirname, '..', '..', 'overlay', 'characters', 'buffy');

// Every drawing the script owns, by its path under overlay/characters/buffy/.
export async function drawAll() {
  const all = new Map([
    ['base.svg', body()],
    ['head.svg', head()],
  ]);
  for (const [name, { default: pose }] of Object.entries(poses)) {
    all.set(`poses/${name}.svg`, pose.back());
    if (pose.front) all.set(`poses/${name}-front.svg`, pose.front());
  }
  for (const [id, { default: draw }] of Object.entries(outfits)) all.set(`outfits/${id}.svg`, draw());
  for (const [file, { default: draw }] of Object.entries(accessories)) all.set(`accessories/${file}`, draw());
  return all;
}

async function main(argv) {
  const at = argv.indexOf('--out');
  if (at >= 0 && !argv[at + 1]) throw new Error('--out needs a folder');
  const out = at >= 0 ? path.resolve(argv[at + 1]) : BUFFY;
  const all = await drawAll();
  for (const [rel, text] of all) {
    const file = path.join(out, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text); // always LF, as drawn
  }
  console.log(`drew ${all.size} files into ${out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename ?? '')) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`art:buffy: ${error.message}`);
    process.exit(1);
  });
}
