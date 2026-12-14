# Festival Grounds — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Venue festival terasa utuh sampai horizon (tanah rumput/tanah/pasir, gunung, perimeter, zona food truck, instalasi seni, FOH, delay tower, tenda stage 2, backstage, bianglala di tanah) dan crowd terbaca sebagai orang, dalam budget performa per tier.

**Architecture:**
- **Data:** seluruh layout festival masuk `FESTIVAL_VENUE_SPEC` (`schemaVersion: 2`, field `layout`). Fungsi murni di `src/venue/layout.ts` (batas, footprint, sightline, slot crowd/palm) dipakai builder dan test.
- **Procedural di kode:** tanah (`ground.ts`, mask CPU → `DataTexture` + 3 set tekstur CC0), gunung (`horizon.ts`), pagar (`perimeter.ts`), palm/tiang/bianglala (`sky.ts`), prop zona dan placeholder (`props.ts`).
- **Prop hero:** 6 GLB dimodel lewat skrip `bpy` (Blender MCP), masuk `VenueSpec.props` lewat loader yang ada.
- **Crowd:** siluet dari `BODY_FRAMES` (`src/crowd/crowdBody.ts`), 5 body type × 2 LOD `InstancedMesh`, warna per instance dan animasi di vertex shader (`src/crowd/crowdMaterial.ts`); matriks instance statis, per frame hanya uniform.

**Tech Stack:** TypeScript, Vite, three r174, Vitest (node), Playwright, Blender MCP (Blender 5.x).

**Spec:** `docs/superpowers/specs/2026-12-14-festival-grounds-design.md`

## Global Constraints

- Tanpa dependency npm baru.
- Nama "Coachella", logonya, dan karya seni festival nyata tidak boleh muncul di aset, teks, nama file, skrip, atau commit.
- Budget performa (spec §6.10), diukur di shot `wide`, `crowd`, `reverse` terhadap baseline Task 1:

  | Tier | Target FPS | Tambahan draw call maks | Total tri scene maks |
  |---|---|---|---|
  | Low | 30 | +10 | 400k |
  | Medium | 60 | +18 | 650k |
  | High | 60 | +25 | 900k |
  | Ultra | 60 | +30 | 1.2M |

