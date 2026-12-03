# Character Hybrid PBR & Segmented Outfit — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun body karakter procedural (loft) bergaya Hybrid. Kulit, wajah, dan rambut tetap toon, sedangkan pakaian PBR. Outfit dipecah menjadi TOP/BOTTOM/FEET dengan 10/8/7 item. Character Creator memakai Layout A. Bug ukuran gitar diperbaiki.

**Architecture:**
- `BodyFrame` numerik per `BodyType` menggantikan `torso.scale`.
- Body dan pakaian adalah loft ring elips yang ditempel ke pivot `CharacterRig` yang sudah ada, sehingga `animation.ts` tidak berubah.
- Pakaian adalah "shell" offset dari ring body, ditambah part detail. Materialnya dari `fabricKit` dan dipilih per tier kualitas.
- `CharacterSpec` naik ke v2 dengan migrasi di validator. Profil naik ke v3 untuk menyimpan look NPC yang di-lock.

**Tech Stack:** TypeScript 5.8, Three.js r174, Vite 6, Vitest 3, Playwright 1.51. Pendukung: MaPic MCP (referensi, 0 cr), skill `img2threejs`, Blender MCP (inspeksi dan bake tekstur).

**Spec:** [docs/superpowers/specs/2026-12-03-character-pbr-outfit-design.md](../specs/2026-12-03-character-pbr-outfit-design.md)

## Global Constraints

- 0 kredit tambahan. Tidak boleh memakai `generate_3d` (Blender atau Genex) atau generator gambar berbayar. Referensi hanya dari MaPic.
- Alur aset: MaPic membuat referensi di `refs/`, skill `img2threejs` dipakai untuk membangun builder TS procedural, lalu `npm run export:glb` menghasilkan file di `exports/glb/`.
- `src/ui/*` hanya boleh mengimpor `../core/*`. Thumbnail masuk ke UI sebagai data URL lewat snapshot.
- Interface `CharacterRig` dipertahankan: `root, pelvis, torso, head, arms[2].{sh,el}, legs[2].{hip,knee}, instrument, baseY, speed, phase`. Field baru hanya boleh ditambahkan.
- Bundle itch maksimal 25 MB unzipped (saat ini `18.37 MB`).
- Hero: maksimal 25k tris per karakter (tanpa instrumen) dan maksimal 30 mesh per karakter. Crowd LOD `low`: maksimal 3k tris per rig.
- Regresi median frame time di tier Low dan Medium maksimal 5% dibanding baseline Task 2.
- Clipping tidak boleh terjadi di pose diam, idle/groove, maupun pose duduk drummer. Saat aksi ekstrem, clipping singkat ditoleransi.
- Rilis: Slice 1 masuk ke `main`. Slice 2–6 dikerjakan di branch `feat/character-pbr-outfit` dan di-merge sekali di Task 24. Push ke `main` = deploy production, jadi selalu tunggu konfirmasi user.
- `TODO.md` di-overwrite penuh di setiap gate slice, sesuai aturan di header file itu.
- Setiap commit diakhiri baris `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Import atau save dengan spec v2 yang tidak lengkap** (misalnya tanpa `shoes`): segmen yang hilang diisi item default, tidak menolak seluruh spec. Akibatnya profil tidak ter-reset. Test ada di Task 4.
2. **Hover preview lalu Creator ditutup** (Done/Escape) saat kartu masih di-hover: preview dibuang, dan spec tersimpan tetap pilihan terakhir yang di-klik. Test ada di Task 20 (e2e).
3. **Drummer duduk memakai `plaidSkirt` atau TOP panjang:** pose duduk termasuk pose diam, jadi wajib tanpa clipping. Test ada di Task 8 (harness) dan di Task 15.
4. **Tier kualitas diganti saat Creator terbuka:** band di-rebuild dengan material tier baru, tanpa kehilangan yaw preview atau preview hover. Test ada di Task 8.
5. **WebGL offscreen tidak tersedia** (test di node, atau GPU diblokir): `renderSegmentThumb` mengembalikan `''`, dan kartu tetap menampilkan label teks. Test ada di Task 18.

---

## SLICE 1 — Fix Ukuran Gitar (branch `main`)

### Task 1: Anchor strap instrumen tanpa skala

**Files:**
- Modify: `src/characters/builder.ts:278-287`
- Test: `tests/unit/characters.test.ts`

**Interfaces:**
- Produces: `CharacterRig.strap: THREE.Group | null`. Ini anchor instrumen. `rig.instrument` tetap group gitar itu sendiri, karena `animation.ts` memutar `instrument.rotation.z`.

- [ ] **Step 1: Tulis test yang gagal**

```ts
it('keeps guitar and bass world size identical across all 5 body types', () => {
  for (const role of ['guitarist', 'bassist'] as const) {
    const sizes = BODY_TYPES.map((body) => {
      const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), role, body }, { attachInstrument: true });
      rig.root.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(rig.instrument!).getSize(new THREE.Vector3());
    });
    for (const s of sizes) {
      expect(s.x).toBeCloseTo(sizes[1].x, 2); // index 1 = 'regular'
      expect(s.y).toBeCloseTo(sizes[1].y, 2);
      expect(s.z).toBeCloseTo(sizes[1].z, 2);
    }
  }
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal.** Perintah: `npx vitest run tests/unit/characters.test.ts -t "world size"`. Hasil yang diharapkan: FAIL, karena ukuran berbeda per body.
- [ ] **Step 3: Implementasi di `buildCharacterRig`.**
  - Buat `strap = new THREE.Group()` sebagai child `torso`.
  - Beri `strap.scale` = kebalikan `torso.scale`, pola yang sama dengan kompensasi kepala di `builder.ts:203`.
  - Panggil `buildGuitarMesh(gSpec, 0.85, isBass)` dengan konstanta `0.85`. Parameter ini tidak lagi bergantung pada `prop.height`.
  - Tambahkan instrumen ke `strap`.
  - Untuk rig tanpa instrumen, `strap` bernilai `null`.
- [ ] **Step 4: Jalankan `npm test`.** Hasil yang diharapkan: semua test PASS (40 lama + 1 baru).
- [ ] **Step 5: Commit** dengan pesan `fix(characters): constant instrument size across body types via unscaled strap anchor`.

