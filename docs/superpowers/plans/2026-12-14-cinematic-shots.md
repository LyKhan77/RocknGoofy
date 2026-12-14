# Cinematic Shots — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kamera saat lagu dimainkan memakai 21 shot dengan 4 jenis gerak (line, crane, orbit, dolly-zoom). Urutannya bervariasi: kategori tidak berulang, arah gerak bisa terbalik, dan goyangan berbeda per kategori.

**Architecture:**
- Semua perubahan ada di `src/render/director.ts`.
- `ShotDef` menjadi union dua bentuk: `LineShot` (a/b, opsional `arc`) dan `OrbitShot` (`orbit`). Keduanya punya `k` (kategori), opsional `fovB`, dan opsional `minTier`.
- Fungsi murni `shotPose()` menghitung pose di progres `e`. Dipakai oleh `Director` dan oleh test.
- Scheduler bag di `Director.next()` menolak kategori yang sama dengan shot sebelumnya dan menyaring shot berdasarkan tier.
- Test keselamatan kamera di `tests/unit/venueLayout.test.ts` mengambil sampel pose di 5 titik sepanjang gerak.

**Tech Stack:** TypeScript, three r174, Vitest (node), Playwright MCP untuk screenshot dan perf.

**Spec:** `docs/superpowers/specs/2026-12-14-cinematic-shots-design.md`

## Global Constraints

- Tanpa dependency npm baru. Tidak ada post-effect, intro/outro, atau perubahan `MENU_SHOT`.
- Nilai `a`, `b`, `fov`, dan `d` dari 11 shot lama tidak diubah. Yang ditambahkan ke shot lama hanya field `k`.
- Nama shot cocok dengan `/^[a-z]+$/` (regex `?shot=` di `renderer.ts:120`).
- Kategori: `'wide' | 'band' | 'crowd' | 'air' | 'grounds'`. Pemetaan shot lama:

  | Kategori | Shot lama |
  |---|---|
  | wide | `wide` |
  | band | `gtr`, `bass`, `drums`, `singer`, `back` |
  | crowd | `pit`, `crowd`, `reverse` |
  | air | `crane` |
  | grounds | `skyline` |

- Pengali sway dan shake per kategori: crowd 1.6, band 1, wide/air/grounds 0.4. Bila `reduceShake` aktif, shake = 0 dan sway = 0.03 (seperti sekarang, tanpa pengali kategori).
- `spotlightRole` dan `lock` tidak terkena aturan kategori dan tidak pernah dibalik.
- Budget perf mengikuti spec Festival Grounds §6.10, diukur seperti `TODO.md` Fase 6 Slice 1.2: `npm run build`, `npx vite preview --port 5182`, Playwright 1280×720, `settings.quality` di localStorage `rockgoofy.profile.v2`, lalu `/?debug=perf&shot=<n>`. Untuk shot baru (tanpa baseline sendiri) batasnya:

  | Tier | Draw call maks | Tri maks |
  |---|---|---|
  | Low | 503 | 400k |
  | Medium | 1,038 | 650k |
  | High | 1,364 | 900k |
  | Ultra | 1,800 | 1.2M |

  Draw call maks = baseline `wide` Slice 1.2 + tambahan budget tier.
- RAM dev rendah:
  - tutup browser dan `vite preview` sebelum suite unit penuh;
  - jangan biarkan dev server hidup saat idle.
- Dokumentasi dan riwayat:
  - `TODO.md` di-overwrite penuh tiap task selesai;
  - `CHANGELOG.md` `[Unreleased]` diperbarui di task yang mengubah perilaku (Task 2, 3);
  - versi akhir `0.6.0`.