- Unduhan baru: tekstur tanah ≤ 3 MB total; GLB baru ≤ 3,6 MB total, masing-masing ≤ 3000 tri dan ≤ 600 KB, Draco, tanpa lightmap/AO bake, pivot di alas (y = 0), depan model menghadap +Z glTF (−Y di Blender).
- Zona baru tidak menambah `THREE.Light`. Emissive baru statis (tidak berkedip, tidak beranimasi) sehingga aman untuk Reduce Flashing.
- 11 shot di `director.ts` dan `MENU_SHOT` tidak diubah nilainya. Crowd Tier A tidak diubah.
- Low tier wajib menampilkan: tanah, gunung, pagar perimeter, bianglala, delay tower (+ scaffold), siluet near crowd.
- `generate_3d` (kredit user) hanya dengan izin user per prop; default modeling lewat skrip `bpy`.
- RAM dev rendah: jangan jalankan Blender dan browser verifikasi bersamaan; tutup `vite preview` setelah tiap verifikasi.
- `TODO.md` di-overwrite penuh tiap task selesai (status, bukti, metrik). `CHANGELOG.md` `[Unreleased]` diperbarui tiap task yang mengubah tampilan/perilaku game. Versi akhir `0.5.0`.
- Pesan commit diakhiri `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Tekstur tanah gagal dimuat** (offline / 404): tanah tetap tampil dengan warna dasar per lapisan, boot tidak macet. → Task 3: test `VenueGround` dengan loader yang mengembalikan `null`.
2. **GLB prop hero gagal dimuat:** placeholder procedural tetap berukuran footprint × tinggi sehingga zona tidak kosong atau aneh. → Task 6: test ukuran bounding box placeholder.
3. **Tier berubah saat runtime** (mode auto): jumlah crowd per lapis dan visibilitas prop mengikuti tier tanpa rebuild. → Task 8: test `applyQuality` ultra → low → high; Task 6: test gating `minTier`.
4. **Aspect ratio layar selain 16:9** (21:9, 4:3): prop terang tetap tidak jatuh di belakang highway. → Task 2: test proyeksi di tiga aspect.
5. **Low tier terasa kosong:** elemen wajib Low (lihat Global Constraints) tidak boleh ter-gate di atas `low`. → Task 6: test `minTier` delay tower, scaffold, FOH; Task 5: pagar dan bianglala dibangun tanpa syarat tier.

Keputusan yang diambil rencana ini (dicatat sebagai ruling saat eksekusi):
- Pool `phones` di `crowd.ts` dihapus: sudah dimatikan permanen sejak Slice 1 (`activePhoneCount = 0`) dan satu-satunya pemakai `getSparkTexture` (butuh `document`) di crowd, sehingga `CrowdSystem` bisa dites di node.
- Param URL `?shot=<nama>` mengunci Director pada satu shot, untuk baseline, screenshot, dan pengukuran perf yang bisa diulang.
- Roughness map tanah dipakai hanya bila total tekstur ≤ 3 MB; bila lebih, roughness konstan per lapisan (rumput 0.95, tanah 0.9, pasir 0.85).
- Mutu material tanah ditentukan saat konstruksi (tier awal); `applyQuality` tidak menukar tekstur.
- Far LOD hanya animasi lompat (tanpa lengan/kepala). Warna rambut satu uniform gelap (`0x14100c`).
- Delay tower = prop `scaffold` procedural (tinggi 4) + `speaker-tower.glb` di `y = groundY + 4`.

---

### Task 1: Kunci shot + baseline

**Files:**
- Modify: `src/render/director.ts` (export `SHOTS`, `ShotDef`; tambah `lock`), `src/render/renderer.ts` (baca `?shot=` setelah `new Director()` ~line 119), `tests/unit/director.test.ts`, `TODO.md`

**Interfaces:**
- Produces:
  - `export interface ShotDef` dan `export const SHOTS: readonly ShotDef[]` (isi tidak berubah).
  - `Director.lock(name: string | null): void`. Bila nama shot valid: `update` selalu memakai shot itu di fase apa pun (termasuk `menu`), tanpa cut. `null` melepas kunci. Nama tak dikenal diabaikan.
  - Renderer: `/[?&]shot=([a-z]+)/` dari `location.search` → `director.lock(m[1])` (pola `?debug=perf` di `src/core/loop.ts`).

- [ ] **Step 1: Tambah test di `tests/unit/director.test.ts`**

```ts
it('locks onto a named shot in any phase and never cuts away', () => {
  const director = new Director();
  const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 400);
  const store = { phase: 'menu', reduceShake: true, strobe: 0, bassLevel: 0 } as unknown as GameState;
  director.lock('crowd');
  director.update(0.016, cam, store);
  expect(cam.fov).toBe(64);
  for (let i = 0; i < 60; i++) director.update(0.5, cam, { ...store, phase: 'play' } as GameState);
  expect(cam.fov).toBe(64);
  director.lock(null);
  director.update(0.016, cam, store);
  expect(cam.fov).toBe(MENU_SHOT.fov);
});
it('exports the 11 shots', () => {
  expect(SHOTS.map((s) => s.n)).toEqual(['wide', 'pit', 'crowd', 'gtr', 'bass', 'drums', 'singer', 'crane', 'back', 'reverse', 'skyline']);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/director.test.ts`
Expected: FAIL — `director.lock is not a function` / `SHOTS` bukan export.

- [ ] **Step 3: Implementasi `lock` + export + param URL**

- [ ] **Step 4: Jalankan lagi**

Run: `npx vitest run tests/unit/director.test.ts`
Expected: PASS.

- [ ] **Step 5: Baseline**

`npm run build`, `npx vite preview --port 5182`. Lewat Playwright MCP: set `settings.quality` di localStorage `rockgoofy.profile.v2` ke tiap tier (`low`, `medium`, `high`, `ultra`), buka `/?debug=perf&shot=<n>` untuk `wide`, `crowd`, `reverse`, tunggu 5 detik, catat teks `#perf-overlay` (fps, p95, calls, tris). Catat juga waktu boot sampai menu tampil (reload tanpa cache, tier High). Ambil screenshot 12 shot (11 lewat `?shot=`, plus menu tanpa param) di High dan Low, sembunyikan overlay DOM saat shot non-menu; simpan ke scratchpad. Tutup preview.
Expected: tabel 4 tier × 3 shot + 24 path screenshot tercatat di `TODO.md` (overwrite: header Fase 6, daftar Task 1–10).

- [ ] **Step 6: Commit**

```bash
git add src/render/director.ts src/render/renderer.ts tests/unit/director.test.ts TODO.md
git commit -m "feat(director): shot lock via ?shot= and phase 6 baseline"
```

---

### Task 2: VenueSpec v2 + helper layout

**Files:**
- Create: `src/venue/layout.ts`, `tests/unit/venueLayout.test.ts`
- Modify: `src/venue/venueSpec.ts`, `tests/unit/venue.test.ts` (line 17: tolak `schemaVersion: 1`, bukan 2)

**Interfaces:**
- Consumes: `SHOTS`, `MENU_SHOT` (Task 1); `createRng` (`src/core/rng.ts`).
- Produces (di `venueSpec.ts`):
  - `PropKind` += `'food-truck' | 'string-lights' | 'art-amp-knob' | 'art-pick-tower' | 'foh-tower' | 'scaffold' | 'delay-tower' | 'stage2-tent' | 'tour-bus' | 'trailer' | 'genset' | 'catering-tent'`.
  - `VenuePropPlacement` += `readonly footprint?: readonly [number, number]` (lebar X lokal, dalam Z lokal) dan `readonly bright?: boolean`.
  - `interface VenueLayout { groundY; field: { halfX; zMin; zMax }; apronRadius; crowdArea: { zMin; zSplit; zMax; halfWNear; halfWFar }; crowdClusters: readonly (readonly [x, z, r])[]; clusterShare; paths: readonly (readonly [x1, z1, x2, z2])[]; pathWidth; wheel: { x; z; radius }; masts: readonly (readonly [x, z])[]; mountains: { seed; radii: readonly [number, number]; minH; maxH } }` (semua `readonly number` kecuali disebut).
  - `VenueSpec.schemaVersion: 2`, `VenueSpec.layout: VenueLayout`. `validateVenueSpec` menolak versi ≠ 2 dan `layout` yang bukan objek.
- Produces (di `layout.ts`):
  - `GROUNDS_KINDS: ReadonlySet<PropKind>` (12 kind baru di atas).
  - `propBox(p: VenuePropPlacement): THREE.Box3 | null` — AABB dari footprint yang diputar `rotY`, y dari `p.pos[1]` sampai `p.pos[1] + p.targetHeight`; `null` bila tanpa footprint.
  - `insideField(l: VenueLayout, x: number, z: number): boolean`
  - `crowdHalfWidth(l: VenueLayout, z: number): number` — linear dari `halfWNear` di `zMin` ke `halfWFar` di `zMax`.
  - `insideCrowdArea(l: VenueLayout, x: number, z: number): boolean`
  - `segmentHitsBox(a: THREE.Vector3, b: THREE.Vector3, box: THREE.Box3): boolean`
  - `crowdSlots(spec: VenueSpec, count: number, seed: number, band: 'near' | 'far'): { x: Float32Array; z: Float32Array }` — near: z di `[zMin, zSplit]`; far: z di `[zSplit, zMax]` + porsi `clusterShare` di cakram `crowdClusters`. z dibias ke depan (`zMin + span * u^1.35`, seperti sekarang), x seragam di ±`crowdHalfWidth`. Tolak slot di dalam `propBox` (diperlebar 0.5 m) mana pun; setelah 50 penolakan berturut untuk satu slot, lempar `Error('crowdSlots: area too full')`.
  - `palmSlots(spec: VenueSpec, count: number, seed: number): [number, number][]` — di dalam field, di luar area crowd, di luar `propBox`, ≥ 14 m dari pusat bianglala, jarak antar-palm ≥ 6 m; urutan berselang-seling antar-kelompok (jalan masuk z > 75, sisi kiri, sisi kanan, belakang z < −60) agar jumlah kecil tetap merata.

Isi `FESTIVAL_VENUE_SPEC.layout` (nilai awal):

```ts
layout: {
  groundY: -7.2,
  field: { halfX: 110, zMin: -100, zMax: 100 },
  apronRadius: 235,
  crowdArea: { zMin: -10.5, zSplit: 18, zMax: 75, halfWNear: 18, halfWFar: 30 },
  crowdClusters: [[-33, 6, 4], [-33, 26, 4], [33, 18, 4]],
  clusterShare: 0.06,
  paths: [[-20, 14, -42, 14], [-22, 42, -70, 46], [22, 14, 40, 10], [24, 46, 52, 52], [0, 75, 0, 100]],
  pathWidth: 6,
  wheel: { x: 62, z: 58, radius: 22 },
  masts: [[-70, 62], [72, 70], [-46, 92], [46, 92]],
  mountains: { seed: 0x5eed, radii: [245, 278], minH: 10, maxH: 46 },
},
```

Prop baru (semua `pos[1] = -7.2` kecuali delay tower; `glbUrl` hero ditambahkan di Task 9):

| id | kind | x, z | rotY | tinggi | footprint | minTier | bright |
|---|---|---|---|---|---|---|---|
| food-1…4 | food-truck | (−44,0) (−46,14) (−44,28) (−47,41) | π/2 | 3.4 | [7, 3] | medium (food-4: high) | |
| lights-1…3 | string-lights | (−38,7) (−38,21) (−38,35) | 0 | 5 | [1, 12] | medium | ✓ |
| art-knob | art-amp-knob | (44, 6) | −π/2 | 9 | [8, 8] | medium | ✓ |
| art-pick | art-pick-tower | (48, 30) | 0 | 16 | [6, 6] | medium | ✓ |
| foh | foh-tower | (10, 35) | π | 8 | [6, 5] | low | |
| scaffold-l/r | scaffold | (∓22, 25) | 0 | 4 | [3, 3] | low | |
| delay-l/r | delay-tower (`./assets/models/speaker-tower.glb`, `pos[1] = -3.2`) | (∓22, 25) | 0 | 8 | [2.4, 2.4] | low | |
| tent2 | stage2-tent | (−82, 48) | π/2 | 14 | [26, 20] | medium | ✓ |
| bus-1/2 | tour-bus | (−34,−58) (36,−60) | 0 | 3.8 | [3, 13] | high | |
| trailer-1/2 | trailer | (−44,−42) (44,−46) | 0 | 3.6 | [3, 10] | high | |
| genset-1/2 | genset | (−28,−50) (28,−52) | 0 | 2.4 | [2.5, 4] | high | |
| catering | catering-tent | (−48, −72) | 0 | 4 | [10, 8] | high | |

Posisi boleh digeser dalam rentang zona spec §6.1 bila test di bawah gagal; catat posisi akhir di `TODO.md`.

- [ ] **Step 1: Tulis `tests/unit/venueLayout.test.ts`**

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MENU_SHOT, SHOTS } from '../../src/render/director';
import { crowdHalfWidth, crowdSlots, GROUNDS_KINDS, insideCrowdArea, insideField, palmSlots, propBox, segmentHitsBox } from '../../src/venue/layout';
import { FESTIVAL_VENUE_SPEC as S, validateVenueSpec } from '../../src/venue/venueSpec';

const L = S.layout;
const grounds = S.props.filter((p) => GROUNDS_KINDS.has(p.kind));
const boxes = grounds.map((p) => propBox(p)!);
const inCluster = (x: number, z: number) => L.crowdClusters.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) <= r + 1e-6);