### Task 2: Gate Slice 1 dan baseline performa

**Files:** `TODO.md` (overwrite), `docs/superpowers/plans/` (tidak berubah)

- [ ] **Step 1:** Jalankan `npm run build`, `npm test`, dan `npm run test:e2e`. Ketiganya harus lulus.
- [ ] **Step 2:** Ambil screenshot Creator untuk 5 body type. Simpan sebagai `.playwright-mcp/s1-body-<type>.png`. Gitar harus terlihat berukuran sama.
- [ ] **Step 3: Ukur baseline FPS.**
  - Buka `http://localhost:5173/?debug=perf`, pilih tier Low, lalu mainkan lagu selama 10 detik.
  - Baca teks `#perf-overlay` setiap 500 ms, dan catat median frame time, `calls`, dan `triangles`.
  - Ulangi untuk tier Medium.
  - Catat semua angka di Worksheet `TODO.md`. Angka ini menjadi baseline untuk gate di Task 24.
- [ ] **Step 4:** Overwrite `TODO.md` (lihat struktur di Task 24), lalu commit.
- [ ] **Step 5:** Tanya user sebelum `git push origin main`, karena push berarti deploy production. Setelah itu buat branch dengan `git switch -c feat/character-pbr-outfit`.

---

## SLICE 2 — Body Procedural, Spec v2 & Garment Default (branch `feat/character-pbr-outfit`)

### Task 3: Referensi body Hybrid dari MaPic

**Files:**
- Create: `docs/art/prompts/characters-v2.md`, `refs/characters/body/body-turnaround-hybrid.png`
- Modify: `docs/credit-ledger.md`

**Blocker:** MaPic MCP harus terhubung. Jika belum, berhenti dan minta user menghubungkannya. Jangan mengganti dengan generator berbayar.

- [ ] **Step 1:** Tulis prompt di `characters-v2.md`. Isinya: 5 body type (`skinny`, `regular`, `heavy`, `tall`, `short`) dalam satu lineup, tampak depan dan samping, pose A, dengan gaya Hybrid (kulit dan rambut cel-shaded, pakaian PBR). Sertakan `refs/style/anime-stage-anchor.png` dan `refs/characters/anime-guitarist-kiki.png` sebagai referensi gaya.
- [ ] **Step 2:** Generate gambar lewat MaPic `generate_image` (1024²), lalu simpan ke path di atas.
- [ ] **Step 3:** Tambah baris di `docs/credit-ledger.md`: `refs/characters/body/body-turnaround-hybrid.png | mapic | 0 cr`. Folder `refs/` di-gitignore, jadi commit hanya prompt dan ledger.

### Task 4: `CharacterSpec` v2, katalog ID & migrasi v1

**Files:**
- Modify: `src/characters/characterSpec.ts`
- Modify (supaya kompilasi lolos): `src/characters/lineup.ts`, `src/crowd/crowd.ts`, `src/main.ts:160-240,363-375`, `src/render/portraitRenderer.ts:14-27`, `src/ui/bandScreen.ts` (tipe saja), `scripts/glbExportClient.ts`
- Test: `tests/unit/characters.test.ts`

**Interfaces (Produces):**

```ts
export type LegacyOutfitId = 'metalhead' | 'punk' | 'raver' | 'hawaiian' | 'hoodie' | 'dino'; // dulu OutfitId
export type TopId = 'bandTee' | 'leatherJacket' | 'studdedVest' | 'hoodie' | 'hawaiian' | 'raverMesh' | 'varsity' | 'tankTop' | 'gakuran' | 'dinoHoodie';
export type BottomId = 'skinnyJeans' | 'rippedJeans' | 'cargoPants' | 'leatherPants' | 'plaidSkirt' | 'shorts' | 'trackPants' | 'baggyJeans';
export type ShoeId = 'highTops' | 'lowCanvas' | 'combatBoots' | 'platformCreepers' | 'skateShoes' | 'kneeBoots' | 'chelseaBoots';
export type GarmentSegment = 'top' | 'bottom' | 'shoes';
export type GarmentId = TopId | BottomId | ShoeId;
export interface GarmentPick<T extends GarmentId> { id: T; color: number; accent: number } // index ART_PALETTE_TINTS
export interface CharacterSpec { schemaVersion: 2; /* field v1 kecuali outfit */ top: GarmentPick<TopId>; bottom: GarmentPick<BottomId>; shoes: GarmentPick<ShoeId> }
export const TOP_IDS: readonly TopId[]; export const BOTTOM_IDS: readonly BottomId[]; export const SHOE_IDS: readonly ShoeId[];
export const GARMENT_LABELS: Record<GarmentId, string>;           // contoh: bandTee → 'Band Tee'
export const GARMENT_DEFAULT_COLORS: Record<GarmentId, { color: number; accent: number }>;
export const V1_OUTFIT_MAP: Record<LegacyOutfitId, { top: TopId; bottom: BottomId; shoes: ShoeId }>; // tabel spec §5.1
export function validateCharacterSpec(raw: unknown): CharacterSpec | null; // menerima v1 dan v2, selalu mengembalikan v2
```

`DEFAULT_KIKI_SPEC` menjadi: `top: { id: 'bandTee', color: 2, accent: 0 }`, `bottom: rippedJeans`, `shoes: combatBoots`. Warna bottom dan shoes diambil dari `GARMENT_DEFAULT_COLORS`.

- [ ] **Step 1: Tulis test yang gagal.** Ganti test `validates schemaVersion` lama dengan test-test berikut:

```ts
it('migrates every v1 outfit through V1_OUTFIT_MAP', () => {
  for (const [old, m] of Object.entries(V1_OUTFIT_MAP)) {
    const v1 = { schemaVersion: 1, seed: 1, role: 'guitarist', body: 'short', skinTone: 0,
      hair: { style: 'spiky', color: 0 }, face: 'fierce', outfit: { id: old, tint: 6 }, accessory: null };
    const s = validateCharacterSpec(v1)!;
    expect(s.schemaVersion).toBe(2);
    expect([s.top.id, s.bottom.id, s.shoes.id]).toEqual([m.top, m.bottom, m.shoes]);
    expect(s.top.color).toBe(6);
  }
});
it('fills a missing v2 segment with the item default instead of rejecting the spec', () => {
  const { shoes: _drop, ...partial } = DEFAULT_KIKI_SPEC;
  const s = validateCharacterSpec(partial)!;
  expect(s.shoes.id).toBe('combatBoots');
  expect(s.top).toEqual(DEFAULT_KIKI_SPEC.top);
});
it('rejects unknown garment ids and out-of-range garment colors', () => {
  expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, top: { id: 'cape', color: 0, accent: 0 } })).toBeNull();
  expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, bottom: { id: 'shorts', color: 8, accent: 0 } })).toBeNull();
  expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, schemaVersion: 3 })).toBeNull();
});
it('cloneCharacterSpec deep-copies all three garment picks', () => {
  const c = cloneCharacterSpec(DEFAULT_KIKI_SPEC);
  c.top.color = 7; c.bottom.color = 7; c.shoes.color = 7;
  expect(DEFAULT_KIKI_SPEC.top.color).not.toBe(7);
  expect(DEFAULT_KIKI_SPEC.bottom.color).not.toBe(7);
});
```

- [ ] **Step 2:** Jalankan `npx vitest run tests/unit/characters.test.ts`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan tipe, konstanta, migrasi, dan `cloneCharacterSpec`. Lalu perbaiki semua konsumen sampai `npx tsc --noEmit` bersih:
  - `portraitRenderer.specCacheKey` memasukkan `top`, `bottom`, dan `shoes` (id, color, accent).
  - `MemberCardData.outfit` diisi `GARMENT_LABELS[top.id]`.
  - **Adaptasi Creator lama (sementara, dihapus di Task 20):**
    - Handler `action:updateGuitarist` field `'outfit'` menerapkan `V1_OUTFIT_MAP` ke ketiga segmen.
    - Field `'outfitTint'` mengubah `top.color`.
    - `CreatorViewData.outfit` diisi dengan nama legacy hasil reverse map dari `top.id`.
  - Builder sementara memakai warna `top` untuk outfit lama. Ia akan diganti di Task 7.
- [ ] **Step 4:** Jalankan `npm test` dan `npm run test:e2e`. Hasil yang diharapkan: PASS. Smoke test masih bisa meng-klik `#cOutfit [data-val="punk"]`.
- [ ] **Step 5: Commit** dengan pesan `feat(characters): CharacterSpec v2 with TOP/BOTTOM/FEET picks and v1 migration`.

### Task 5: Lineup v2, generator legacy & profil v3 (pin NPC yang di-lock)

**Files:**
- Modify: `src/characters/lineup.ts`, `src/profile/profileStore.ts`, `src/main.ts` (`rebuildBand`, `rerollNpc`, `toggleLockNpc`, `rerollAllNpcs`)
- Test: `tests/unit/characters.test.ts`, `tests/unit/profile.test.ts`

**Interfaces (Produces):**

```ts
export type BandPins = Partial<Record<NpcRole, CharacterSpec>>;
export function generateBandLineup(guitarist: CharacterSpec, seeds: BandSeeds, pins?: BandPins): BandLineup;
export function pickGarments(rng: () => number, role: CharacterRole, usedTops: Set<TopId>): Pick<CharacterSpec, 'top' | 'bottom' | 'shoes'>;
export interface LegacyGuitaristKey { body: BodyType; outfitId: LegacyOutfitId; hairStyle: HairStyle }
export function generateLegacyLineupV1(g: LegacyGuitaristKey, seeds: BandSeeds): Record<NpcRole, CharacterSpec>; // draw order v1 dipertahankan persis, hasil dipetakan ke v2
// profileStore: PROFILE_SCHEMA_VERSION = 3; Profile.pinned: BandPins
```

**Aturan:**
- **Bias role [Claude]:** dipakai dalam pemilihan acak berbobot.
  - drummer: `tankTop` ×3, `bandTee` ×2
  - vocalist: `leatherJacket` ×3, `gakuran` ×2
  - bassist: `hoodie` ×2, `varsity` ×2
  - item lain: bobot 1
- TOP harus unik di antara 4 personel. Aturan 4 body type unik tetap berlaku.
- Pin dipakai hanya jika body-nya belum terpakai pada gilirannya. Jika bentrok, pin diabaikan dan slot jatuh ke generator seed.
- Pin dihapus dari profil saat slot di-reroll, saat lock dilepas, atau saat `rerollAllNpcs` mengenai slot itu.
- `migrateProfile` untuk `ver <= 2`: untuk setiap role yang `locks[role] === true`, ambil `pinned[role]` dari `generateLegacyLineupV1(key dari raw guitarist v1, band)`.

- [ ] **Step 1: Tulis test yang gagal:**

```ts
it('migrates a v2 profile and pins only locked NPC slots to their legacy v1 look', () => {
  const raw = { ...v2ProfileFixture, locks: { vocalist: true, bassist: false, drummer: false } };
  const res = migrateProfile(raw);
  expect(res.ok && res.profile.schemaVersion).toBe(3);
  const legacy = generateLegacyLineupV1({ body: 'short', outfitId: 'metalhead', hairStyle: 'spiky' }, raw.band);
  expect(res.ok && res.profile.pinned.vocalist).toEqual(legacy.vocalist);
  expect(res.ok && res.profile.pinned.bassist).toBeUndefined();
});
it('drops a pin whose body collides with the guitarist and keeps 4 distinct bodies', () => {
  const pin = { ...generateLegacyLineupV1(key, seeds).vocalist };
  const g = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: pin.body };
  const l = generateBandLineup(g, seeds, { vocalist: pin });
  expect(l.vocalist).not.toEqual(pin);
  expect(new Set([l.guitarist.body, l.vocalist.body, l.bassist.body, l.drummer.body]).size).toBe(4);
});
it('gives all 4 members distinct TOP ids over 200 seeds', () => { /* pola loop test body yang sudah ada; assert Set(top.id).size === 4 */ });
```

  `v2ProfileFixture` adalah profil v2 minimal dengan guitarist v1 `metalhead/short/spiky`. Letakkan di `tests/unit/profile.test.ts`.

