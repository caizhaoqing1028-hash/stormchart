// Copy the baked harbour views into game/harbours/ and write the index the game imports.
// node art/pack_views.mjs  (reads art/out/views/<id>/view.json, chart.jpg and cNN.png)

import { readdirSync, readFileSync, mkdirSync, copyFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const SRC = process.argv[2] || 'art/out/views';
const DEST = 'game/harbours';
const INDEX = 'game/src/data/harbourViews.js';

const order = ['day', 'dusk', 'night'];
const ids = readdirSync(SRC).filter((d) => existsSync(join(SRC, d, 'view.json')));
const views = ids.map((id) => JSON.parse(readFileSync(join(SRC, id, 'view.json'), 'utf8')));
views.sort((a, b) => order.indexOf(a.light) - order.indexOf(b.light) || a.seed - b.seed);

if (existsSync(DEST)) rmSync(DEST, { recursive: true });
for (const v of views) {
  const dir = join(DEST, v.id);
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(SRC, v.id, 'chart.jpg'), join(dir, 'chart.jpg'));
  for (const c of v.changes) {
    const name = `c${String(c.id).padStart(2, '0')}.png`;
    copyFileSync(join(SRC, v.id, name), join(dir, name));
  }
}

const lines = views.map((v) => `  ${JSON.stringify(v)},`);
writeFileSync(INDEX, `// Written by art/pack_views.mjs from the Blender bake: one harbour view a line.\nexport const HARBOUR_VIEWS = [\n${lines.join('\n')}\n];\n`);
const changes = views.reduce((n, v) => n + v.changes.length, 0);
console.log(`packed ${views.length} views, ${changes} changes`);