- Pesan commit diakhiri `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Tidak push.

## Keputusan tingkat rencana

Spec §4.3 sudah diselaraskan dengan tiga keputusan berikut:

1. **Refill bag, bukan fallback.** Bila sisa bag hanya berisi kategori yang sama dengan shot sebelumnya, bag diisi ulang. Spec awalnya berbunyi "ambil shot terdepan", yang masih bisa menghasilkan kategori berulang di akhir putaran. Dengan refill, aturan tanpa-ulang selalu terpenuhi.
2. **`minTier` per shot.** Shot `food` menyorot food truck dan lampu gantung, yang tidak ada di Low. Tanpa filter ini, shot itu di Low hanya menampilkan tanah kosong.
3. **`?shot=` mengulang gerak.** Sebelumnya `?shot=` diam di titik A. Dengan mengulang gerak, orbit dan crane bisa diperiksa user dan screenshot.

## Review Focus

1. **FOV bocor.** Setelah `vertigo` (dolly-zoom), shot berikutnya harus memakai `fov` miliknya sendiri, dan menu memakai `MENU_SHOT.fov`. Test ada di Task 3.
2. **`reduceShake`.** Shot kategori crowd tidak boleh mendapat sway 1.6× saat `reduceShake` aktif. Test ada di Task 2.
3. **Tier Low.** Shot `food` (truck dan lampu gantung `minTier: 'medium'`) tidak boleh muncul di Low, dan bag tidak boleh tumbuh tanpa batas karena shot yang tersaring. Test ada di Task 2.
4. **Bagian gerak di antara sampel.** Orbit dan crane bisa menembus prop di antara 5 titik sampel. Dicek visual lewat `?shot=` yang kini mengulang gerak (Task 1) di Task 3.
5. **Aspect 21:9 dan 4:3.** Prop terang dan hub bianglala tidak boleh jatuh di belakang highway di titik mana pun sepanjang gerak. Test ada di Task 3.

---

### Task 1: Pose murni + jenis gerak

**Files:**
- Modify: `src/render/director.ts`, `tests/unit/director.test.ts`, `TODO.md`

**Interfaces:**
- Produces (semua dari `src/render/director.ts`):
  - `export type ShotCat = 'wide' | 'band' | 'crowd' | 'air' | 'grounds'`
  - `type Pose6 = readonly [number, number, number, number, number, number]`
  - `interface ShotBase { n: string; k: ShotCat; fov: number; fovB?: number; d: readonly [number, number]; minTier?: QualityTier }`
  - `export interface LineShot extends ShotBase { a: Pose6; b: Pose6; arc?: number }`
  - `export interface OrbitShot extends ShotBase { orbit: { c: readonly [number, number, number]; r: number; a: readonly [number, number]; y: readonly [number, number] } }`. Sudut `a` dalam derajat dari sumbu +z, `y` adalah tinggi dunia absolut.
  - `export type ShotDef = LineShot | OrbitShot`
  - `export interface ShotPose { pos: THREE.Vector3; look: THREE.Vector3; fov: number }`
  - `export function shotPose(s: ShotDef, e: number, reverse: boolean, out: ShotPose): ShotPose`. Fungsi murni. `e` adalah progres yang sudah di-ease. `reverse` berarti `e → 1 − e`. Rumusnya:
    - fov = lerp(`fov`, `fovB ?? fov`).
    - **line:** pos dan look di-lerp a→b, lalu `pos.y += (arc ?? 0) · sin(π·e)`.
    - **orbit:** `θ = rad(lerp(a0, a1))`, `pos = (c.x + r·sinθ, lerp(y0, y1), c.z + r·cosθ)`, look = c.
  - `Director.pose: ShotPose` (readonly, publik seperti `focus`) berisi pose murni frame terakhir, sebelum sway/shake ditambahkan.
  - `Director.update` menulis `camera.fov` dari pose setiap frame bila berubah, lalu `updateProjectionMatrix()`.
  - Mode `lock` mengulang shot yang terkunci: saat waktunya habis, shot yang sama dimulai lagi dengan durasi dari `d`, sehingga gerak orbit/crane terlihat lewat `?shot=`.

- [ ] **Step 1: Tulis test `describe('shotPose')` di `tests/unit/director.test.ts`**

  Pakai shot sintetis lokal di dalam test:
  - `line`: a `[0,0,0, 0,0,-10]`, b `[10,2,0, 0,0,-10]`, fov 40.
  - `crane`: line yang sama ditambah `arc: 4`.
  - `orbit`: c `[0,1,0]`, r 5, a `[-90, 90]`, y `[2, 4]`.
  - `dolly`: line ditambah `fovB: 60`.

  Assert:
  - line di e 0.5: pos `(5, 1, 0)`, look `(0, 0, -10)`, fov 40.
  - crane di e 0.5: pos.y `5`. Di e 0 dan e 1, pos.y sama dengan line.
  - orbit di e 0, 0.3, 1: jarak horizontal pos ke c = 5 (`toBeCloseTo` 6 digit). pos.y di e 0.5 = 3. look = c. pos di e 0 = `(-5, 2, 0)`.
  - dolly: fov di e 0.25 = 45.
  - `reverse`: `shotPose(s, 0.2, true)` sama dengan `shotPose(s, 0.8, false)` untuk keempat shot.
  - Regresi: untuk setiap shot di `SHOTS` yang berjenis line, pose di e 0.37 sama dengan lerp a→b lama (pos dan look).
  - Lock mengulang: `lock('crane')`, lalu `update(0.1, …)` × 200 (20 detik, melewati `d` maks 8 detik). Catat `director.pose.pos` di update pertama sebagai `start`. Assert:
    - jarak maksimum `director.pose.pos` ke `start` > 2 (shot bergerak);
    - jarak minimum ke `start` di antara update setelah 8,5 detik < 0.5 (shot mulai lagi dari awal).

  Store mock di semua test director menambahkan `quality: { tier: 'ultra' }`.

- [ ] **Step 2: Jalankan test, pastikan gagal**

  Run: `npx vitest run tests/unit/director.test.ts`
  Expected: FAIL — `shotPose` bukan export.

- [ ] **Step 3: Implementasi di `src/render/director.ts`**

  - Tambah tipe dan `shotPose` sesuai Interfaces. Tambah `k` ke 11 shot lama sesuai Global Constraints.
  - `update`:
    - hitung `e` seperti sekarang;
    - panggil `shotPose(s, e, this.rev, this.pose)` (`this.rev` masih selalu `false` di task ini);
    - tambahkan sway/shake lama ke `pose.pos`, dan sway look lama ke `pose.look`;
    - set kamera;
    - set fov bila berbeda.
  - Mode lock:

    ```ts
    if (this.i !== this.locked || this.left <= 0) this.next(camera, this.locked)
    ```

    Cabang lock tidak menjalankan logika grace/strobe. `next` saat lock memakai durasi acak dari `d`, bukan `Infinity`.

- [ ] **Step 4: Jalankan test, pastikan lulus**

  Run: `npx vitest run tests/unit/director.test.ts tests/unit/venueLayout.test.ts`
  Expected: PASS. `venueLayout.test.ts` masih membaca `s.a`/`s.b`. Bila tsc/vitest error karena tipe union, persempit dengan `'a' in s` di test itu. Test tersebut ditulis ulang di Task 3.

- [ ] **Step 5: `npx tsc --noEmit`, lalu overwrite `TODO.md`, lalu commit**

  Expected: tsc 0.

  `TODO.md`: header Fase 6b, daftar Task 1–5, worksheet. Task 1 ✅ dengan bukti.

  ```bash
  git add src/render/director.ts tests/unit/director.test.ts TODO.md
  git commit -m "feat(director): pure shot pose with crane, orbit and dolly-zoom moves"
  ```

---

### Task 2: Variasi urutan

**Files:**
- Modify: `src/render/director.ts`, `tests/unit/director.test.ts`, `CHANGELOG.md`, `TODO.md`

**Interfaces:**
- Consumes: `ShotDef.k`, `ShotDef.minTier`, `shotPose(…, reverse)` dari Task 1. `isTierAtLeast(current, min)` dari `src/venue/venueSpec.ts`.
- Produces:
  - Getter `Director.shotName: string | null` dan `Director.reversed: boolean`, untuk test dan debug.
  - `Director` menyimpan `tier` dari `store.quality.tier` di setiap `update`. Nilai awalnya `'low'`.
  - Pemilihan acak di `next()` (tanpa `force`):
    1. Saring bag dengan `ok(x) = isTierAtLeast(tier, SHOTS[x].minTier ?? 'low')`.
    2. Ambil indeks pertama yang kategorinya ≠ kategori shot sebelumnya.
    3. Bila tidak ada, tambahkan hasil shuffle baru (hanya yang `ok`) ke belakang bag, lalu cari lagi.
    4. Hapus aturan lama "`bag[0] === this.i` dipindah ke belakang". Aturan itu tidak diperlukan lagi.
  - `this.rev = force === undefined && Math.random() < 0.5`.
  - Pengali sway/shake per kategori sesuai Global Constraints.

- [ ] **Step 1: Tulis test `describe('director variety')`**

  - 1.000 kali `next(cam)` dengan tier `'ultra'` (set lewat satu `update` fase play):
    - tidak ada dua `shotName` berturut-turut dengan kategori sama;
    - setiap shot di `SHOTS` muncul ≥ 20 kali;
    - `reversed` bernilai `true` ≥ 300 kali dan `false` ≥ 300 kali.
  - Tier `'low'`: 1.000 cut. Tidak ada shot ber-`minTier` di atas `'low'` yang muncul. Panjang bag internal tetap ≤ `2 * SHOTS.length`. Akses bag lewat `(director as unknown as { bag: number[] }).bag`.
  - `spotlightRole('gtr')` lalu `update` fase play: `shotName` = `'gtr'` dan `reversed` = false. `lock('pit')`: `reversed` = false.
  - Sway per kategori. Kunci `crowd`, lalu kunci `wide` (masing-masing pada Director baru, dengan `reduceShake: false`, `bassLevel: 0`, fase `play`). Jalankan 120 update × 0.05 detik. Deviasi = maksimum `cam.position.distanceTo(director.pose.pos)`. Assert: deviasi crowd > 2 × deviasi wide.
  - `reduceShake: true`: deviasi crowd < 0.1.

  Dengan ini kategori shot sudah mencakup crowd dan wide. Shot ber-`minTier` belum ada sampai Task 3. Test tier Low ditulis sekarang memakai `SHOTS.filter((s) => s.minTier)`, sehingga lulus kosong di Task 2 dan menjadi aktif di Task 3.

- [ ] **Step 2: Jalankan test, pastikan gagal**

  Run: `npx vitest run tests/unit/director.test.ts`
  Expected: FAIL — `shotName` undefined / kategori berulang.

- [ ] **Step 3: Implementasi sesuai Interfaces**

- [ ] **Step 4: Jalankan test, pastikan lulus**

  Run: `npx vitest run tests/unit/director.test.ts`
  Expected: PASS.

- [ ] **Step 5: tsc, CHANGELOG, TODO, commit**

  Expected: tsc 0.

  CHANGELOG `[Unreleased]` → `### Changed`: urutan shot kamera tidak lagi mengulang jenis yang sama berturut-turut, separuh shot dimainkan dengan arah terbalik, dan shot crowd terasa seperti kamera dipegang tangan sementara shot udara dan wide halus seperti drone.

  ```bash
  git add src/render/director.ts tests/unit/director.test.ts CHANGELOG.md TODO.md
  git commit -m "feat(director): category-aware shot order, reversed moves, per-category sway"
  ```