- [ ] **Step 2:** Jalankan `npx vitest run tests/unit/characters.test.ts tests/unit/profile.test.ts`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi:
  - Pindahkan `generateNpcSpec` lama apa adanya menjadi `generateNpcSpecV1`. Jangan ubah urutan `rng()`.
  - Generator v2 memanggil `pickGarments`.
  - `main.ts` meneruskan `profile.pinned` ke `generateBandLineup`, dan menghapus pin sesuai aturan di atas.
- [ ] **Step 4:** Jalankan `npm test`. Hasil yang diharapkan: PASS. Test determinisme lama tetap hijau.
- [ ] **Step 5: Commit** dengan pesan `feat(band): v2 lineup with role-biased garments and pinned legacy looks for locked NPCs`.

### Task 6: `BodyFrame` & utilitas loft

**Files:**
- Create: `src/characters/body/bodyFrame.ts`, `src/characters/body/loft.ts`
- Test: `tests/unit/body.test.ts`

**Interfaces (Produces):**

```ts
export interface BodyFrame {
  thighLen: number; shinLen: number; hipY: number; torsoLen: number; neckY: number;
  shoulderHalfW: number; chest: [number, number]; waist: [number, number]; hips: [number, number]; // [rx, rz]
  belly: number; upperArmLen: number; foreArmLen: number; armR: number; legR: number;
  headScale: number; strap: [number, number, number]; // anchor instrumen, ruang lokal torso
}
export const BODY_FRAMES: Record<BodyType, BodyFrame>;
export interface LoftRing { y: number; rx: number; rz: number; cx?: number; cz?: number }
export function loftGeometry(rings: readonly LoftRing[], radial: number, caps?: { start?: boolean; end?: boolean }): THREE.BufferGeometry;
export function offsetRings(rings: readonly LoftRing[], offset: number, fit?: number): LoftRing[];
export function ringAt(rings: readonly LoftRing[], y: number): LoftRing | null; // interpolasi linear; null jika di luar rentang
```

Nilai awal `BODY_FRAMES` dikalibrasi dari `BODY_PROPORTIONS` yang lama. Contoh: `hipY = 0.18 + 0.88 × height`, `shoulderHalfW = 0.48 × width`. Panjang lengan (`upperArmLen = 0.42`, `foreArmLen = 0.42`) sama untuk semua body.

- [ ] **Step 1: Tulis test yang gagal:**
  - `upperArmLen` dan `foreArmLen` identik di 5 body
  - `hipY`: `tall` > `regular` > `short`
  - `waist[0]`: `heavy` > `regular` > `skinny`
  - `belly` lebih besar dari 0 hanya untuk `heavy`
  - `loftGeometry(3 ring, 16)`: `position.count === 3 × 17`, semua UV berada di [0,1], tidak ada NaN, dan caps menambah 2 titik pusat
  - `offsetRings(r, 0.02)`: setiap `rx` dan `rz` bertambah tepat 0.02
  - `ringAt` di luar rentang mengembalikan `null`
- [ ] **Step 2:** Jalankan `npx vitest run tests/unit/body.test.ts`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi. Ring dibangun di bidang XZ pada ketinggian `y`, dan seam UV diduplikasi (`radial + 1` kolom).
- [ ] **Step 4:** Jalankan lagi. Hasil yang diharapkan: PASS.
- [ ] **Step 5: Commit** dengan pesan `feat(body): BodyFrame per body type and elliptical ring loft utilities`.

### Task 7: Body procedural & rebuild rig

Gunakan skill `img2threejs` dengan `refs/characters/body/body-turnaround-hybrid.png` sebagai referensi bentuk.

**Files:**
- Create: `src/characters/body/bodyMesh.ts`
- Modify: `src/characters/builder.ts`, `src/instruments/guitarBuilder.ts`, `src/instruments/bassBuilder.ts`
- Test: `tests/unit/body.test.ts`, `tests/unit/characters.test.ts`

**Interfaces:**
- Consumes: `BODY_FRAMES`, `loftGeometry` (Task 6). `CharacterRig.strap` (Task 1).
- Produces:

```ts
export interface BodyCoverage { torso: [number, number]; upperArm: [number, number]; foreArm: [number, number]; thigh: [number, number]; shin: [number, number]; foot: boolean } // rentang v 0..1 yang tertutup pakaian
export const NO_COVERAGE: BodyCoverage;
// src/characters/garments/types.ts (dibuat di task ini, diperluas di Task 8):
export type CharacterLod = 'hero' | 'low';
export type GarmentMaterialTier = 'toon' | 'pbr' | 'pbrMapped';
export function buildBodyGeometries(frame: BodyFrame, cover: BodyCoverage, lod: CharacterLod): Partial<Record<'torso' | 'upperArm' | 'foreArm' | 'hand' | 'thigh' | 'shin' | 'foot', THREE.BufferGeometry>>;
export function getNeckSegment(isBass: boolean): [THREE.Vector3, THREE.Vector3]; // garis tengah leher di ruang lokal grup instrumen
export function getStrumPoint(isBass: boolean): THREE.Vector3;
export interface CharacterRigOptions { seated?: boolean; attachInstrument?: boolean; guitar?: GuitarSpec; lod?: CharacterLod; garmentTier?: GarmentMaterialTier }
```

Default `garmentTier` adalah `'pbr'`. Pemakaiannya baru terjadi di Task 8.

**Aturan:**
- `torso.scale` selalu `(1,1,1)`, dan tidak ada kompensasi skala kepala.
- Posisi pivot (`sh`, `hip`, `knee`, `el`, `head`, `strap`) diambil dari `BodyFrame`.
- Tangan berbentuk mitten dengan ibu jari terpisah.
- Siku dan lutut diberi cap bola.
- Kulit memakai `makeToonMaterial`. LOD `hero` memakai 16 segmen radial, LOD `low` 8 segmen.

- [ ] **Step 1: Tulis test yang gagal:**

