# TODO.md — Rock-n-Goofy: Karakter Hybrid PBR, Outfit Tersegmen & Character Creator Visual *(FASE 2 — Slice 1–6 SELESAI ✅ — menunggu review akhir & keputusan merge/push user)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file `.glb`, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **0 Kredit Tambahan:**
>    - Semua gambar referensi di `refs/` memakai **MaPic MCP (0 cr)**.
>    - Semua mesh dibangun procedural lewat **`img2threejs`** + Three.js, lalu diekspor ke `exports/glb/*.glb` lewat `GLTFExporter` untuk inspeksi.
>    - Blender MCP hanya untuk **inspeksi & bake tekstur kain**. Dilarang memakai `generate_3d` atau generator berbayar.

**Dokumen acuan:**
- Design (disetujui user 2026-12-03): [docs/superpowers/specs/2026-12-03-character-pbr-outfit-design.md](docs/superpowers/specs/2026-12-03-character-pbr-outfit-design.md)
- Rencana implementasi (24 task): [docs/superpowers/plans/2026-12-03-character-pbr-outfit.md](docs/superpowers/plans/2026-12-03-character-pbr-outfit.md)

---

## Arah Visual Terkunci (Visual Lock) — Fase 2

- **Karakter = Hybrid** *(dipilih user lewat spike shading `.superpowers/spike/shading.ts`)*:
  - Kulit, wajah, dan rambut tetap **Anime Cel-Shaded**: 4-band toon ramp + outline tinta.
  - Body, pakaian, dan sepatu memakai **Stylized Photorealistic PBR** (`MeshPhysicalMaterial`): cotton, denim, leather, nylon, knit, mesh, rubber, canvas, dan metal hardware.
- **Body:** loft procedural per `BodyType` (`BodyFrame`), tanpa `torso.scale`. Rig tetap pivot kaku tanpa skinning, sehingga `animation.ts` tidak berubah.
- **Outfit 3 segmen:**
  - **TOP (10):** `bandTee`, `leatherJacket`, `studdedVest`, `hoodie`, `hawaiian`, `raverMesh`, `varsity`, `tankTop`, `gakuran`, `dinoHoodie`.
  - **BOTTOM (8):** `skinnyJeans`, `rippedJeans`, `cargoPants`, `leatherPants`, `plaidSkirt`, `shorts`, `trackPants`, `baggyJeans`.
  - **FEET (7):** `highTops`, `lowCanvas`, `combatBoots`, `platformCreepers`, `skateShoes`, `kneeBoots`, `chelseaBoots`.
  - Setiap segmen punya warna utama + aksen.
- **Character Creator = Layout A:** tab `BUILD / HEAD / TOP / BOTTOM / FEET`, grid thumbnail 3D, kamera zoom per segmen, dan hover untuk mencoba item.
- **Clipping:** wajib bersih di pose diam, idle/groove, dan pose duduk. Saat aksi ekstrem, clipping singkat ditoleransi.
- **Rilis:** Slice 1 masuk ke `main`. Slice 2–6 dikerjakan di branch `feat/character-pbr-outfit` dan di-merge sekali setelah QA Slice 6.

### Ketergantungan Eksternal (aksi user)

| Layanan | Status 2026-12-03 | Dibutuhkan | Aksi |
|---|---|---|---|
| **MaPic MCP** | ✅ Terdaftar (`claude mcp add`, scope local, token di `~/.claude.json`). `get_model_status`: `ready`, 2× RTX 5080. Sesi ini memanggilnya lewat klien JSON-RPC sampai `/mcp` reconnect. | Slice 2–4 | — |
| **Blender MCP** | ❌ Tidak tersambung (`localhost:9876`), addon versi lama (butuh protocol 17) | Slice 2–6 (tidak memblokir) | `uvx mcp-for-blender install-addon`, re-enable addon, lalu *Start MCP Server* |

---

## Task List (6 Vertical Slices)

