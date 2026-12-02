import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const RELEASE_DIR = path.join(ROOT, 'release');
const OUT_ZIP = path.join(RELEASE_DIR, 'rock-n-goofy-itch.zip');

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  throw new Error('dist/index.html missing — run `npm run build` first.');
}

fs.mkdirSync(RELEASE_DIR, { recursive: true });
if (fs.existsSync(OUT_ZIP)) fs.unlinkSync(OUT_ZIP);

function dirSize(dir) {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    total += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

execFileSync(
  'powershell.exe',
  [
    '-NoProfile',
    '-Command',
    `Compress-Archive -Path '${DIST}\\*' -DestinationPath '${OUT_ZIP}' -CompressionLevel Optimal -Force`,
  ],
  { stdio: 'inherit' },
);

const rawMb = (dirSize(DIST) / (1024 * 1024)).toFixed(2);
const zipMb = (fs.statSync(OUT_ZIP).size / (1024 * 1024)).toFixed(2);
console.log(`itch.io package ready: ${OUT_ZIP} (${zipMb} MB zipped / ${rawMb} MB unzipped, ADR-0005 budget: <= 25 MB)`);