```ts
it('builds every body type with identity torso scale', () => {
  for (const body of BODY_TYPES) expect(buildCharacterRig({ ...k, body }).torso.scale.toArray()).toEqual([1, 1, 1]);
});
it('lands fret hand on the neck and strum hand near the body for guitarist and bassist on all body types', () => {
  // pose groove: updateGuitaristOrBassist(rig, 0, 1/60, createStore(), state)
  // jarak (pusat tangan arms[0], segmen leher world) <= 0.15 ; jarak (pusat tangan arms[1], strum point world) <= 0.20
});
it('stays within hero budget: <= 25k tris and <= 30 meshes excluding the instrument', () => { /* semua 5 body, spec Kiki */ });
it('omits skin rings inside covered ranges', () => { /* cover.torso [0,1] → buildBodyGeometries(...).torso undefined */ });
```

- [ ] **Step 2:** Jalankan `npx vitest run tests/unit`. Hasil yang diharapkan: test baru FAIL.
- [ ] **Step 3:** Implementasi:
  - `buildCharacterRig` menyusun body dari `buildBodyGeometries`.
  - Anchor `strap` per body ditempatkan di `frame.strap`.
  - Koordinat leher dan strum di-export dari builder instrumen.
  - Kalau threshold tangan tidak bisa dicapai lewat `frame.strap`, tambahkan `ARM_POSE_OFFSET: Record<BodyType, { fret: [number, number]; strum: [number, number] }>` di `animation.ts`. Offset ini ditambahkan ke sudut `sh.rotation.x` dan `el.rotation.x` di baris 143-147, dan koreografi tetap sama.
- [ ] **Step 4:** Jalankan `npm test`. Hasil yang diharapkan: semua PASS, termasuk test hairstyle dan test ukuran gitar.
- [ ] **Step 5: Commit** dengan pesan `feat(body): procedural loft body on existing pivots, strap per body, hands land on instrument`.

### Task 8: Sistem garment shell, `fabricKit`, 3 item default & harness clipping

**Files:**
- Create: `src/characters/garments/shell.ts`, `fabricKit.ts`, `catalog.ts`, `build.ts`
- Modify: `src/characters/garments/types.ts` (dari Task 7)
- Create: `tests/unit/helpers/clearance.ts`, `tests/unit/garments.test.ts`
- Modify: `src/characters/builder.ts` (memanggil `buildGarments`, hapus `buildOutfitMeshes`), `src/characters/wardrobe.ts` (hapus `buildOutfitMeshes`), `src/quality/qualityProfile.ts`, `src/characters/band.ts`, `src/render/renderer.ts` (saat quality berubah, band di-rebuild)

**Interfaces (Produces):**

```ts
export type FabricKind = 'cotton' | 'denim' | 'leather' | 'nylon' | 'knit' | 'mesh' | 'rubber' | 'canvas' | 'metal';
export type RigPivot = 'torso' | 'shL' | 'shR' | 'elL' | 'elR' | 'hipL' | 'hipR' | 'kneeL' | 'kneeR';
export interface GarmentPiece { pivot: RigPivot; geo: THREE.BufferGeometry; fabric: FabricKind; paint: 'color' | 'accent' | 'fixed'; fixedHex?: number; outline: boolean; rings?: LoftRing[] }
export interface GarmentDef { id: GarmentId; segment: GarmentSegment; placeholder?: boolean; coverage: Partial<BodyCoverage>; build(frame: BodyFrame, lod: CharacterLod, seated: boolean): GarmentPiece[] }
export const GARMENT_DEFS: Record<GarmentId, GarmentDef>; // id tanpa builder khusus → salinan default segmen dengan placeholder: true
export function shellFromFrame(bodyRings: readonly LoftRing[], vRange: [number, number], offset: number, fit: number, radial: number): { geo: THREE.BufferGeometry; rings: LoftRing[] };
export const FABRIC_PRESETS: Record<FabricKind, { roughness: number; metalness: number; sheen: number; clearcoat: number; tintStrength: number; baseHex: number }>;
export function createFabricMaterial(kind: FabricKind, paletteHex: number, tier: GarmentMaterialTier): THREE.Material; // di-cache per key
export function buildGarments(spec: CharacterSpec, frame: BodyFrame, lod: CharacterLod, seated: boolean): { pieces: GarmentPiece[]; coverage: BodyCoverage };
// QualityProfile.garmentMaterial: low 'toon', medium 'pbr', high 'pbrMapped', ultra 'pbrMapped'
// BandRig.setGarmentTier(tier: GarmentMaterialTier): void  — rebuild lineup, previewYaw dipertahankan
```

**Nilai preset yang dikunci [spec §5.3]:**
- `tintStrength`: denim `0.35`, rubber `0`, metal `0`, leather `0.85`, sisanya `1.0`.
- Warna akhir = `lerp(baseHex, paletteHex, tintStrength)`.
- Tier `toon` mengembalikan `makeToonMaterial(warna akhir)`.
- Tier `pbrMapped` sama dengan `pbr` sampai Task 11 menambahkan map.

**Item default** (spec Kiki): `bandTee` (cotton + print accent), `rippedJeans` (denim, sobekan di lutut sebagai part accent kulit), `combatBoots` (leather, sol rubber, tali metal).

- [ ] **Step 1: Tulis test yang gagal** di `garments.test.ts`. Pakai helper `countPokeThrough(outer: GarmentPiece & { rings }, inner: THREE.Mesh, outerPivot: THREE.Object3D): number`. Helper ini mentransformasi vertex `inner` ke ruang lokal `outerPivot`, lalu menghitung vertex yang berada di luar elips `ringAt(outer.rings, y)`.

```ts
it('has zero skin poke-through for default garments on all 5 bodies at rest, seated, and 9 groove frames (t = 0..2 step 0.25)', () => { ... expect(n).toBe(0) });
it('resolves every GarmentId to a def', () => { for (const id of [...TOP_IDS, ...BOTTOM_IDS, ...SHOE_IDS]) expect(GARMENT_DEFS[id]).toBeDefined(); });
it('maps tiers to materials: toon→MeshToonMaterial, pbr→MeshPhysicalMaterial', () => { ... });
it('keeps denim blue-dominant even with a magenta palette tint', () => { const m = createFabricMaterial('denim', 0xff2e93, 'pbr') as THREE.MeshPhysicalMaterial; expect(m.color.b).toBeGreaterThan(m.color.g); });
it('BandRig.setGarmentTier keeps the guitarist preview yaw', () => { ... });
```

