import fs from 'node:fs';
import path from 'node:path';

const ASSETS_ROOT = path.resolve(process.cwd(), 'public/assets');
const MANIFEST_PATH = path.join(ASSETS_ROOT, 'manifest.json');

function walkFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, base));
    } else if (entry.isFile()) {
      const rel = path.relative(base, full).replace(/\\/g, '/');
      if (rel !== 'manifest.json') out.push(rel);
    }
  }
  return out.sort();
}

export function validateAssetsManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('Missing public/assets/manifest.json');
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.assets)) {
    throw new Error('Invalid manifest schemaVersion or assets array');
  }

  const diskFiles = new Set(walkFiles(ASSETS_ROOT));
  const seenFiles = new Set();
  const seenIds = new Set();

  for (const item of manifest.assets) {
    if (!item.id || !item.file || !item.kind) {
      throw new Error(`Incomplete manifest entry: ${JSON.stringify(item)}`);
    }
    if (seenIds.has(item.id)) throw new Error(`Duplicate manifest id: ${item.id}`);
    seenIds.add(item.id);
    if (seenFiles.has(item.file)) throw new Error(`Duplicate manifest file: ${item.file}`);
    seenFiles.add(item.file);

    const fullPath = path.join(ASSETS_ROOT, item.file);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Manifest references missing file: ${item.file}`);
    }
    if (!item.provenance || typeof item.provenance.aiGenerated !== 'boolean' || !item.provenance.source) {
      throw new Error(`Missing provenance on ${item.id}`);
    }
    if (!item.qc || item.qc.passed !== true) {
      throw new Error(`Asset ${item.id} has not passed QC`);
    }
    if (item.kind === 'model' && (typeof item.triangles !== 'number' || item.triangles > 5000)) {
      throw new Error(`Model ${item.id} exceeds 5000-triangle QC budget (${item.triangles})`);
    }
    const size = fs.statSync(fullPath).size;
    if (typeof item.bytes === 'number' && item.bytes !== size) {
      throw new Error(`Manifest bytes for ${item.id} (${item.bytes}) do not match ${item.file} (${size})`);
    }
  }

  for (const diskRel of diskFiles) {
    if (!seenFiles.has(diskRel)) {
      throw new Error(`Uncataloged file in public/assets/: ${diskRel}`);
    }
  }

  return { count: manifest.assets.length, models: manifest.assets.filter((a) => a.kind === 'model').length };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const res = validateAssetsManifest();
  console.log(`Manifest OK: ${res.count} assets cataloged (${res.models} 3D models).`);
}