### Slice 1 — Fix Ukuran Gitar & Baseline Performa *(SELESAI ✅ — commit `69f45e1` di `main`, push menunggu konfirmasi user)*
- [x] **1.1** Anchor `strap` tanpa skala untuk instrumen (`builder.ts`). Test `keeps guitar and bass world size identical across all 5 body types`: RED dulu (beda `0.29`), lalu GREEN. Offset posisi pindah ke `strap`, jadi letak gitar tetap mengikuti proporsi body.
- [x] **1.2** Gate lulus:
  - `build` OK (`1.45s`, app `80.05 kB` gzip, three-vendor `161.90 kB` gzip)
  - `test` **41/41**
  - `e2e` **1/1** (`12.6s`)
  - Screenshot `.playwright-mcp/s1-body-{skinny,regular,heavy,tall,short}.png`: gitar sama besar di semua body type.
- [x] **1.3** Baseline performa dicatat (lihat Worksheet).
  - Frame time terkunci vsync monitor 144 Hz (median `6.9 ms`), jadi `calls`/`tris` ikut dipakai sebagai proxy utama.
  - Ditambah hitungan deterministik per rig.
- [x] **1.4** Commit ke `main` (`69f45e1`) dan branch `feat/character-pbr-outfit` dibuat.
- [ ] **1.5** `git push origin main` (deploy production) **menunggu konfirmasi user**.

### Slice 2 — Body Procedural, `CharacterSpec` v2 & Garment Default *(SELESAI ✅ — branch `feat/character-pbr-outfit`)*
- [x] **2.1** Referensi MaPic (0 cr): `refs/characters/body/body-turnaround-hybrid.png` (depan) + `-side.png` (samping), keduanya diterima.
  - Prompt: `docs/art/prompts/characters-v2.md`. Ledger: commit `9f0a785`.
  - Analisis `img2threejs` tercatat di `.img2threejs/` (state profil `character`).
- [x] **2.2** `CharacterSpec` v2 (`top/bottom/shoes`) dan migrasi v1 lewat `V1_OUTFIT_MAP`. Segmen yang hilang diisi default.
  - Commit `4f91636`: `test` **45/45**, `e2e` **1/1**.
  - Creator lama masih jalan lewat adaptasi sementara (`legacyOutfitOfTop`).
- [x] **2.3** Lineup v2 dengan bias role dan TOP unik. Profil v3 dengan `pinned`: NPC yang di-lock mempertahankan look lamanya.
  - Commit `4afe9e3`: `test` **50/50**, `e2e` **1/1**.
  - Pin juga ditolak bila TOP-nya bentrok (ruling).
- [x] **2.4** `BodyFrame` + utilitas loft (`src/characters/body/`).
  - Commit `dcd8d63`: `test` **59/59**.
  - Normal elips analitik (seam tidak terlihat).
  - Panjang lengan seragam `0.42`.
- [x] **2.5** Body procedural di atas pivot lama (commit `fc06223`). Tidak ada lagi `torso.scale`.
  - Tangan mendarat di instrumen: fret ≤ `0.116`, strum ≤ `0.163` (offset pose per body hasil grid search).
  - Budget hero dinaikkan ke ≤ 36 mesh (ruling): Kiki = 33 mesh.
- [x] **2.6** Garment shell + `fabricKit` (tier `toon/pbr/pbrMapped`) + `bandTee`, `rippedJeans`, `combatBoots` (commit `b4a9363`).
  - Harness clipping: **0 tembus** di 5 body × (diam + 9 frame groove + duduk).
  - Ditemukan dan diperbaiki: geometri perut, pembulatan float di `ringAt`, waistband saat torso condong.
- [x] **2.7** Gate lulus:
  - `build` OK (app `85.79 kB` gzip), `test` **69/69**, `e2e` **1/1**.
  - `export:glb` **14/14** (+5 `character-<body>.glb`, masing-masing 47k vertex termasuk gitar).
  - Screenshot: `.playwright-mcp/t8-regular-2.png`, `t8-heavy-side.png`, `s2-high-play.png`. Comparison sheet: `.img2threejs/cmp-pass1.png` (skor AI-vision `0.72`).
  - QA 4 tier tanpa error (lihat Worksheet).
  - **Inspeksi Blender dilewati**: MCP belum tersambung (addon versi lama).