- [ ] **Step 2:** Jalankan `npx vitest run tests/unit/garments.test.ts`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi:
  - `buildCharacterRig` menggabungkan coverage garment ke `buildBodyGeometries`.
  - Piece di-merge per pivot × material lewat `mergeParts`.
  - Outline dipasang pada piece dengan `outline: true`, hanya untuk LOD hero.
  - `garmentTier` dibaca dari options. `BandRig` memakai `QUALITY_PROFILES[tier].garmentMaterial`.
- [ ] **Step 4:** Jalankan `npm test`. Hasil yang diharapkan: PASS. Juga jalankan `npm run test:e2e`. Hasil yang diharapkan: PASS, karena Creator lama masih memakai adaptasi dari Task 4.
- [ ] **Step 5: Commit** dengan pesan `feat(garments): shell garments, fabricKit tiers, bandTee/rippedJeans/combatBoots, clipping harness`.

### Task 9: Gate Slice 2

- [ ] **Step 1:** Jalankan `npm run build`, `npm test`, dan `npm run test:e2e`. Ketiganya harus lulus.
- [ ] **Step 2:** Tambahkan entri `character-<body>` (5 body, spec Kiki + instrumen) ke `scripts/glbExportClient.ts`, lalu jalankan `npm run export:glb`. Hasil yang diharapkan: 9 file lama + 5 file baru.
- [ ] **Step 3: Inspeksi Blender** (bila MCP tersambung). Import 5 `.glb`, ambil render `look` dari 4 sisi, lalu cek non-manifold dan normal terbalik. Bila Blender belum tersambung, pakai screenshot Three.js turnaround dan catat bahwa langkah ini dilewati.
- [ ] **Step 4:** Ambil screenshot di 4 tier dan catat `calls`/`triangles`.
- [ ] **Step 5:** Overwrite `TODO.md`, lalu commit di branch.

---

## SLICE 3 — Katalog TOP (10)

### Task 10: Referensi TOP & detail material dari MaPic

**Files:** `refs/characters/outfits/top-sheet.png`, `refs/characters/materials/fabric-detail.png`, `docs/art/prompts/characters-v2.md`, `docs/credit-ledger.md`

- [ ] **Step 1:** Tulis prompt untuk sheet 10 TOP di body mannequin Hybrid (grid 5×2, tampak depan dan 3/4), plus sheet detail material (denim twill, grain kulit, rajut, ripstop, tread sol, kanvas). Sertakan referensi gaya yang sama dengan Task 3.
- [ ] **Step 2:** Generate lewat MaPic dan simpan.
- [ ] **Step 3:** Catat di ledger (0 cr), lalu commit prompt dan ledger.

### Task 11: Tekstur kain hasil bake Blender (tidak memblokir)

**Files:**
- Create: `scripts/blender/bake_fabric.py`, `public/assets/textures/fabric/{denim,leather,knit,ripstop,sole,canvas}_{n,r}.webp`
- Modify: `public/assets/manifest.json`, `src/characters/garments/fabricKit.ts`
- Test: `tests/unit/garments.test.ts`

- [ ] **Step 1:** Tulis test: `pbrMapped` untuk denim memiliki `normalMap` dan `roughnessMap` dengan `wrapS === THREE.RepeatWrapping`. Tier `pbr` tidak memiliki keduanya.
- [ ] **Step 2:** Jalankan test. Hasil yang diharapkan: FAIL.
- [ ] **Step 3: Bake tekstur.** Jalankan `bake_fabric.py` lewat Blender MCP `execute_blender_code`. Hasilnya 6 set tileable 512² `.webp`, dengan total di bawah 1 MB. Catat di manifest dengan `source: "blender-procedural-bake"` dan `credits: 0`, mengikuti skema `validate-manifest.mjs`.
  - **Bila Blender belum tersambung:** lewati tekstur. Test di Step 1 ditandai `it.skip`, dengan alasan di `TODO.md` sebagai risiko terbuka.
- [ ] **Step 4:** Implementasi loader lazy `THREE.TextureLoader` di `fabricKit` (`repeat` diatur per fabric). Jalankan `npm run validate:manifest` dan `npm test`. Hasil yang diharapkan: PASS.
- [ ] **Step 5: Commit** dengan pesan `feat(garments): tileable fabric normal/roughness maps for pbrMapped tier`.

### Task 12: 9 TOP sisanya

Gunakan skill `img2threejs` dengan `top-sheet.png`.

**Files:**
- Create: `src/characters/garments/tops.ts` (semua builder TOP)
- Modify: `catalog.ts` (hapus `placeholder`)
- Test: `tests/unit/garments.test.ts`

**Ciri wajib per item [Claude]:**

| Item | Ciri |
|---|---|
| `leatherJacket` | terbuka, lapel, ritsleting metal, kaos dalam warna accent |
| `studdedVest` | tanpa lengan, stud metal |
| `hoodie` | tudung turun, saku kanguru, tali |
| `hawaiian` | kerah terbuka, motif accent |
| `raverMesh` | crop mesh + harness dengan emissive accent |
| `varsity` | lengan accent, rib knit |
| `tankTop` | — |
| `gakuran` | panjang sampai pinggul, kerah tegak, kancing metal |
| `dinoHoodie` | sirip punggung + ekor, mempertahankan desain `dino` lama |

- [ ] **Step 1:** Tulis test `each TOP has a dedicated builder, zero poke-through on 5 bodies (rest, seated, groove), and a silhouette distinct from bandTee`. Silhouette dianggap berbeda bila bbox atau `position.count` berbeda lebih dari 5%. Test ini memakai harness dari Task 8.
- [ ] **Step 2:** Jalankan test. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi item satu per satu. Setiap item dicek lewat screenshot Creator, dibandingkan dengan `top-sheet.png`.
- [ ] **Step 4:** Jalankan `npm test`. Hasil yang diharapkan: PASS. Budget tris dari Task 7 tetap hijau untuk TOP terberat.
- [ ] **Step 5: Commit** dengan pesan `feat(garments): 10 TOP catalog`.