---

### Task 3: 10 shot baru + test keselamatan kamera

**Files:**
- Modify: `src/render/director.ts` (`SHOTS`, `SHOT_FOCUS`), `tests/unit/venueLayout.test.ts`, `tests/unit/director.test.ts`, `CHANGELOG.md`, `TODO.md`

**Interfaces:**
- Consumes: `shotPose` (Task 1). `insideCrowdArea`, `insideField`, `propBox`, `segmentHitsBox`, `palmSlots` dari `src/venue/layout.ts`. `wheelHubY` dari `src/venue/perimeter.ts`. `FESTIVAL_VENUE_SPEC.layout`.
- Produces: `SHOTS` berisi 21 shot, urutannya 11 lama lalu 10 baru: `drone`, `rise`, `circle`, `sweep`, `foh`, `halo`, `vertigo`, `wings`, `food`, `wheel`.

- [ ] **Step 1: Tulis ulang test keselamatan di `tests/unit/venueLayout.test.ts` lewat helper sampel**

  Helper: `const samples = (s) => [0, 0.25, 0.5, 0.75, 1].map((e) => shotPose(s, e, false, fresh()))`.

  - `leaves every camera sightline clear of grounds props`: segmen pos→look setiap sampel (ditambah `MENU_SHOT`) tidak mengenai box prop grounds.
  - `keeps bright props out of the highway area at aspect %f`: setiap sampel, `cam.fov = pose.fov`. Titik yang dicek adalah 6 prop terang **ditambah** hub bianglala `(L.wheel.x, wheelHubY(L), L.wheel.z)`.
  - Test baru `keeps every camera pose clear of ground, deck, crowd, props, palms, masts and the wheel`. Untuk setiap sampel `pos`:
    - `insideField(L, x, z)`;
    - `y ≥ L.groundY + 1`;
    - bila `insideCrowdArea(L, x, z)`: `y ≥ L.groundY + 2.4`;
    - bila `|x| ≤ 22` dan `−43 ≤ z ≤ −17` (dek): `y ≥ −1.2`;
    - tidak ada box prop grounds (diperbesar 1 m, `expandByScalar(1)`) yang berisi `pos`;
    - jarak horizontal ke setiap palm (`palmSlots(S, 36, 11)`) dan setiap mast (`L.masts`) ≥ 2;
    - bila `|x − L.wheel.x| ≤ L.wheel.radius + 3`: `|z − L.wheel.z| ≥ 4`.