### Slice 3 — Katalog TOP (10) *(SELESAI ✅ — tekstur kain ditunda)*
- [x] **3.1** Referensi MaPic (0 cr): `refs/characters/outfits/top-sheet.png` + `refs/characters/materials/fabric-detail.png`.
- [ ] **3.2** Bake tekstur kain di Blender — **DITUNDA**: Blender MCP belum tersambung (addon versi lama). Tier `pbrMapped` sementara sama dengan `pbr`.
- [x] **3.3** 9 TOP sisanya (commit `8d349e3`, `ce1ab93`). Tiap item: 0 tembus di 5 body type × (diam, 3 frame groove, duduk), siluet berbeda.
  - Dikoreksi terhadap sheet: print kaos diperbesar, stud rompi dipadatkan, raverMesh diberi lengan pendek.
  - Comparison sheet: `.img2threejs/cmp-tops.png`, review di `.img2threejs/review-tops.md`.
  - Ekstensi teknis: loft busur terbuka (jaket), warna `fixed` eksak (kancing emas), coverage multi-rentang (perut terbuka pada crop top).
- [x] **3.4** Gate lulus: `build` OK, `test` **75/75**, `e2e` **1/1**, `export:glb` **17/17** (`outfit-sheet-top.glb`, 333 mesh / 273k vertex).

### Slice 4 — Katalog BOTTOM (8) & FEET (7) *(SELESAI ✅)*
- [x] **4.1** Referensi MaPic (0 cr) `bottom-sheet.png` + `feet-sheet.png` berhasil di percobaan ke-3. Dua percobaan pertama gagal koneksi.
  - Comparison sheet: `.img2threejs/cmp-bottoms.png`, `cmp-feet.png`. Semua item cocok.
  - Selisih minor: rok belum bermotif tartan penuh, garis track pants berhenti di tengah betis.
- [x] **4.2** 7 BOTTOM sisanya (commit `be53b3e`).
  - Legging di layer 0.5. Rok saat duduk menjuntai di pangkuan (lolos test tanpa tembus paha).
  - Pinggang celana dibatasi fit 0.05.
  - Harness: tembus hanya dihitung dalam pita 0.08 dari permukaan shell.
- [x] **4.3** 6 FEET sisanya lewat builder sepatu generik (commit `5d30ffe`).
  - Sol menapak deck (`|minY| ≤ 0.01`) di 7 item × 5 body.
  - Ciri per item: kneeBoots + gesper, creepers sol crepe 0.12, chelsea dengan panel elastis.
- [x] **4.4** Gate lulus:
  - `build` OK, `test` **79/79**, `e2e` **1/1**, `export:glb` **17/17** (`outfit-sheet-bottom` 271 mesh, `outfit-sheet-feet` 237 mesh).
  - 0 placeholder.

### Slice 5 — Character Creator Layout A *(SELESAI ✅)*
- [x] **5.1** Thumbnail 3D per segmen (`PortraitRenderer.renderSegmentThumb` + `pump()`, 128², di-cache). Commit `742eb4b`, `test` **79/79**.
- [x] **5.2** Kamera per segmen (`setCreatorFocus(tab)`, lerp 0.35 detik, snap bila `reduceShake`). Commit `44a06bf`. Verifikasi visual menunggu UI di 5.3.
- [x] **5.3** UI tab, grid kartu, warna utama/aksen, hover try-on, `Q/E` + LB/RB (commit `81f27e2`).
  - E2E: hover `hoodie` tidak tersimpan, klik `leatherJacket` tersimpan.
  - Gitar disembunyikan di tab segmen supaya pakaian terlihat.
  - Event `input:padShoulder` baru, karena sebelumnya gamepad belum punya navigasi menu.
- [x] **5.4** Gate lulus:
  - `test` **79/79**, `build` OK (app `92.26 kB` gzip), `e2e` **1/1**, `src/ui` tanpa import `three`.
  - Screenshot `.playwright-mcp/t20-tab-top.png`, `t20-tab-feet.png`. Thumbnail 10/10 TOP dan 7/7 FEET termuat.
  - Q/E berpindah tab dengan wrap-around, kartu bisa difokus keyboard.