describe('festival layout data', () => {
  it('is schema v2 with a layout', () => {
    expect(validateVenueSpec(S)).not.toBeNull();
    expect(validateVenueSpec({ ...S, schemaVersion: 1 })).toBeNull();
    expect(validateVenueSpec({ ...S, layout: undefined })).toBeNull();
    expect(grounds.length).toBe(22);
  });

  it('keeps grounds props on the field, off the stage deck and apart from each other', () => {
    const deck = new THREE.Box3(new THREE.Vector3(-22, -10, -43), new THREE.Vector3(22, 10, -17));
    boxes.forEach((b, i) => {
      expect(b, grounds[i].id).not.toBeNull();
      expect(insideField(L, b.min.x, b.min.z) && insideField(L, b.max.x, b.max.z), grounds[i].id).toBe(true);
      expect(b.intersectsBox(deck), grounds[i].id).toBe(false);
      boxes.forEach((o, j) => {
        const sameSpot = grounds[i].pos[0] === grounds[j].pos[0] && grounds[i].pos[2] === grounds[j].pos[2];
        if (j > i && !sameSpot) expect(b.intersectsBox(o), `${grounds[i].id} × ${grounds[j].id}`).toBe(false);
      });
    });
  });

  it('leaves every camera sightline clear of grounds props', () => {
    const lines: [THREE.Vector3, THREE.Vector3, string][] = [[new THREE.Vector3(...MENU_SHOT.pos), new THREE.Vector3(...MENU_SHOT.look), 'menu']];
    for (const s of SHOTS) for (const [k, e] of [['a', s.a], ['b', s.b]] as const)
      lines.push([new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[3], e[4], e[5]), `${s.n}:${k}`]);
    for (const [a, b, n] of lines) boxes.forEach((box, i) => expect(segmentHitsBox(a, b, box), `${n} × ${grounds[i].id}`).toBe(false));
  });

  it.each([16 / 9, 21 / 9, 4 / 3])('keeps bright props out of the highway area at aspect %f', (aspect) => {
    const bright = grounds.filter((p) => p.bright);
    expect(bright.length).toBe(6);
    const cam = new THREE.PerspectiveCamera(50, aspect, 0.1, 400);
    for (const s of SHOTS) for (const e of [s.a, s.b]) {
      cam.fov = s.fov;
      cam.updateProjectionMatrix();
      cam.position.set(e[0], e[1], e[2]);
      cam.lookAt(e[3], e[4], e[5]);
      cam.updateMatrixWorld();
      for (const p of bright) {
        const v = new THREE.Vector3(p.pos[0], p.pos[1] + p.targetHeight / 2, p.pos[2]).project(cam);
        const behindHighway = v.z > -1 && v.z < 1 && Math.abs(v.x) < 0.35 && v.y < 0.6;
        expect(behindHighway, `${s.n} × ${p.id}`).toBe(false);
      }
    }
  });
});