- [ ] **Step 2: Jalankan test pada 11 shot lama**

  Run: `npx vitest run tests/unit/venueLayout.test.ts`
  Expected: PASS. Ini guard. Bila ada shot lama yang gagal, jangan ubah koordinatnya (Global Constraints). Tulis Ruling: longgarkan aturan hanya untuk shot itu dengan alasan visual dari screenshot, atau eskalasi bila pelanggarannya nyata.

- [ ] **Step 3: Tulis test nama dan kategori yang gagal di `tests/unit/director.test.ts`**

  Ganti `exports the 11 shots` dengan `exports the 21 shots`:
  - array nama = 11 lama + `['drone','rise','circle','sweep','foh','halo','vertigo','wings','food','wheel']`;
  - setiap nama cocok dengan `/^[a-z]+$/` dan unik;
  - kategori shot baru = `air, air, wide, crowd, crowd, band, band, band, grounds, grounds`;
  - `food.minTier === 'medium'`;
  - `circle` dan `halo` memakai orbit;
  - `rise` dan `wheel` punya `arc > 0`;
  - `vertigo` punya `fovB`.

  Tambah test `does not leak the dolly-zoom fov`:
  1. `lock('vertigo')`, lalu 40 × `update(0.1)` fase play. Assert `cam.fov` pernah > 30.
  2. `lock('wide')`, lalu satu `update`. Assert `cam.fov` = 56.
  3. `lock(null)` dan fase `menu`. Assert `cam.fov` = `MENU_SHOT.fov`.

  Run: `npx vitest run tests/unit/director.test.ts`
  Expected: FAIL — array nama.