### Task 13: Gate Slice 3

Sama dengan Task 9. Tambahkan `outfit-sheet-top` (semua TOP pada mannequin `regular`) ke `export:glb`, lalu overwrite `TODO.md`.

---

## SLICE 4 — Katalog BOTTOM (8) & FEET (7)

### Task 14: Referensi BOTTOM & FEET dari MaPic

Pola sama dengan Task 10. Hasilnya `refs/characters/outfits/bottom-sheet.png` dan `feet-sheet.png`.

### Task 15: 7 BOTTOM sisanya

Gunakan skill `img2threejs` dengan `bottom-sheet.png`.

**Files:** Create `src/characters/garments/bottoms.ts`. Modify `catalog.ts`. Test `tests/unit/garments.test.ts`.

**Aturan khusus:**
- `plaidSkirt`: kerucut terpotong di pivot `torso` dari pinggul, ditambah legging (knit) pada `hipL/R` dan `kneeL/R`. Kulit paha tidak pernah terlihat di bawah rok.
- `shorts`: ujung di `thigh` v=0.55, kaki memakai tights accent.
- `baggyJeans` dan `cargoPants`: fit `loose`, dengan saku samping di cargo.

- [ ] **Step 1:** Tulis test serupa Task 12 untuk BOTTOM, ditambah `plaidSkirt has zero thigh poke-through when seated`.
- [ ] **Step 2:** Jalankan test. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi.
- [ ] **Step 4:** Jalankan test. Hasil yang diharapkan: PASS.
- [ ] **Step 5: Commit** dengan pesan `feat(garments): 8 BOTTOM catalog`.

### Task 16: 6 FEET sisanya

Gunakan skill `img2threejs` dengan `feet-sheet.png`.

**Files:** Create `src/characters/garments/shoes.ts`. Modify `catalog.ts`. Test `tests/unit/garments.test.ts`.

**Aturan khusus:**
- `kneeBoots`: shaft di pivot `knee`, dengan mulut boot sampai v=0.9 betis. Karena shaft dan betis ada di pivot yang sama, tidak ada clipping saat lutut menekuk.
- `platformCreepers`: sol 2 tingkat. `rig.baseY` tidak berubah, jadi sol tebal diserap oleh posisi `hipY` dari `BodyFrame` agar kaki tetap menapak.
- Semua sepatu: sol memakai fabric `rubber` dengan `paint: 'fixed'`.

- [ ] **Step 1:** Tulis test serupa Task 12 untuk FEET, ditambah `lowest shoe vertex sits at deck level (|minY| <= 0.01) for every shoe and body`.
- [ ] **Step 2:** Jalankan test. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi.
- [ ] **Step 4:** Jalankan test. Hasil yang diharapkan: PASS.
- [ ] **Step 5: Commit** dengan pesan `feat(garments): 7 FEET catalog`.

### Task 17: Gate Slice 4

Sama dengan Task 9, ditambah:
- test `no GarmentDef is still a placeholder`
- `outfit-sheet-bottom` dan `outfit-sheet-feet` di `export:glb`
- overwrite `TODO.md`

---

## SLICE 5 — Character Creator Layout A

### Task 18: Thumbnail segmen

**Files:**
- Modify: `src/render/portraitRenderer.ts`, `src/main.ts` (panggil `pump()` per frame saat screen `creator` aktif)
- Test: `tests/unit/portrait.test.ts` (baru)

**Interfaces (Produces):**

```ts
renderSegmentThumb(base: CharacterSpec, segment: GarmentSegment, id: GarmentId): string; // URL dari cache, atau '' bila masih antre / tidak ada WebGL
pump(): boolean; // render maksimal 1 thumbnail antrean (128×128, kamera di-crop ke segmen); true jika ada yang dirender
```

Key cache: `segment:id:color:accent:body:skinTone`. Bila `pump()` true, `main.ts` memicu `band:updated` dengan throttle maksimal 1 kali per 100 ms.

- [ ] **Step 1:** Tulis test: di Node (tanpa `document`), `renderSegmentThumb` mengembalikan `''`, dan `pump()` mengembalikan `false` tanpa throw.
- [ ] **Step 2:** Jalankan test. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi.
- [ ] **Step 4:** Jalankan test. Hasil yang diharapkan: PASS.
- [ ] **Step 5: Commit** dengan pesan `feat(creator): cached per-segment 3D thumbnails`.

### Task 19: Kamera per segmen

**Files:**
- Modify: `src/render/renderer.ts:150-180`, file `src/core` yang meng-export `ScreenId`
- Modify: `src/main.ts` (panggilan `setCreatorFocus(true)` di Gear menjadi `'full'`)

**Interfaces (Produces):**
- `export type CreatorTab = 'build' | 'head' | 'top' | 'bottom' | 'feet';` di `src/core`
- `setCreatorFocus(focus: CreatorTab | 'full' | false): void`
- Tabel `CREATOR_FRAMING: Record<CreatorTab | 'full', { pos: [number, number, number]; look: [number, number, number]; fov: number }>`
- `'full'` = nilai sekarang: pos `(-7.6, -0.45, -19.2)`, look `(-7.5, -0.65, -25.0)`, fov `40`. Nilai lain di-tune lewat screenshot.

**Perilaku:**
- Posisi kamera, target, dan fov di-lerp dengan smoothstep 0.35 detik.
- Bila `reduceShake` aktif, kamera langsung snap tanpa lerp.

- [ ] **Step 1:** Implementasi.
- [ ] **Step 2:** Verifikasi. Ambil screenshot Playwright tiap tab: `HEAD` menampilkan kepala penuh, `FEET` menampilkan sepatu penuh, dan panel kanan tidak menutupi karakter.
- [ ] **Step 3: Commit** dengan pesan `feat(creator): per-segment camera framing`.

### Task 20: UI Creator Layout A

Gunakan skill `impeccable` atau `frontend-design` dengan tokens `src/ui/tokens.css`. Mockup acuan: `.superpowers/brainstorm/*/content/creator-layout.html` opsi A.

**Files:**
- Modify: `index.html:128-180`, `src/ui/bandScreen.ts`, `src/styles/main.css`, `src/core/eventBus.ts`, `src/main.ts`, `tests/e2e/smoke.spec.ts`