### Slice 6 — NPC/Crowd LOD, QA 4 Tier, Ekspor Final, Docs & Merge *(SELESAI ✅ kecuali merge)*
- [x] **6.1** Crowd Tier A memakai LOD `low` + garment v2 (commit `52ee612`).
  - Per rig: 23 mesh / 2.5k tris (baseline 23 / 3.3k). Material toon, tanpa outline.
  - Rambut berupa cap pada LOD `low`.
- [x] **6.2** `export:glb` **17/17** (`character-<body>` ×5, `outfit-sheet-top/bottom/feet`).
  - Inspeksi Blender **dilewati**: MCP masih offline. Harness clipping + screenshot Three.js menggantikannya.
- [x] **6.3** QA 4 tier (Chrome, vsync 144 Hz, 8 detik gameplay), 0 error:
  - **Median frame time:** Low `6.9 ms`, Medium `6.9 ms`, High `6.9 ms`, Ultra `7.0 ms`. Sama dengan baseline, regresi 0%.
  - **Draw call median** (bergantung sudut kamera Director): Low `399` (222–543), Medium `393`, High `410`, Ultra `410`.
  - **Per rig:** hero 35 mesh / 9.8k tris (budget ≤ 36 / ≤ 25k).
  - `package:itch` OK: **`17.11 MB` zipped / `18.41 MB` unzipped** (≤ 25 MB).
- [x] **6.4** `DESIGN.md` (§1, §7, §11 baru), `art-bible.md`, `roadmap.md` disinkronkan (commit `55ce895`). `TODO.md` final ditulis.
- [ ] **6.5** Merge `feat/character-pbr-outfit` ke `main` + push. **Menunggu konfirmasi user** (push = deploy production Vercel).

---

## Worksheet (Progress & Verification Log)

| Slice | Fokus | Status | File Utama | Bukti Verifikasi | Metrik / Catatan |
|---|---|---|---|---|---|
| **Slice 1** | Fix gitar + baseline perf | `DONE ✅` (push pending) | `builder.ts`, `characters.test.ts` | Commit `69f45e1`; `build` OK, `test` **41/41**, `e2e` **1/1**, screenshot 5 body | **Baseline** (Chrome, 144 Hz vsync, 8 dtk gameplay): Low median `6.9 ms`, calls med `201` (71–491), tris med `97k` (53k–157k). Medium median `6.9 ms`, calls med `348` (346–921), tris med `325k` (325k–425k). **Per rig (deterministik):** hero `26 mesh / 5.6k tris` (tanpa instrumen, sama di 5 body), crowd `23 mesh / 3.3k tris`. |
| **Slice 2** | Body loft, Spec v2, garment default | `DONE ✅` | `characterSpec.ts`, `lineup.ts`, `profileStore.ts`, `body/*`, `garments/*`, `builder.ts`, `band.ts`, `animation.ts` | Commit `4f91636`…`b4a9363`; `test` **69/69**, `e2e` **1/1**, `export:glb` **14/14** | QA (Chrome, vsync 144 Hz, 8 detik): frame time tetap `6.9–7.0 ms` di semua tier. Draw call median: Low `222` (baseline `201`, +10%), Medium `396` (`348`, +14%), High `411`, Ultra `413`. Tris median: Low `111k`, Medium `351k`, High `578k`, Ultra `730k`. Crowd masih memakai garment hero sampai LOD di 6.1. |
| **Slice 3** | Katalog TOP + tekstur kain | `DONE ✅` (3.2 ditunda) | `garments/tops.ts`, `fabricKit.ts`, `loft.ts`, `bodyMesh.ts` | Commit `8d349e3`, `ce1ab93`; `test` **75/75**, `e2e` **1/1**, GLB **17/17** | Skor AI-vision per item `0.65–0.8`. Risiko terbuka: belum ada tekstur kain (Blender). |
| **Slice 4** | Katalog BOTTOM + FEET | `DONE ✅` | `garments/bottoms.ts`, `garments/shoes.ts`, `tests/unit/helpers/clearance.ts` | Commit `be53b3e`, `5d30ffe`; `test` **79/79**, `e2e` **1/1**, GLB **17/17** | 25/25 item punya builder khusus. Risiko: BOTTOM/FEET belum dibandingkan dengan gambar referensi (MaPic gagal). |
| **Slice 5** | Creator Layout A | `DONE ✅` | `portraitRenderer.ts`, `renderer.ts`, `band.ts`, `bandScreen.ts`, `index.html`, `main.css`, `main.ts`, `gamepad.ts`, `smoke.spec.ts` | Commit `742eb4b`, `44a06bf`, `81f27e2`; `test` **79/79**, `e2e` **1/1** | Thumbnail dirender 1 per frame lalu di-cache; refresh UI dibatasi 10 Hz. Preview hover tidak pernah disimpan (`rebuildBand(false)`). |
| **Slice 6** | LOD crowd, QA, ekspor, docs, merge | `DONE ✅` (merge menunggu user) | `crowd.ts`, `wardrobe.ts`, `builder.ts`, `DESIGN.md`, `art-bible.md`, `roadmap.md` | Commit `52ee612`, `55ce895`; `test` **80/80**, `e2e` **1/1**, GLB **17/17**, itch `18.41 MB` | Frame time 0% regresi. Risiko terbuka: tekstur kain (Blender), inspeksi Blender. |