- [ ] **Step 4: Tambah 10 shot**

  Titik awal di bawah ini disetel lewat test dan screenshot.

  | n | k | Gerak dan nilai awal |
  |---|---|---|
  | `drone` | air | fov 55, a `[0,22,60, 0,-2,-25]`, b `[0,16,30, 0,-1,-28]`, d `[5,8]` |
  | `rise` | air | fov 58, a `[-8,-4.4,40, 0,-1,-26]`, b `[6,4,34, 0,0,-28]`, arc 6, d `[5,8]` |
  | `circle` | wide | fov 52, orbit c `[0,-2,-24]`, r 46, a `[-28,28]`, y `[9,12]`, d `[6,9]` |
  | `sweep` | crowd | fov 66, a `[-14,-4.6,22, 2,-2,-24]`, b `[14,-4.6,20, -2,-2,-24]`, d `[4,7]` |
  | `foh` | crowd | fov 44, a `[11,3.2,41, 2,-1.5,-26]`, b `[10,2.6,39, 1,-1.2,-26]`, d `[4,6]` |
  | `halo` | band | fov 38, orbit c `[0.3,-0.6,-21.5]`, r 7, a `[-35,35]`, y `[-0.2,0.6]`, d `[4,6]` |
  | `vertigo` | band | fov 24 → fovB 48, a `[2.4,1.6,-18.5, 0,0.4,-37.5]`, b `[1.8,1.0,-28.5, 0,0.4,-37.5]`, d `[3,5]` |
  | `wings` | band | fov 50, a `[17.5,0.2,-32, -4,-0.8,-24]`, b `[15.5,0.8,-30, -6,-0.8,-22]`, d `[4,6]` |
  | `food` | grounds | fov 52, a `[-36,-4.0,36, -2,-1.5,-24]`, b `[-34,-3.4,30, 0,-1,-26]`, minTier `'medium'`, d `[4,7]` |
  | `wheel` | grounds | fov 60, a `[46,-5,38, 54,8,58]`, b `[52,-3,42, 56,10,58]`, arc 3, d `[4,6]`. Look digeser dari hub agar bianglala berada di kanan-atas frame |

  `SHOT_FOCUS`: `halo` = fokus `singer`, `vertigo` = fokus `drums`.

