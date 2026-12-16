// Take the entry's screenshots from the running game: headless Chrome opens each staged
// photograph (?shot=...) at 1280x800 and saves what the canvas shows; Blender then re-encodes the
// PNG as a JPEG under the 256 KiB cap. Nothing is edited or composited.
//   node serve.ts --port 8048 &   node art/capture_shots.mjs <chrome> <blender>

import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, statSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const chrome = process.argv[2] || 'chrome';
const blender = process.argv[3] || 'blender';
const port = process.env.PORT || '8048';
const shots = JSON.parse(readFileSync('shots.json', 'utf8'));
const raw = resolve('art/out/raw_shots');
mkdirSync(raw, { recursive: true });
mkdirSync('screenshots', { recursive: true });

for (const s of shots) {
  const png = join(raw, s.name.replace(/\.jpg$/, '.png'));
  if (existsSync(png)) rmSync(png);
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1280,800', '--virtual-time-budget=20000', `--screenshot=${png}`,
    `http://localhost:${port}/${s.query}`,
  ], { stdio: 'ignore' });
  console.log('captured', s.name, statSync(png).size);
}

// re-encode each PNG as JPEG, lowering quality until it fits under the cap
const script = `
import bpy, sys, os
args = sys.argv[sys.argv.index('--') + 1:]
for src, dst in zip(args[0::2], args[1::2]):
    img = bpy.data.images.load(src)
    for q in (90, 86, 82, 78, 74, 70, 65, 60):
        img.file_format = 'JPEG'
        img.save(filepath=dst, quality=q)
        if os.path.getsize(dst) <= 250 * 1024:
            break
    print('JPEG', dst, q, os.path.getsize(dst))
`;
const pairs = shots.flatMap((s) => [join(raw, s.name.replace(/\.jpg$/, '.png')), resolve('screenshots', s.name)]);
execFileSync(blender, ['-b', '--factory-startup', '--python-expr', script, '--', ...pairs], { stdio: 'inherit' });