**Interfaces (Produces):**

```ts
// eventBus
'action:setCreatorTab': { tab: CreatorTab };
'action:previewGuitarist': { field: string; value: string | number | null } | null; // null = batalkan preview
// field action:updateGuitarist baru: topId|topColor|topAccent|bottomId|bottomColor|bottomAccent|shoesId|shoesColor|shoesAccent
// field 'outfit'/'outfitTint' dihapus beserta adaptasi dari Task 4
// CreatorViewData: + tab: CreatorTab; + garments: Record<GarmentSegment, { id: string; color: number; accent: number }>;
//   options: + tops/bottoms/shoes: { id: string; label: string; thumb: string }[]; - outfits
```

**DOM:**
- `#creatorTabs [data-tab]` berisi 5 tab.
- `#cGrid [data-val]` berisi kartu item, isinya `<img>` bila `thumb !== ''` dan label teks bila kosong.
- `#cColor` dan `#cAccent` berisi swatch warna.
- Tab `build` dan `head` memakai kembali row `cBody`, `cSkin`, `cHairStyle`, `cHairColor`, `cFace`, dan `cAcc`.

**Perilaku:**
- `mouseenter` atau `focus` pada kartu memicu `previewGuitarist`. `mouseleave`, `blur`, Done, atau Escape memicu `previewGuitarist(null)`.
- Klik atau Enter memicu `updateGuitarist`.
- `Q`/`E` berpindah tab. LB/RB gamepad juga berpindah tab, lewat jalur navigasi menu gamepad yang sudah ada di `src/input/` (cek bagaimana layar lain menerima input gamepad, lalu ikuti pola yang sama).
- Pilih tab memicu `setCreatorFocus(tab)`.

- [ ] **Step 1: Tulis e2e yang gagal.** Ganti langkah `#cOutfit` di `smoke.spec.ts` dengan:

```ts
await page.click('#creatorTabs [data-tab="top"]');
await page.click('#cGrid [data-val="leatherJacket"]');
await page.hover('#cGrid [data-val="hoodie"]');
await page.click('#btnCreatorDone');
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rockgoofy.profile.v2')!).guitarist.top.id);
expect(saved).toBe('leatherJacket'); // hover hoodie tidak tersimpan
```

- [ ] **Step 2:** Jalankan `npm run test:e2e`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi. Pastikan `src/ui/*` tetap tanpa import `three`, dan cek dengan `grep -r "from 'three'" src/ui`, yang hasilnya harus kosong.
- [ ] **Step 4:** Jalankan `npm run test:e2e` dan `npm test`. Hasil yang diharapkan: PASS.
- [ ] **Step 5: Commit** dengan pesan `feat(creator): Layout A tabs, 3D thumbnail grid, per-segment colors, hover try-on`.

### Task 21: Gate Slice 5

Jalankan build, test, dan e2e. Ambil screenshot Creator untuk tiap tab di tier High dan Low. Cek navigasi keyboard penuh tanpa mouse. Lalu overwrite `TODO.md` dan commit.

---

## SLICE 6 — NPC & Crowd, QA, Ekspor, Docs, Merge

### Task 22: LOD crowd & spec crowd v2

**Files:** Modify `src/crowd/crowd.ts:240-275`. Test `tests/unit/garments.test.ts`.

- [ ] **Step 1:** Tulis test `low LOD rig stays <= 3k tris and uses only MeshToonMaterial / outline-free meshes`.
- [ ] **Step 2:** Jalankan test. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasi. `buildTierACrowd` memakai `pickGarments(rng, 'crowd', new Set())` dan `buildCharacterRig(spec, { lod: 'low', garmentTier: 'toon' })`.
- [ ] **Step 4:** Jalankan test. Hasil yang diharapkan: PASS.
- [ ] **Step 5: Commit** dengan pesan `feat(crowd): low-LOD tier A rigs with v2 garments`.

### Task 23: Ekspor `.glb` final & inspeksi Blender

- [ ] **Step 1:** Jalankan `npm run export:glb`. Hasil yang diharapkan: 9 file lama + 5 `character-<body>` + 3 `outfit-sheet-*` = 17 file valid.
- [ ] **Step 2: Inspeksi Blender.**
  - Render turnaround 4 sisi untuk setiap `character-*`.
  - Cek overlap BVH body ke garment (`mathutils.bvhtree`) dengan hasil 0 di pose rest.
  - Cek non-manifold dan normal.
  - Simpan render di `.playwright-mcp/` dan catat hasilnya di `TODO.md`.

### Task 24: QA 4 tier, sinkronisasi docs & merge

**Files:** `DESIGN.md` §1/§7/§10, `docs/design/art-bible.md`, `docs/roadmap.md`, `TODO.md`

- [ ] **Step 1: Ukur performa** dengan metode yang sama seperti Task 2, ditambah tier High dan Ultra.
  - Gate: median frame time Low/Medium naik maksimal 5% dari baseline Task 2.
  - Bila gagal, turunkan LOD hero di Low (`lod: 'low'` untuk band), lalu ukur ulang.
- [ ] **Step 2:** Jalankan `npm run package:itch`. Ukuran unzipped harus maksimal 25 MB. Jalankan juga `npm test` dan `npm run test:e2e`, keduanya harus lulus.
- [ ] **Step 3: Update docs.**
  - `DESIGN.md` §1: domain karakter menjadi Hybrid, yaitu kulit/rambut/wajah Cel dan pakaian PBR.
  - `DESIGN.md` §7: hierarki rig baru, `BodyFrame`, garment shell, dan katalog 10/8/7.
  - `DESIGN.md` §10: tier `garmentMaterial`.
  - Update juga `art-bible.md` dan `roadmap.md`.
- [ ] **Step 4: Overwrite `TODO.md`.** Pertahankan header aturan, perbarui Visual Lock (karakter Hybrid), dan isi 6 slice dengan bukti nyata serta Worksheet (Status, File, Bukti, Metrik, Risiko).
- [ ] **Step 5:** Commit, lalu tanya user sebelum `git switch main && git merge --no-ff feat/character-pbr-outfit && git push origin main` (deploy production).