- [ ] **Step 5: Jalankan test, setel sampai lulus**

  Run: `npx vitest run tests/unit/director.test.ts tests/unit/venueLayout.test.ts`
  Expected: PASS. Pelanggaran keselamatan diperbaiki dengan menggeser koordinat shot baru, bukan dengan melonggarkan test.

- [ ] **Step 6: Screenshot**

  `npm run build`, `npx vite preview --port 5182`, Playwright 1280×720 dan 2520×1080 (21:9), tier High. Untuk setiap shot baru, ambil 2 screenshot lewat `?shot=<n>`: segera setelah load, dan sekitar setengah durasi.

  Simpan ke `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\cs-t3\`.

  Periksa terhadap anti-goal spec §2:
  - tengah-bawah tenang;
  - tidak ada prop atau crowd yang tertembus;
  - tepi map tidak terlihat;
  - shot terbaca sesuai maksud §4.2.

  Shot yang gagal disetel, lalu ulangi Step 5. Tutup browser dan preview setelah selesai.

- [ ] **Step 7: Suite, CHANGELOG, TODO, commit**

  Run: `npx tsc --noEmit` dan `npx vitest run`
  Expected: tsc 0, semua unit lulus.

  CHANGELOG `[Unreleased]` → `### Added`:
  - 10 sorotan kamera baru:
    - drone di atas crowd;
    - kamera naik dari belakang crowd;
    - orbit besar di depan panggung;
    - track menembus crowd;
    - dari menara FOH;
    - orbit vokalis;
    - dolly-zoom drummer;
    - dari sisi panggung;
    - dari deretan food truck (Medium ke atas);
    - dari bawah bianglala.
  - `?shot=<nama>` kini mengulang gerak shot.

  ```bash
  git add src/render/director.ts tests/unit/venueLayout.test.ts tests/unit/director.test.ts CHANGELOG.md TODO.md
  git commit -m "feat(director): ten new cinematic shots across the festival grounds"
  ```

---

### Task 4: Perf + rilis 0.6.0

**Files:**
- Modify: `package.json`, `package-lock.json` (versi), `CHANGELOG.md`, `docs/superpowers/specs/2026-12-14-cinematic-shots-design.md` (status), `TODO.md`
- Modify bila perlu: `src/render/director.ts` (bingkai ulang shot yang melewati budget)

- [ ] **Step 1: Ukur perf**

  Ukur 10 shot baru × 4 tier. Metodenya ada di Global Constraints; `food` di Low tidak diukur. Catat draw call dan tri **maksimum** selama satu putaran gerak (shot terkunci mengulang), serta FPS.
  Expected: semua ≤ tabel budget Global Constraints.

  Shot yang lewat budget dibingkai ulang (fov lebih sempit atau look lebih rendah), lalu jalankan ulang test Task 3 Step 5 dan ukur ulang. Tutup browser dan preview.

- [ ] **Step 2: Rilis**

  - `npm version 0.6.0 --no-git-tag-version`.
  - CHANGELOG: `[Unreleased]` → `## [0.6.0] - <tanggal>`, berisi satu kalimat ringkasan Fase 6b, lalu `[Unreleased]` baru yang kosong.
  - Status spec: "disetujui user 2026-12-14; diimplementasikan (v0.6.0, branch `feat/cinematic-shots`), menunggu play-test user".

- [ ] **Step 3: Verifikasi akhir**

  Run:
  - `npx tsc --noEmit`
  - `npx vitest run`
  - `npm run build`
  - `npx playwright test --workers 1`

  Expected: tsc 0, semua unit lulus, build dan manifest OK, e2e lulus.

- [ ] **Step 4: TODO final + commit**

  `TODO.md`: tabel perf, path screenshot, dan semua task ✅.

  ```bash
  git add package.json package-lock.json CHANGELOG.md docs/superpowers/specs/2026-12-14-cinematic-shots-design.md TODO.md src/render/director.ts
  git commit -m "chore(release): 0.6.0 cinematic shots"
  ```