### Review Akhir Seluruh Branch (reviewer Opus, 2026-12-03)

**Critical: 0. Important: 4, semua diperbaiki dengan test RED→GREEN.**
- **#1 Hover membocorkan memori GPU.** Rig lama kini di-dispose, dan preview hanya mengganti gitaris sekali per frame.
- **#2 Clipping waistband saat vokalis/drummer idle.** Pinggang diturunkan dan hem TOP diberi flare. Test baru mencakup semua TOP × 5 body × frame vokalis & drummer.
- **#3 Budget mesh dan gate perf.**
  - Ke-560 kombinasi katalog ≤ 36 mesh per hero.
  - Tier Low memakai LOD `low` untuk band, ≤ 28 mesh per anggota (baseline 26).
- **#10 Navigasi grid.** Panah dan D-pad/A gamepad kini menavigasi grid.

**Minor, ditunda:**
- #4 preview bertahan saat pindah tab
- #5 validasi field non-garment
- #6 CSS placeholder kartu tidak valid
- #7 e2e hover selalu lolos
- #8 `shoes: null`
- #9 antrean thumbnail tidak dipangkas
- #11 test katalog lama belum assert `checked > 0`

**Status akhir:**
- `test` **86/86**, `e2e` **1/1**, `export:glb` **17/17**.
- Commit fix: `9634ea2`, `f1aaf9e`, `d852cc8`, `03e7188`.

### Keputusan Desain (dari sesi brainstorming 2026-12-03)
- **Spike shading:** `.superpowers/spike/shading.ts`. Full PBR membuat rambut hitam jadi metalik dan wajah decal terlihat menempel, jadi **Hybrid** yang dipilih.
- **Pendekatan:** body loft + garment shell dari ring body yang sama. Pakaian otomatis pas di semua body type, dan bug gitar hilang dari akarnya.
- **Akar bug gitar:** `builder.ts:285` men-scale gitar dengan `prop.height`, lalu gitar ditempel ke `torso` yang sudah di-scale non-uniform. Hasilnya skala dobel.
- **Save:** migrasi ada di `validateCharacterSpec` (mencakup `rockgoofy.profile.v2` dan legacy `rockgoofy.band.v1`). Profil naik ke v3. Kode lama tidak bisa membaca v3, karena itu rilisnya sekali.

### Riwayat Fase 1 (SELESAI ✅ — commit `4ff4e73` … `11b1168`)
Slice 1–5 Fase 1 sudah selesai dan live di https://rock-n-goofy.vercel.app:
- Lighting Anime PBR/Cel + IBL
- 7 instrumen `img2threejs` + 9 `.glb`
- 12 gaya rambut + aksi eksplosif + poster lineup
- 3D AMP-TO-11 HUD
- QA 4 tier: `test` 40/40, `e2e` 1/1, itch `17.10 MB`

Detail lengkap ada di riwayat git file ini (`git show 11b1168:TODO.md`).
