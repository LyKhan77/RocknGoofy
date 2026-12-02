import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const REPO = process.cwd();
const OUT_DIR = path.join(REPO, 'exports', 'glb');
const PORT = 4195;
const RENDER_SHEET_PATH = process.env.EXPORT_GLB_SHEET || '';

fs.mkdirSync(OUT_DIR, { recursive: true });

const require = createRequire(path.join(REPO, 'package.json'));
const { chromium } = require('@playwright/test');

// Launch ephemeral Vite dev server so TypeScript instrument builders + Three.js GLTFExporter run natively
// with real HTML5 CanvasTexture support and zero production bundle bloat.
const server = spawn(
  process.execPath,
  [path.join(REPO, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(PORT), '--strictPort'],
  { cwd: REPO, stdio: ['ignore', 'pipe', 'pipe'] },
);

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Vite server start timeout')), 15000);
  server.stdout.on('data', (chunk) => {
    if (chunk.toString().includes(String(PORT))) {
      clearTimeout(timer);
      resolve();
    }
  });
  server.stderr.on('data', (chunk) => {
    const s = chunk.toString();
    if (s.includes('Error')) console.error('[vite]', s.trim());
  });
});

function inspectGlb(buf) {
  if (buf.length < 20) throw new Error('GLB too small');
  const magic = buf.toString('ascii', 0, 4);
  if (magic !== 'glTF') throw new Error(`Invalid GLB magic: ${magic}`);
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`Unexpected glTF version: ${version}`);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const meshes = json.meshes?.length ?? 0;
  const materials = json.materials?.length ?? 0;
  const textures = json.textures?.length ?? 0;
  let verts = 0;
  for (const m of json.meshes || []) {
    for (const p of m.primitives || []) {
      const acc = json.accessors?.[p.attributes?.POSITION];
      if (acc?.count) verts += acc.count;
    }
  }
  return { meshes, materials, textures, verts };
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });

try {
  await page.route(`http://localhost:${PORT}/__glb_export.html`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><html><body></body></html>',
    }),
  );
  await page.goto(`http://localhost:${PORT}/__glb_export.html`, { waitUntil: 'load' });

  const results = await page.evaluate(async (renderSheet) => {
    const mod = await import('/scripts/glbExportClient.ts');
    return mod.runGlbExport(renderSheet);
  }, Boolean(RENDER_SHEET_PATH));

  console.log(`\nExported ${results.out.length} procedural .glb assets to ${path.relative(REPO, OUT_DIR)}:`);
  for (const item of results.out) {
    const buf = Buffer.from(item.base64, 'base64');
    const info = inspectGlb(buf);
    const outPath = path.join(OUT_DIR, `${item.name}.glb`);
    fs.writeFileSync(outPath, buf);
    console.log(
      `  ✓ ${item.name}.glb — ${(buf.length / 1024).toFixed(1)} KB | meshes=${info.meshes} | mats=${info.materials} | tex=${info.textures} | verts=${info.verts}`,
    );
  }

  if (RENDER_SHEET_PATH && results.sheetDataUrl) {
    const b64 = results.sheetDataUrl.replace(/^data:image\/png;base64,/, '');
    fs.mkdirSync(path.dirname(RENDER_SHEET_PATH), { recursive: true });
    fs.writeFileSync(RENDER_SHEET_PATH, Buffer.from(b64, 'base64'));
    console.log(`Saved studio inspection sheet: ${RENDER_SHEET_PATH}`);
  }
} finally {
  await browser.close();
  server.kill();
}