describe('crowd and palm slots', () => {
  it('places crowd inside the crowd area (far: or a cluster) and never inside a prop', () => {
    for (const [band, n] of [['near', 1500], ['far', 6000]] as const) {
      const { x, z } = crowdSlots(S, n, 0xc0ffee, band);
      expect(x.length).toBe(n);
      for (let i = 0; i < n; i++) {
        const ok = insideCrowdArea(L, x[i], z[i]) || (band === 'far' && inCluster(x[i], z[i]));
        expect(ok, `${band} ${i}`).toBe(true);
        const p = new THREE.Vector3(x[i], L.groundY + 0.5, z[i]);
        expect(boxes.some((b) => b.containsPoint(p)), `${band} ${i}`).toBe(false);
        if (band === 'near') expect(z[i]).toBeLessThanOrEqual(L.crowdArea.zSplit);
      }
    }
    expect(crowdHalfWidth(L, L.crowdArea.zMax)).toBeCloseTo(L.crowdArea.halfWFar, 5);
  });

  it('is deterministic per seed', () => {
    expect(crowdSlots(S, 200, 7, 'far')).toEqual(crowdSlots(S, 200, 7, 'far'));
  });

  it('spreads palms on the field, outside the crowd, props and wheel, at least 6 m apart', () => {
    const palms = palmSlots(S, 36, 11);
    expect(palms.length).toBe(36);
    palms.forEach(([x, z], i) => {
      expect(insideField(L, x, z)).toBe(true);
      expect(insideCrowdArea(L, x, z)).toBe(false);
      expect(boxes.some((b) => b.containsPoint(new THREE.Vector3(x, L.groundY + 1, z)))).toBe(false);
      expect(Math.hypot(x - L.wheel.x, z - L.wheel.z)).toBeGreaterThanOrEqual(14);
      palms.forEach(([x2, z2], j) => { if (j > i) expect(Math.hypot(x - x2, z - z2)).toBeGreaterThanOrEqual(6); });
    });
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/venueLayout.test.ts tests/unit/venue.test.ts`
Expected: FAIL — modul `layout` tidak ada.

- [ ] **Step 3: Implementasi `venueSpec.ts` v2 + `layout.ts`**

- [ ] **Step 4: Jalankan lagi; geser posisi prop bila test sightline/bright gagal**

Run: `npx vitest run tests/unit/venueLayout.test.ts tests/unit/venue.test.ts`
Expected: PASS.

- [ ] **Step 5: Suite + commit**

Run: `npm test` → semua PASS. Overwrite `TODO.md`.

```bash
git add src/venue/venueSpec.ts src/venue/layout.ts tests/unit/venueLayout.test.ts tests/unit/venue.test.ts TODO.md
git commit -m "feat(venue): festival layout data (VenueSpec v2) and layout helpers"
```

---

### Task 3: Tanah festival

**Files:**
- Create: `src/venue/ground.ts`, `tests/unit/ground.test.ts`, `public/assets/textures/ground/{grass,dirt,sand}_{diff,nor,rough}.jpg`
- Modify: `src/venue/stage.ts` (hapus lantai baja di `buildStage`, line 89–99; `propsReady` menunggu tanah juga), `public/assets/manifest.json`, `tests/unit/venue.test.ts`, `CHANGELOG.md`

**Interfaces:**
- Consumes: `VenueLayout` (Task 2).
- Produces:
  - `groundWeights(l: VenueLayout, x: number, z: number): [grass: number, dirt: number, sand: number]` — jumlah = 1. Tanah: di area crowd dan dalam `pathWidth / 2` dari segmen `paths`. Pasir: di luar field (transisi ~10 m). Rumput: sisanya. Variasi noise ±0.15 sebelum normalisasi, deterministik.
  - `buildGroundMask(l: VenueLayout, size: number): Uint8Array` — RGBA `size × size` (R rumput, G tanah, B pasir, 0–255) menutup persegi field `[-halfX, halfX] × [zMin, zMax]`.
  - `type TextureLoad = (url: string) => Promise<THREE.Texture | null>`
  - `class VenueGround { constructor(scene: THREE.Scene, l: VenueLayout, tier: QualityTier, load?: TextureLoad); readonly ready: Promise<void> }` — mesh `'Ground'` (bidang field) + mesh `'GroundApron'` (cakram pasir sampai `apronRadius`), keduanya di `y = groundY`, `receiveShadow`. Shader (`onBeforeCompile` pada `MeshStandardMaterial`) mencampur 3 lapisan dengan mask `DataTexture`, UV dunia (tile ~6 m). Low tier: hanya diffuse. Tekstur `null` → warna dasar per lapisan (rumput `0x2b3a22`, tanah `0x4a3b2c`, pasir `0x6b5a44`), `ready` tetap resolve.

- [ ] **Step 1: Unduh tekstur CC0**

Pilih tiga set Poly Haven (rumput aus, tanah/jalur, pasir), resolusi file lewat `https://api.polyhaven.com/files/<id>`, unduh varian `1k` JPG (diff, nor_gl, rough) ke `public/assets/textures/ground/` dengan nama di atas. Hitung total byte. Bila > 3 MB, hapus file `*_rough.jpg` (ruling: roughness konstan).
Expected: file ada, total ≤ 3 000 000 byte. Tambah entri manifest per file: `kind: 'texture'`, `provenance: { source: 'polyhaven', sourceUrl, license: 'CC0', date, aiGenerated: false }`, `qc: { passed: true, checkedAt }`, `bytes`.

- [ ] **Step 2: Tulis `tests/unit/ground.test.ts` + tambah test manifest**

```ts
const w = (x: number, z: number) => groundWeights(L, x, z);
it('weights sum to one and follow the zones', () => {
  for (const [x, z] of [[0, 30], [-80, -20], [0, 160], [-31, 14]]) expect(w(x, z).reduce((a, b) => a + b)).toBeCloseTo(1, 5);
  expect(w(0, 30)[1]).toBeGreaterThanOrEqual(0.6);   // crowd area → dirt
  expect(w(-31, 14)[1]).toBeGreaterThanOrEqual(0.6); // food-row path → dirt
  expect(w(-80, -20)[0]).toBeGreaterThanOrEqual(0.6); // open field → grass
  expect(w(0, 160)[2]).toBeGreaterThanOrEqual(0.9);  // beyond the field → sand
});
it('builds an RGBA mask', () => expect(buildGroundMask(L, 64).length).toBe(64 * 64 * 4));
it('falls back to base colours when textures fail and still resolves', async () => {
  const scene = new THREE.Scene();
  const g = new VenueGround(scene, L, 'high', async () => null);
  await g.ready;
  const mesh = scene.getObjectByName('Ground') as THREE.Mesh;
  expect((mesh.material as THREE.MeshStandardMaterial).map).toBeNull();
  expect(scene.getObjectByName('GroundApron')).toBeDefined();
});
```

Di `venue.test.ts`: entri `kind === 'texture'` ber-`license: 'CC0'` dan total `bytes` ≤ 3 000 000.

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/ground.test.ts tests/unit/venue.test.ts`
Expected: FAIL — modul `ground` tidak ada.

- [ ] **Step 4: Implementasi `ground.ts`; `VenueStage` membuat `VenueGround(scene, spec.layout, profile.tier)` menggantikan lantai, `propsReady` = `Promise.all([props.ready, ground.ready])`**

- [ ] **Step 5: Jalankan test + build**

Run: `npx vitest run tests/unit/ground.test.ts tests/unit/venue.test.ts && npm run build`
Expected: PASS; manifest OK.

- [ ] **Step 6: Cek visual + commit**

Screenshot `wide`, `crowd`, `reverse` di High dan Low (`vite preview` + `?shot=`). Tidak ada lantai baja; jalur tanah terlihat. Path dicatat di `TODO.md`. CHANGELOG `[Unreleased]` → Changed.

```bash
git add src/venue/ground.ts src/venue/stage.ts tests/unit/ground.test.ts tests/unit/venue.test.ts public/assets/textures/ground public/assets/manifest.json TODO.md CHANGELOG.md
git commit -m "feat(venue): festival ground with grass, dirt paths and sand apron"
```

---

### Task 4: Gunung dan langit senja

**Files:**
- Create: `src/venue/horizon.ts`, `tests/unit/horizon.test.ts`
- Modify: `src/venue/sky.ts` (constructor menerima `spec: VenueSpec`, menambah horizon; shader dome dapat band ember), `src/render/renderer.ts` (`new VenueSky(this.venueScene, store.quality, FESTIVAL_VENUE_SPEC)`), `src/core/config.ts` (`C_HORIZON`), `CHANGELOG.md`

**Interfaces:**
- Consumes: `VenueLayout.mountains`, `groundY`.
- Produces:
  - `ridgeHeights(seed: number, segments: number, minH: number, maxH: number): Float32Array` — tinggi per segmen sudut; indeks 0 = arah −z, berputar. Noise berlapis (≥ 2 oktaf) dikali bobot arah `0.45 + 0.55 * (1 + cos θ) / 2` lalu dipetakan ke `[minH, maxH]`. Deterministik.
  - `buildHorizon(l: VenueLayout): THREE.Group` — 2 strip cincin (radius `radii[0]` depan, `radii[1]` belakang, 256 segmen), alas di `groundY − 2`, puncak `groundY + h`; lapis depan lebih gelap; `MeshBasicMaterial({ vertexColors: true, fog: false })`; `renderOrder` setelah dome.
  - Dome: uniform `uEmber` (`0xff7a3d`) — band jingga tipis tepat di atas horizon, hanya di lobe −z. `C_HORIZON` awal `0x4a1a2e` (setel saat cek visual, tetap dalam palet art bible).

- [ ] **Step 1: Tulis `tests/unit/horizon.test.ts`**

```ts
it('is deterministic, bounded and taller behind the stage (−z)', () => {
  const h = ridgeHeights(7, 256, 10, 46);
  expect(h).toEqual(ridgeHeights(7, 256, 10, 46));
  for (const v of h) { expect(v).toBeGreaterThanOrEqual(10); expect(v).toBeLessThanOrEqual(46); }
  const mean = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += h[i % 256]; return s / (b - a); };
  expect(mean(-32 + 256, 32 + 256)).toBeGreaterThan(1.3 * mean(96, 160));
});
it('builds unfogged silhouettes inside the sky dome, seated below the ground', () => {
  const g = buildHorizon(L);
  const p = new THREE.Vector3();
  let minY = Infinity;
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    expect((o.material as THREE.Material).fog).toBe(false);
    const pos = o.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const r = Math.hypot(p.x, p.z);
      expect(r).toBeGreaterThanOrEqual(L.mountains.radii[0] - 1);
      expect(r).toBeLessThanOrEqual(Math.min(L.mountains.radii[1] + 1, 299));
      minY = Math.min(minY, p.y);
    }
  });
  expect(minY).toBeLessThanOrEqual(L.groundY);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/horizon.test.ts`
Expected: FAIL — modul `horizon` tidak ada.

- [ ] **Step 3: Implementasi `horizon.ts`, wiring di `sky.ts`/`renderer.ts`, band ember + `C_HORIZON`**

- [ ] **Step 4: Jalankan test + build**

Run: `npx vitest run tests/unit/horizon.test.ts && npm run build`
Expected: PASS.

- [ ] **Step 5: Cek visual + commit**

Screenshot `wide`, `crane`, menu, `reverse`, `skyline` (High): gunung terbaca sebagai siluet di depan glow senja di belakang panggung, tidak tertelan fog. Path di `TODO.md`. CHANGELOG → Added.

```bash
git add src/venue/horizon.ts src/venue/sky.ts src/render/renderer.ts src/core/config.ts tests/unit/horizon.test.ts TODO.md CHANGELOG.md
git commit -m "feat(venue): mountain silhouettes and dusk ember band"
```

---

### Task 5: Perimeter, palm, tiang lampu, bianglala

**Files:**
- Create: `src/venue/perimeter.ts`, `tests/unit/perimeter.test.ts`
- Modify: `src/venue/sky.ts` (`buildWheel` pakai `layout.wheel`; palm dari `palmSlots`; tiang dari `layout.masts`), `CHANGELOG.md`

**Interfaces:**
- Consumes: `palmSlots`, `VenueLayout` (Task 2).
- Produces:
  - `buildFence(l: VenueLayout): THREE.InstancedMesh` — nama `'Fence'`, panel 3.5 m × 2.4 m dengan scrim gelap, mengelilingi persegi field (|x| = `halfX`, z = `zMin`/`zMax`), celah masuk |x| < 6 di `z = zMax`. Satu draw call. Dibangun di semua tier.
  - `export const WHEEL_CLEARANCE = 3`; `wheelHubY(l: VenueLayout): number` = `groundY + radius + WHEEL_CLEARANCE`.
  - `buildWheelLegs(l: VenueLayout): THREE.Mesh` — A-frame dua sisi dari hub ke tanah + alas; nama `'WheelLegs'`. Dibangun di semua tier.
  - Dua glow jauh (`DistantGlow`, sekarang di x ±70, z 70) dipindah ke luar perimeter (z ≥ 130, |x| 60–90), tetap sebagai cahaya kota/kemah.
  - `VenueSky`: hub bianglala di `(wheel.x, wheelHubY, wheel.z)`; `maxPalms` instance memakai `palmSlots(spec, QUALITY_POOL_MAX.palms, 11)` (urutan menjamin jumlah kecil tetap merata); tiang lampu di `layout.masts`.

- [ ] **Step 1: Tulis `tests/unit/perimeter.test.ts`**

```ts
it('fences the field rectangle with an entry gap', () => {
  const fence = buildFence(L);
  expect(fence.count).toBeGreaterThan(100);
  const m = new THREE.Matrix4(); const p = new THREE.Vector3();
  for (let i = 0; i < fence.count; i++) {
    fence.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    const onEdge = Math.abs(Math.abs(p.x) - L.field.halfX) < 0.5 || Math.abs(p.z - L.field.zMin) < 0.5 || Math.abs(p.z - L.field.zMax) < 0.5;
    expect(onEdge).toBe(true);
    if (Math.abs(p.z - L.field.zMax) < 0.5) expect(Math.abs(p.x)).toBeGreaterThanOrEqual(6);
  }
});
it('stands the wheel on the ground', () => {
  expect(wheelHubY(L)).toBeCloseTo(L.groundY + L.wheel.radius + 3, 5);
  const box = new THREE.Box3().setFromObject(buildWheelLegs(L));
  expect(box.min.y).toBeCloseTo(L.groundY, 1);
  expect(box.max.y).toBeGreaterThanOrEqual(wheelHubY(L) - 0.5);
});
it('keeps masts on the field', () => L.masts.forEach(([x, z]) => expect(insideField(L, x, z)).toBe(true)));
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/perimeter.test.ts`
Expected: FAIL — modul `perimeter` tidak ada.

- [ ] **Step 3: Implementasi `perimeter.ts` (fence, `WHEEL_CLEARANCE`, `wheelHubY`, `buildWheelLegs`) + perubahan `sky.ts`**

- [ ] **Step 4: Jalankan test + build**

Run: `npx vitest run tests/unit/perimeter.test.ts tests/unit/venueLayout.test.ts && npm run build`
Expected: PASS.

- [ ] **Step 5: Cek visual + commit**

Screenshot `reverse`, `skyline`, menu (High, Low): bianglala berdiri di tanah, palm dan pagar menutup tepi, tidak ada objek melayang. CHANGELOG → Changed.

```bash
git add src/venue/perimeter.ts src/venue/sky.ts tests/unit/perimeter.test.ts TODO.md CHANGELOG.md
git commit -m "feat(venue): perimeter fence, palms and masts on the grounds, wheel on its legs"
```

---

### Task 6: Prop zona procedural + placeholder hero

**Files:**
- Modify: `src/venue/props.ts` (export `buildProceduralProp`; kind baru; placeholder hero), `tests/unit/venueProps.test.ts` (create), `CHANGELOG.md`

**Interfaces:**
- Consumes: `PropKind`, `VenuePropPlacement.footprint`, `GROUNDS_KINDS` (Task 2).
- Produces:
  - `export function buildProceduralProp(kind: PropKind, targetHeight: number, footprint?: readonly [number, number]): THREE.Group`. Prop yang sudah ada tetap dinormalisasi lewat tinggi saja (perilaku sekarang). Kind baru dibangun sesuai `footprint × targetHeight` (skala non-uniform boleh), alas di y = 0, depan menghadap +Z.
  - Procedural final: `string-lights` (2 tiang + lengkung bohlam emissive), `scaffold` (rangka pipa + deck), `trailer`, `genset`, `catering-tent`.
  - Placeholder hero (sampai GLB Task 9 ada, dan fallback bila GLB gagal): `food-truck`, `art-amp-knob`, `art-pick-tower`, `foh-tower`, `stage2-tent`, `tour-bus` — siluet sederhana sesuai bentuk (kotak berpanel, cincin, prisma, menara), dengan aksen emissive untuk prop `bright`.
  - Tidak ada `THREE.Light` di prop mana pun; emissive statis.
  - `VenueProps` mengoper `p.footprint` ke `buildProceduralProp`.

- [ ] **Step 1: Tulis `tests/unit/venueProps.test.ts`**

```ts
const grounds = S.props.filter((p) => GROUNDS_KINDS.has(p.kind));
it.each(grounds.map((p) => [p.id, p] as const))('%s matches its footprint and height', (_id, p) => {
  const size = new THREE.Box3().setFromObject(buildProceduralProp(p.kind, p.targetHeight, p.footprint)).getSize(new THREE.Vector3());
  expect(size.y).toBeCloseTo(p.targetHeight, 1);
  expect(Math.abs(size.x - p.footprint![0]) / p.footprint![0]).toBeLessThan(0.1);
  expect(Math.abs(size.z - p.footprint![1]) / p.footprint![1]).toBeLessThan(0.1);
});
it('adds no lights and gives every bright prop an emissive surface', () => {
  for (const p of grounds) {
    const g = buildProceduralProp(p.kind, p.targetHeight, p.footprint);
    let lights = 0; let glow = false;
    g.traverse((o) => {
      if (o instanceof THREE.Light) lights++;
      if (o instanceof THREE.Mesh) { const m = o.material as THREE.MeshStandardMaterial; if (m.emissiveIntensity > 0 && m.emissive?.getHex()) glow = true; }
    });
    expect(lights, p.id).toBe(0);
    if (p.bright) expect(glow, p.id).toBe(true);
  }
});
it('keeps the Low-tier essentials ungated', () => {
  for (const p of S.props) if (['scaffold', 'delay-tower', 'foh-tower'].includes(p.kind)) expect(p.minTier, p.id).toBe('low');
  expect(grounds.filter((p) => isTierAtLeast('low', p.minTier)).length).toBe(5);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/venueProps.test.ts`
Expected: FAIL — `buildProceduralProp` bukan export.

- [ ] **Step 3: Implementasi kind baru + placeholder di `props.ts`**

- [ ] **Step 4: Jalankan test + build**

Run: `npx vitest run tests/unit/venueProps.test.ts tests/unit/venue.test.ts && npm run build`
Expected: PASS.

- [ ] **Step 5: Cek visual + commit**

Screenshot `crowd`, `back`, `crane`, `reverse`, `drums` (High) dan `crowd`, `reverse` (Low). Zona sisi, backstage, FOH, delay tower terlihat; tidak ada objek terang di belakang highway. CHANGELOG → Added.

```bash
git add src/venue/props.ts tests/unit/venueProps.test.ts TODO.md CHANGELOG.md
git commit -m "feat(venue): festival zone props and hero placeholders"
```

---

### Task 7: Geometri siluet crowd

**Files:**
- Create: `src/crowd/crowdBody.ts`, `tests/unit/crowdBody.test.ts`

**Interfaces:**
- Consumes: `BODY_FRAMES` (`src/characters/body/bodyFrame.ts`), `bodyRings`, `SHOULDER_Y_FRAC`, `HEAD_Y_FRAC`, `HAND_CENTER` (`bodyMesh.ts`), `loftGeometry` (`loft.ts`), `mergeParts`.
- Produces:
  - `type CrowdLod = 'near' | 'far'`; `CROWD_TRI_BUDGET: Record<CrowdLod, number> = { near: 300, far: 60 }`.
  - `CROWD_REGION = { skin: 0, top: 1, bottom: 2, hair: 3 } as const`; `CROWD_PART = { body: 0, armL: 1, armR: 2, head: 3 } as const`.
  - `buildCrowdBody(type: BodyType, lod: CrowdLod): THREE.BufferGeometry` — rest pose (lengan tergantung) di ruang root, kaki di y = 0, menghadap +Z. Atribut `position`, `normal`, `aRegion` (float), `aPart` (float). `userData.pivots = { shoulderL, shoulderR, neck }` (tuple `[x, y, z]`).
  - Perakitan mengikuti posisi pivot rig di `src/characters/builder.ts`: pelvis di root, hip `(±hips[0]·0.56, hipY − 0.04)`, knee `−thighLen`, torso `hipY + 0.08`, bahu torso `(±shoulderHalfW, torsoLen·SHOULDER_Y_FRAC)`, siku `−upperArmLen`, kepala torso `neckY·HEAD_Y_FRAC`, bola kepala `+0.23·headScale` radius `0.25·headScale`.
  - Near: ring dari `bodyRings` dengan radial kecil (mis. 5), tangan/kaki disederhanakan, blob rambut. Region: torso + lengan atas = top; pelvis + paha + betis = bottom; kepala, lengan bawah, tangan = skin; rambut = hair. Part: lengan kiri/kanan = armL/armR (dari bahu), kepala + rambut = head. Konvensi sisi mengikuti rig: `sx = −1` (x < 0) = kanan (`R`), `sx = +1` = kiri (`L`).
  - Far: siluet minimal (kepala, bahu/torso, dua kaki), semua `aPart = body`.

- [ ] **Step 1: Tulis `tests/unit/crowdBody.test.ts`**

```ts
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
const standing = (f: BodyFrame) => f.hipY + 0.08 + f.neckY * HEAD_Y_FRAC + (0.23 + 0.25 * 1.06) * f.headScale;
describe.each(BODY_TYPES)('%s', (type) => {
  it.each(['near', 'far'] as const)('%s LOD fits budget, stands on y=0 at rig height', (lod) => {
    const g = buildCrowdBody(type, lod);
    expect(tris(g)).toBeLessThanOrEqual(CROWD_TRI_BUDGET[lod]);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(0, 1);
    expect(Math.abs(g.boundingBox!.max.y - standing(BODY_FRAMES[type]))).toBeLessThan(0.12);
    const n = g.getAttribute('position').count;
    expect(g.getAttribute('aRegion').count).toBe(n);
    expect(g.getAttribute('aPart').count).toBe(n);
  });
  it('near LOD carries every region and both arms plus the head as animatable parts', () => {
    const g = buildCrowdBody(type, 'near');
    const set = (name: string) => new Set(Array.from(g.getAttribute(name).array as Float32Array));
    expect([...set('aRegion')].sort()).toEqual([0, 1, 2, 3]);
    expect([...set('aPart')].sort()).toEqual([0, 1, 2, 3]);
    expect(g.userData.pivots.shoulderR[0]).toBeLessThan(0); // rig: sx −1 = sisi kanan karakter
    expect(g.userData.pivots.shoulderL[0]).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/crowdBody.test.ts`
Expected: FAIL — modul `crowdBody` tidak ada.

- [ ] **Step 3: Implementasi `crowdBody.ts`**

- [ ] **Step 4: Jalankan lagi**

Run: `npx vitest run tests/unit/crowdBody.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/crowd/crowdBody.ts tests/unit/crowdBody.test.ts TODO.md
git commit -m "feat(crowd): silhouette bodies from the character body frames"
```

---

### Task 8: Sistem crowd siluet

**Files:**
- Create: `src/crowd/crowdMaterial.ts`, `tests/unit/crowd.test.ts`
- Modify: `src/crowd/crowd.ts` (pool near/far diganti; pool `phones` dan `selfCheck` dihapus; konstruktor menerima spec), `src/render/renderer.ts` (`new CrowdSystem(this.venueScene, store.quality, FESTIVAL_VENUE_SPEC)`), `CHANGELOG.md`

**Interfaces:**
- Consumes: `buildCrowdBody`, `CROWD_PART`, `CROWD_REGION` (Task 7); `crowdSlots`, `VenueSpec` (Task 2).
- Produces:
  - `createCrowdMaterial(pivots: { shoulderL: readonly number[]; shoulderR: readonly number[]; neck: readonly number[] }, lod: CrowdLod): THREE.MeshStandardMaterial` — `userData.uniforms` berisi `uTime`, `uJump`, `uBang`, `uArmGate`, `uSurge`, `uHair`; `customProgramCacheKey` per LOD. Instanced attribute dibaca shader: `aTop`, `aBottom`, `aSkin` (vec3), `aAnim` (vec2: phase, armMode 0 tanpa / 1 kanan (`armR`) / 2 dua tangan).
  - Shader (via `onBeforeCompile`), mengikuti rumus `update` sekarang:
    - semua vertex: `y += max(0, sin(uTime·6.2 + phase·0.7)) · uJump`; near: `z += uSurge`;
    - near `aPart == head`: putar sekitar pivot `neck` di sumbu X sebesar `sin(uTime·9.4 + phase) · uBang · 0.45`;
    - near `aPart == armL/armR` dan armMode mencakup lengan itu: putar sekitar pivot bahu di sumbu X sebesar `uArmGate · (−2.2 − |sin(uTime·5.2 + phase)| · 0.45)`;
    - normal ikut diputar; warna diffuse dari region (`aSkin`/`aTop`/`aBottom`/`uHair`).
  - `CrowdSystem(scene, profile, spec)`: 5 `InstancedMesh` near (nama `CrowdNear_<type>`) + 5 far (`CrowdFar_<type>`), kapasitas dari `QUALITY_POOL_MAX`. Instance `i` → `BODY_TYPES[i % 5]`; slot dari `crowdSlots(spec, max, seed, band)` (seed near `0x4e454152`, far `0x46415221`); matriks statis (posisi, yaw ±0.45 rad menghadap −z, skala `0.68 · (0.92..1.08)`).
  - Warna: top = `ART_PALETTE_TINTS` acak × 0.30–0.45; bottom dari `[0x1b2233, 0x121212, 0x2a2418, 0x1a1a24]`; skin = `SKIN_PALETTE` acak × 0.55; armMode: 0 (66%), 1 (17%), 2 (17%).
  - `applyQuality(profile)`: hitungan mesh `k` = `floor((n − k + 4) / 5)` untuk `n` = `profile.crowd.instanced` (near) / `profile.crowd.far` (far); far tak terlihat bila 0. Tier A dan totem tidak berubah.
  - `update(t, store)`: hanya menulis uniform (`uJump = (0.35 + bass·1.5)·jumpScale` near, `(0.25 + bass·0.9)` far; `uBang = (0.30 + mid·0.75)·bangScale`; `uArmGate = stage >= 3 ? 1 : 0`; `uSurge = stageSurge`) + loop Tier A dan totem yang ada. Far: `uBang = 0`, `uArmGate = 0`, `uSurge = 0`.

- [ ] **Step 1: Tulis `tests/unit/crowd.test.ts`**

```ts
const sum = (scene: THREE.Scene, prefix: string) => {
  let n = 0;
  scene.traverse((o) => { if (o instanceof THREE.InstancedMesh && o.name.startsWith(prefix) && o.visible) n += o.count; });
  return n;
};
it('follows the tier at runtime', () => {
  const scene = new THREE.Scene();
  const sys = new CrowdSystem(scene, QUALITY_PROFILES.ultra, S);
  expect([sum(scene, 'CrowdNear_'), sum(scene, 'CrowdFar_')]).toEqual([1500, 6000]);
  sys.applyQuality(QUALITY_PROFILES.low);
  expect([sum(scene, 'CrowdNear_'), sum(scene, 'CrowdFar_')]).toEqual([300, 0]);
  sys.applyQuality(QUALITY_PROFILES.high);
  expect([sum(scene, 'CrowdNear_'), sum(scene, 'CrowdFar_')]).toEqual([1200, 4000]);
});
it('uses 10 silhouette meshes and seats every instance inside the crowd area', () => {
  const scene = new THREE.Scene();
  new CrowdSystem(scene, QUALITY_PROFILES.ultra, S);
  const meshes: THREE.InstancedMesh[] = [];
  scene.traverse((o) => { if (o instanceof THREE.InstancedMesh && /^Crowd(Near|Far)_/.test(o.name)) meshes.push(o); });
  expect(meshes.length).toBe(10);
  const m = new THREE.Matrix4(); const p = new THREE.Vector3();
  for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    const inCluster = S.layout.crowdClusters.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) <= r + 1e-4);
    expect(insideCrowdArea(S.layout, p.x, p.z) || inCluster).toBe(true);
    expect(p.y).toBeCloseTo(S.layout.groundY, 3);
  }
});
it('drives the shader from crowd stage', () => {
  const scene = new THREE.Scene();
  const sys = new CrowdSystem(scene, QUALITY_PROFILES.high, S);
  const near = (scene.getObjectByName('CrowdNear_regular') as THREE.InstancedMesh).material as THREE.Material;
  const u = near.userData.uniforms;
  sys.update(1, { phase: 'play', crowdStage: 5, bassLevel: 1, midLevel: 0.5, combo: 0 } as unknown as GameState);
  expect(u.uSurge.value).toBeCloseTo(-2.2, 5);
  expect(u.uArmGate.value).toBe(1);
  sys.update(2, { phase: 'play', crowdStage: 1, bassLevel: 0, midLevel: 0, combo: 0 } as unknown as GameState);
  expect(u.uArmGate.value).toBe(0);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/unit/crowd.test.ts`
Expected: FAIL — konstruktor/mesh bernama belum ada.

- [ ] **Step 3: Implementasi `crowdMaterial.ts` + rombak `crowd.ts` + wiring renderer**

- [ ] **Step 4: Jalankan test + suite + build**

Run: `npx vitest run tests/unit/crowd.test.ts && npm test && npm run build`
Expected: PASS.

- [ ] **Step 5: Cek visual + perf cepat + commit**

Screenshot `pit`, `crowd`, `reverse`, `wide` (High, Low) di fase play (lagu demo) agar animasi terlihat: crowd terbaca sebagai orang, lompat/angkat tangan/headbang jalan, tidak hitam rata. Catat `calls`/`tris` Ultra di `reverse` (`?debug=perf`); bila total tri Ultra > 1.2M, turunkan `crowd.far` Ultra (ruling + catat). CHANGELOG → Changed.

```bash
git add src/crowd/crowdMaterial.ts src/crowd/crowd.ts src/render/renderer.ts tests/unit/crowd.test.ts TODO.md CHANGELOG.md
git commit -m "feat(crowd): GPU-animated human silhouettes replace tube crowd"
```

---

### Task 9: Prop hero GLB (Blender)

**Files:**
- Create: `scripts/blender/{food-truck,foh-tower,tour-bus,stage2-tent,art-amp-knob,art-pick-tower}.py`, `public/assets/models/<nama yang sama>.glb`
- Modify: `src/venue/venueSpec.ts` (`glbUrl: './assets/models/<kind>.glb'` untuk 6 kind hero), `public/assets/manifest.json`, `tests/unit/venue.test.ts`, `CHANGELOG.md`

**Interfaces:**
- Consumes: footprint, tinggi, dan `bright` dari tabel Task 2; placeholder Task 6 tetap sebagai fallback.
- Produces: 6 GLB; entri manifest `id: 'prop.<kind>'`, `kind: 'model'`, `triangles`, `bytes`, `provenance: { source: 'claude-bpy-script', prompt: 'scripts/blender/<kind>.py', date, license: 'Project original', aiGenerated: true }`, `qc: { passed: true, checkedAt }`.

Panduan bentuk (orisinal, gaya art bible: stylized, panel tegas, aksen magenta/cyan/volt):
- **food-truck:** van boxy, jendela servis + kanopi di sisi depan (+Z glTF), menu board emissive.
- **foh-tower:** scaffold 2 lantai, atap kanopi, meja mixer, kain scrim.
- **tour-bus:** bus wisata panjang, jendela gelap, strip aksen.
- **stage2-tent:** tenda besar setengah terbuka (rangka busur + kain), interior emissive magenta-cyan.
- **art-amp-knob:** knob amp raksasa di alas, angka 0–11 timbul, cincin LED emissive volt.
- **art-pick-tower:** menara bertumpuk dari bentuk pick gitar, panel warna elemen Flow (`#3ad7ff`, `#ff5212`, `#ff2e93`, `#ffe600`), petir emissive.

- [ ] **Step 1: Pastikan Blender siap**

Tutup `vite preview`/browser. Panggil `get_addon_status` dan `get_scene_info` (Blender MCP). Bila Blender tidak terhubung, minta user membuka Blender dengan addon MCP.
Expected: status addon aktif.

- [ ] **Step 2: Per prop — tulis skrip, jalankan, lihat**

Tulis `scripts/blender/<kind>.py` (scene baru, model dari primitif + bevel, material Principled sederhana tanpa tekstur bake, ukuran sesuai footprint × tinggi, origin di alas, depan ke −Y Blender). Jalankan isinya lewat `execute_blender_code`; periksa dengan `look`.
Expected: siluet terbaca dari jarak shot (cek `look` dari sudut rendah dan jauh).

- [ ] **Step 3: Per prop — QC + ekspor**

Lewat `execute_blender_code`: hitung tri (setelah triangulasi), cek non-manifold = 0, ukuran bounding box, lalu ekspor GLB Draco (`bpy.ops.export_scene.gltf`, format GLB, kompresi Draco aktif, hanya objek prop; cocokkan nama parameter dengan versi Blender terpasang). Catat tri, byte, dan ukuran.
Expected: ≤ 3000 tri, ≤ 600 000 byte, ukuran dalam 10% dari footprint × tinggi.

- [ ] **Step 4: Tambah test manifest di `tests/unit/venue.test.ts`**

```ts
it('ships the six hero GLBs within budget and wires them into the spec', () => {
  const hero = ['food-truck', 'foh-tower', 'tour-bus', 'stage2-tent', 'art-amp-knob', 'art-pick-tower'];
  const entries = hero.map((k) => manifestRaw.assets.find((a) => a.id === `prop.${k}`)!);
  let total = 0;
  for (const e of entries) {
    expect(e).toBeDefined();
    expect(e.triangles).toBeLessThanOrEqual(3000);
    expect(e.bytes).toBeLessThanOrEqual(600_000);
    total += e.bytes;
  }
  expect(total).toBeLessThanOrEqual(3_600_000);
  for (const p of FESTIVAL_VENUE_SPEC.props.filter((q) => hero.includes(q.kind))) expect(p.glbUrl).toBe(`./assets/models/${p.kind}.glb`);
});
```

- [ ] **Step 5: Jalankan, pastikan gagal (sebelum manifest + glbUrl diisi), lalu isi dan jalankan lagi**

Run: `npx vitest run tests/unit/venue.test.ts`
Expected: FAIL dulu (entri belum ada), lalu PASS setelah manifest dan `glbUrl` diisi.

- [ ] **Step 6: Build + cek visual + commit**

Run: `npm run build` → manifest OK. Tutup Blender bila perlu RAM, lalu screenshot `crowd`, `reverse`, `back`, `crane`, `skyline` (High). CHANGELOG → Added.

```bash
git add scripts/blender public/assets/models public/assets/manifest.json src/venue/venueSpec.ts tests/unit/venue.test.ts TODO.md CHANGELOG.md
git commit -m "feat(venue): hero festival props modelled in Blender"
```

---

### Task 10: Verifikasi akhir + rilis 0.5.0

**Files:**
- Modify: `package.json`, `package-lock.json` (0.5.0), `CHANGELOG.md` (`[0.5.0] - <tanggal>`), `docs/superpowers/specs/2026-12-14-festival-grounds-design.md` (status), `TODO.md`

- [ ] **Step 1: Suite penuh**

Run: `npx tsc --noEmit && npm test && npm run build && npx playwright test --workers 1`
Expected: semua PASS.

- [ ] **Step 2: Perf vs baseline**

Ulangi pengukuran Task 1 Step 5 (4 tier × `wide`, `crowd`, `reverse`, plus waktu boot).
Expected: tiap tier memenuhi tabel budget di Global Constraints (draw call tambahan dan total tri); FPS ≥ target tier di mesin dev; waktu boot naik ≤ ~1 detik dari baseline. Bila gagal: kurangi `crowd.far` atau naikkan `minTier` prop non-wajib, ulangi ukur, catat ruling.

- [ ] **Step 3: Screenshot akhir**

12 shot × High dan Low (sama dengan baseline). Bandingkan dengan baseline: tidak ada tepi lantai, objek melayang, area kosong datar, atau objek terang di belakang highway. Path di `TODO.md`.

- [ ] **Step 4: Rilis**

Versi 0.5.0 di `package.json`/`package-lock.json`; `[Unreleased]` → `[0.5.0] - <tanggal>`; status spec → diimplementasikan, menunggu review user; `TODO.md` overwrite (semua task, metrik akhir, minor ditunda).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json CHANGELOG.md docs/superpowers/specs/2026-12-14-festival-grounds-design.md TODO.md
git commit -m "chore(release): 0.5.0 festival grounds"
```
