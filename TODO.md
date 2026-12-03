# TODO.md — Rock-n-Goofy Post-Review Visual & Gameplay Refinement Plan *(ALL 5 SLICES COMPLETE ✅)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai beserta bukti verifikasi nyata (build, test, screenshot path, file `.glb` path, angka metrik).
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko) dan pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif (build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`) terpenuhi.
> 4. **0 Kredit Genex Tambahan:** seluruh gambar referensi di `refs/` memakai **MaPic MCP (auto LAN→VPN, 0 cr)**; seluruh mesh & material baru dibangun procedural via **`img2threejs`** + Three.js dan diekspor ke `exports/glb/*.glb` lewat `GLTFExporter` untuk inspeksi.

---

## Arah Visual Terkunci (Visual Lock)

- **Gaya Utama:** **Anime / Manga Rock Festival** — kombinasi **Anime Cel-Shaded** (karakter & rambut: 4-band toon ramp, Fresnel/stage rim-light tajam, outline tinta tipis, mata anime ekspresif) × **Stylized Photorealistic PBR** (alat musik, amp, truss, prop panggung: `MeshPhysicalMaterial` clearcoat, metalness/roughness terkalibrasi, IBL `PMREM` envMap, shadow map + contact shadows, ACES Filmic color grading).
- **Folder Khusus (masuk `.gitignore`):**
  - `refs/` — 11 gambar referensi gaya Anime PBR/Cel hasil MaPic (`refs/style/`, `refs/instruments/`, `refs/characters/`, `refs/amp/`).
  - `exports/glb/` — 9 file `.glb` seluruh aset procedural (4 gitar, bass, drum kit, mic stand, karakter Kiki, 3D Amp) siap diinspeksi di Blender / 3D Viewer via `npm run export:glb`.
- **Skill & MCP yang Digunakan:** `MaPic MCP`, `img2threejs`, `genex-threejs-exposure-color-grading`, `genex-threejs-shadow-systems`, `genex-threejs-procedural-animation`, `genex-threejs-procedural-vfx`, `genex-threejs-camera-direction`, `frontend-design`, `genex-threejs-visual-validation`, `GLTFExporter`.

---

## Task List (5 Vertical Slices — 100% SELESAI ✅)

### Slice 1 — Fondasi Visual Anime PBR/Cel, Lighting/Shadow, Crowd Cleanup & Highway Repositioning *(SELESAI ✅ — Commit `4ff4e73`)*
- [x] **1.1** `.gitignore` (`refs/`, `exports/`) & [docs/design/art-bible.md](docs/design/art-bible.md) §1 diperbarui ke **Anime Cel-Shaded × Stylized Photorealistic PBR**.
- [x] **1.2** Style Anchor Anime Stage via MaPic VPN (**0 cr**) → `refs/style/anime-stage-anchor.png`.
- [x] **1.3** Pipeline rendering (`stageEnv.ts`, `renderer.ts`, `post.ts`, `lights.ts`, `stage.ts`, `props.ts`, `builder.ts`): `ColorManagement`, IBL `PMREM`, `PCFShadowMap` bertingkat, ACES Filmic + Anime grade.
- [x] **1.4** Nonaktifkan titik putih crowd (`phones`) & pindahkan festival totems ke sayap luar (`|x| >= 13.5`).
- [x] **1.5** Reposisi Guitar Highway (`y = 0.9`, `+4.5°`, `L = 40`, fade-out 38% atas) → ~55–58% panggung atas terbuka lega.
- [x] **1.6** Gate Slice 1 LULUS (`build` OK, `test` 35/35, `e2e` 1/1, luma `0.1900 / 0.1677`, committed `4ff4e73`).

---

### Slice 2 — Referensi MaPic (`refs/`) + Rebuild Seluruh Alat Musik via `img2threejs` + Ekspor `.glb` Inspeksi *(SELESAI ✅ — Commit `c321777`)*
- [x] **2.1** Generate 7 referensi Anime PBR via MaPic VPN (**0 cr**) ke `refs/instruments/`.
- [x] **2.2** Rebuild seluruh alat musik procedural detail via `img2threejs` + `MeshPhysicalMaterial` (`materialKit.ts`, `guitarBuilder.ts`, `bassBuilder.ts`, `drumKitBuilder.ts`, `micBuilder.ts`, wired ke `band.ts`).
- [x] **2.3** Pipeline `npm run export:glb` (`scripts/export-glb.mjs`, `scripts/glbExportClient.ts`) mengekspor 7 `.glb` instrumen valid ke `exports/glb/`.
- [x] **2.4** Gate Slice 2 LULUS (`build` OK, `export:glb` 7/7, `test` 38/38, `e2e` 1/1, committed `c321777`).

---

### Slice 3 — Karakter Anime (Rambut Rapih & Variasi), Rigging Eksplosif & Band Lineup Poster Konser *(SELESAI ✅ — Commit `f47b30c`)*
- [x] **3.1** Generate 2 referensi karakter & gaya rambut Anime Cel via MaPic VPN (**0 cr**) ke `refs/characters/`.
- [x] **3.2** Rebuild 12 gaya rambut anime/rock berbasis scalp `(u, v)` + tapered ribbon-loft + hard barrier `enforceFaceClearance` (0% overlap mata/wajah) + Anime Cel ramp & manga ink outline (`characterSpec.ts`, `wardrobe.ts`).
- [x] **3.3** Articulated leg/hip/knee rig (`builder.ts`) + aksi panggung eksplosif unik 4 personel (`animation.ts`, `band.ts`) tersinkron dengan `Director.spotlightRole()`.
- [x] **3.4** Redesign Band Lineup menjadi **Poster / Tiket Konser Manga-Rock** + **Live 3D Anime Avatar Portraits** (`portraitRenderer.ts`, `bandScreen.ts`, `main.css`, `main.ts`).
- [x] **3.5** Gate Slice 3 LULUS (`build` OK, `export:glb` 8/8 termasuk `character-kiki.glb`, `test` 39/39, `e2e` 1/1, committed `f47b30c`).

---

### Slice 4 — 3D Explosive AMP-TO-11 Widget & Stage VFX Polish *(SELESAI ✅ — Commit `38adc81`)*
- [x] **4.1** Generate referensi 3D Mini Guitar Amp Anime-PBR via MaPic VPN (**0 cr**) ke `refs/amp/amp-to-11-ref.png`.
- [x] **4.2** Bangun **3D Interactive AMP-TO-11 Widget** (`src/render/ampHud3d.ts`, `index.html`, `hud.ts`, `main.css`, `main.ts`): knob krom fisik 0→11, dual bass-pumping woofer cones, 2 tabung vakum membara, 3 busur listrik Overdrive + shockwave ring, dan physical head-pop + asap/percikan Amp Blown.
- [x] **4.3** Polish VFX panggung (`src/venue/fx.ts`): rising stage embers (`dial >= 7`) & 3-branch 3D Overdrive lightning bolt + pooled flash light patuh pada `reduceFlashing`.
- [x] **4.4** Gate Slice 4 LULUS (`build` OK, `export:glb` 9/9 termasuk `amp-dial-3d.glb`, `test` 40/40, `e2e` 1/1, committed `38adc81`).

---

### Slice 5 — QA Lintas Tier (`Low`–`Ultra`), Ekspor Final `.glb` & Release Sync *(SELESAI ✅)*
- [x] **5.1** Verifikasi visual & telemetri di seluruh **4 tier (`Low / Medium / High / Ultra`)** pada `dist/` produksi (`slice5-low.png`, `slice5-medium.png`, `slice5-high.png`, `slice5-ultra.png`):
  - `Low`: sRGB luma `0.1916` | `scale 0.67` | `283 calls` | `132k tris`
  - `Medium`: sRGB luma `0.2077` | `scale 0.85` | `342 calls` | `322k tris`
  - `High`: sRGB luma `0.2099` | `scale 1.00` | `836 calls` | `642k tris`
  - `Ultra`: sRGB luma `0.1930` | `scale 1.00` | `1749 calls` | `912k tris`
  - **0 console errors, 0 shadow warnings, 0 failed network requests.**
- [x] **5.2** Jalankan `npm run export:glb` penuh: seluruh **9/9 `.glb`** up-to-date di `exports/glb/` (`guitar-double-cut`, `guitar-single-cut`, `guitar-v-body`, `guitar-zap`, `bass-guitar`, `drum-kit`, `mic-stand`, `character-kiki`, `amp-dial-3d`).
- [x] **5.3** Jalankan `npm run package:itch` + `npm test` + `npm run test:e2e`:
  - `release/rock-n-goofy-itch.zip`: **`17.10 MB` zipped / `18.37 MB` unzipped** (`≤ 25 MB` ADR-0005), `Manifest OK: 31 assets`, `tsc --noEmit` 0 errors, `three-vendor` `161.9 kB` gzip + app `80.0 kB` gzip.
  - Vitest: **12/12 files, 40/40 unit tests passed** (`4.41s`).
  - Playwright e2e: **1/1 smoke test passed** (`14.9s`).
- [x] **5.4** Perbarui [docs/roadmap.md](docs/roadmap.md), [docs/design/art-bible.md](docs/design/art-bible.md), dan **OVERWRITE `TODO.md`** sebagai ringkasan final siap review user sebelum deploy.

---

## Worksheet (Final Progress & Verification Log)

| Slice | Fokus | Status | File Utama | Bukti Verifikasi | Metrik / Catatan |
|---|---|---|---|---|---|
| **Slice 1** | Anime PBR/Cel, IBL, Shadow, Crowd Fix, Highway Fade-Out | `DONE ✅` | `.gitignore`, `art-bible.md`, `stageEnv.ts`, `renderer.ts`, `post.ts`, `lights.ts`, `stage.ts`, `props.ts`, `crowd.ts`, `highway.ts` | Commit `4ff4e73`; `build` OK, `test` **35/35**, `e2e` **1/1**, visual High/Ultra OK | Luma `0.1900 / 0.1677`, 0 shadow warnings, 0 crowd dots, highway `+4.5°` + 38% fade-out |
| **Slice 2** | Referensi MaPic (`refs/`) + `img2threejs` Instrumen + `GLTFExporter` | `DONE ✅` | `materialKit.ts`, `guitarBuilder.ts`, `bassBuilder.ts`, `drumKitBuilder.ts`, `micBuilder.ts`, `band.ts`, `export-glb.mjs`, `glbExportClient.ts`, `instruments.test.ts` | Commit `c321777`; `build` `1.30s`, `export:glb` **7/7**, `test` **38/38**, `e2e` **1/1** | 7 ref MaPic (0 cr); 7 `.glb` instrumen valid di `exports/glb/`; `drum-kit.glb` 44k verts |
| **Slice 3** | Rambut Anime 12 Gaya, Rigging Eksplosif, Band Poster + Avatar 3D | `DONE ✅` | `characterSpec.ts`, `wardrobe.ts`, `builder.ts`, `animation.ts`, `band.ts`, `director.ts`, `renderer.ts`, `portraitRenderer.ts`, `bandScreen.ts`, `main.css`, `main.ts`, `characters.test.ts` | Commit `f47b30c`; `build` `1.37s`, `export:glb` **8/8**, `test` **39/39**, `e2e` **1/1** | 2 ref MaPic (0 cr); 12 gaya rambut, 0% eye overlap, aksi 4 personel, 4/4 live 3D avatars |
| **Slice 4** | 3D Explosive AMP-TO-11 Widget & Stage VFX Polish | `DONE ✅` | `ampHud3d.ts`, `fx.ts`, `index.html`, `hud.ts`, `main.css`, `main.ts`, `glbExportClient.ts`, `instruments.test.ts` | Commit `38adc81`; `build` `2.18s`, `export:glb` **9/9**, `test` **40/40**, `e2e` **1/1** | 1 ref MaPic (0 cr); knob 0→11 fisik, speaker bass-pump, tabung membara, Overdrive 3D arcs + Blown burst |
| **Slice 5** | Cross-Tier QA (`Low–Ultra`), Final `.glb` Export & Release Sync | `DONE ✅` | `docs/roadmap.md`, `docs/design/art-bible.md`, `TODO.md`, `release/rock-n-goofy-itch.zip`, `exports/glb/*.glb` | `package:itch` OK (`17.10 MB`), `export:glb` **9/9**, 4-tier QA (`luma 0.1916–0.2099`, 0 err/warn), `test` **40/40**, `e2e` **1/1** | Seluruh 5 Slice selesai & siap review akhir user di `http://localhost:5173/` sebelum deploy |

### Ringkasan Akhir Sumber Daya, Deploy & Aset
- **Production Live (Vercel):** https://rock-n-goofy.vercel.app (project `rock-n-goofy`, tim `Lee's projects`, auto-deploy dari `main`)
- **GitHub Remote:** https://github.com/LyKhan77/RocknGoofy (branch `main`)
- **Kredit Genex:** **0 kredit tambahan** dipakai di seluruh Slice 1–5 (sisa saldo tetap **18 cr** utuh).
- **Referensi MaPic (0 cr, di `.gitignore`):** **11 gambar** di `refs/` (`style/` 1, `instruments/` 7, `characters/` 2, `amp/` 1).
- **Ekspor `.glb` Inspeksi (di `.gitignore`):** **9 file `.glb`** di `exports/glb/` — regenerasi kapan saja via `npm run export:glb`.
- **Paket Rilis (di `.gitignore`):** `release/rock-n-goofy-itch.zip` (`17.10 MB` zipped / `18.37 MB` unzipped, batas ≤ 25 MB).
- **Status Git:** Slice 1 (`4ff4e73`), Slice 2 (`c321777`), Slice 3 (`f47b30c`), Slice 4 (`38adc81`), Slice 5 (`11b1168`) seluruhnya ter-commit, ter-push ke `origin/main`, dan live di Vercel. Siap lanjut fitur-fitur baru di sesi berikutnya!
