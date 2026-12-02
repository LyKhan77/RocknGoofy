# TODO.md — Rock-n-Goofy Post-Review Visual & Gameplay Refinement Plan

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
  - `refs/` — gambar referensi gaya Anime PBR/Cel hasil MaPic (`refs/style/`, `refs/instruments/`, `refs/characters/`, `refs/amp/`).
  - `exports/glb/` — ekspor `.glb` seluruh aset procedural (alat musik, karakter/rambut, 3D Amp) untuk inspeksi langsung di Blender / 3D Viewer via `npm run export:glb`.
- **Skill & MCP yang Digunakan:** `MaPic MCP`, `img2threejs`, `genex-threejs-exposure-color-grading`, `genex-threejs-shadow-systems`, `genex-threejs-procedural-animation`, `genex-threejs-procedural-vfx`, `genex-threejs-camera-direction`, `frontend-design`, `genex-threejs-visual-validation`, `Blender 5.2` / `GLTFExporter`.

---

## Task List (5 Vertical Slices)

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
- [x] **2.4** Gate Slice 2 LULUS (`build` OK, `export:glb` 7/7, `test` 38/38, `e2e` 1/1, visual sheet & in-game OK, committed `c321777`).

---

### Slice 3 — Karakter Anime (Rambut Rapih & Variasi), Rigging Eksplosif & Band Lineup Poster Konser *(SELESAI ✅)*
- [x] **3.1** Generate 2 referensi karakter & gaya rambut Anime Cel-Shaded via MaPic VPN (**0 cr**) ke `refs/characters/`:
  - `anime-band-hairstyles.png` (`1349 KB`) & `anime-guitarist-kiki.png` (`1076 KB`) — diinspeksi visual sebelum implementasi.
- [x] **3.2** Perbaiki & tingkatkan sistem **Rambut & Wajah Anime** (`src/characters/wardrobe.ts`, `src/characters/characterSpec.ts`) mengikuti kontrak rambut `img2threejs`:
  - Seluruh 12 gaya rambut dibangun dari `createScalpCapGeometry` + `createTaperedLock` (parallel-transport ribbon-loft) berbasis koordinat scalp `(u, v)` + hard barrier `enforceFaceClearance` → **0% rambut menembus atau menutupi mata/wajah** (terbukti via unit test matematis & screenshot).
  - Upgrade shading ke **Anime Cel-Shaded** (4-band toon ramp, normal-extruded `BackSide` manga ink outline via `createAnimeOutlineMesh` untuk hero band, dan wajah anime ekspresif dengan gradient iris + twin specular catchlights).
  - Ekspansi gaya rambut dari 6 → **12 gaya anime/rock**: *Spiky Shonen*, *Twin-Tails*, *Wolf-Cut*, *Pompadour*, *Visual-Kei*, *High Ponytail*, *Mohawk*, *Long Metal*, *Rock Afro*, *Anime Bob*, *Undercut Flame*, *Bald + Beard* (6 ID lama tetap utuh untuk kompatibilitas save).
- [x] **3.3** Upgrade **Rigging & Animasi Band Eksplosif** (`src/characters/builder.ts`, `animation.ts`, `band.ts`, `src/render/director.ts`, `src/render/renderer.ts`):
  - Tambah artikulasi rig penuh: **pelvis root**, **artikulasi pinggul + lutut (`legs: [LegJoint, LegJoint]`)**, **torso spine twist/lean**, **lengan + cuff**.
  - Tambah **Unique Performance Action Scenes** untuk seluruh 4 personel dipicu oleh combo milestone (tiap 15), Overdrive (`fx:pyro`), miss recoil, dan choreo interval:
    - *Kiki (Guitarist):* `kneelSolo` (Power-Slide), `windmill` (360° strum + hop), `overdrive` (Jump-Split + Guitar Lift), `flinch` (Amp-Shock Recoil).
    - *Vocalist:* `micLean` (Lean-Back Scream), `crowdPoint` (Stage-Edge Lunge), `jumpKick` (Aerial Rock Kick).
    - *Bassist:* `lowGroove` (Wide Knee-Bent Bounce), `neckSwing` (High Headstock Swing).
    - *Drummer:* `doubleCrash` (Overhead Twin Cymbal Crash), `rapidFill` (Turbo Snare/Tom Roll + Double-Kick).
  - Sinkronkan cut kamera `Director.spotlightRole()` lewat `BandRig.setSpotlightListener()`.
- [x] **3.4** Redesign **Halaman Band Lineup** (`src/render/portraitRenderer.ts`, `src/ui/bandScreen.ts`, `src/styles/main.css`, `src/main.ts`):
  - Ubah 4 kartu personel menjadi **Poster / Tiket Konser Manga-Rock** (bingkai miring dinamis, badge role `LEAD GUITAR / VOCALS / BASS / DRUMS`, nomor `ACT #01–#04`, grid trait `HAIR / BODY / GEAR / VIBE`, garis sobek stub tiket + barcode + `PASS #SEED`).
  - Tambah **Live 3D Anime Avatar Portrait (`256×256`)** di setiap kartu yang dirender offscreen via `PortraitRenderer` (`src/render/` menjaga `src/ui/` 100% bersih dari Three.js) dan otomatis diperbarui tiap Re-roll atau edit Character Creator.
- [x] **3.5** Gate Slice 3 LULUS:
  - `npm run export:glb` mengekspor **8/8 `.glb`** termasuk `exports/glb/character-kiki.glb` (`1053.6 KB`, 36 meshes, 20 mats, 33,358 verts).
  - `npm run build` OK (`1.37s`, 0 error TS, manifest 31 aset OK).
  - `npm test` OK (**12/12 files, 39/39 unit tests passed**, termasuk validasi 12 gaya rambut + 0% frontal eye-box overlap).
  - `npm run test:e2e` OK (**1/1 Playwright e2e passed**, `14.4s`).
  - Inspeksi visual `slice3-band-posters.png` (`4/4` live 3D avatars), `slice3-creator-spiky.png`, `slice3-creator-twintails.png` (`12/12` hair buttons, 0% overlap), `slice3-glb-sheet.png` — lalu `TODO.md` di-overwrite penuh.

---

### Slice 4 — 3D Explosive AMP-TO-11 Widget & Stage VFX Polish *(BERIKUTNYA ⏭️)*
- [ ] **4.1** Generate referensi 3D Mini Guitar Amp Anime-PBR via MaPic (0 cr) ke `refs/amp/amp-to-11-ref.png`.
- [ ] **4.2** Bangun **3D Interactive AMP-TO-11 Mesh & Viewport** (`src/render/ampHud3d.ts` — menjaga batas modul `src/ui/` tetap bersih):
  - Mini 3D Guitar Amp Head + Cabinet PBR/Cel di sudut kiri bawah (menggantikan SVG datar), lengkap dengan knob fisik 3D berputar `0 → 11`, speaker cone/grille yang memompa fisik mengikuti kick/bass, dan 2 tabung vakum kaca yang membara sesuai zona (`Cold → Warm → Hot → Overdrive`).
  - **Animasi Eksplosif:**
    - *Hot (7–10):* getaran chassis mekanis + tabung menyala terang + percikan kecil.
    - *Overdrive (≥10):* busur listrik 3D Volt-Yellow melompat di sekitar chassis + shockwave ring + glow intens (tunduk pada *Reduce Flashing*).
    - *Amp Blown (0):* tutup chassis amp mental miring + ledakan asap 3D & percikan sekring oranye!
- [ ] **4.3** Polish VFX panggung (`src/venue/fx.ts`, `genex-threejs-procedural-vfx`): tambah *embers*/spark udara halus saat panas, sorotan petir Overdrive lebih berdimensi (multi-branch bolt + flash light terkalibrasi WCAG ≤3Hz).
- [ ] **4.4** Ekspor `exports/glb/amp-dial-3d.glb`, jalankan build + test + screenshot semua state Amp (Warm, Overdrive, Blown), lalu **OVERWRITE `TODO.md`**.

---

### Slice 5 — QA Lintas Tier (`Low`–`Ultra`), Ekspor Final `.glb` & Release Sync
- [ ] **5.1** Verifikasi performa & visual di seluruh 4 tier (`Low / Medium / High / Ultra`) — pastikan shadow map, IBL, outline, dan 3D Amp skalabel mulus tanpa drop di Low/Medium.
- [ ] **5.2** Jalankan `npm run export:glb` penuh untuk memastikan seluruh `.glb` inspeksi di `exports/glb/` up-to-date.
- [ ] **5.3** Jalankan `npm run package:itch` (manifest check + strict TS + Vite build + itch.io ZIP ≤ 25 MB), seluruh unit test Vitest, dan seluruh Playwright e2e (0 console/network errors).
- [ ] **5.4** Perbarui `docs/roadmap.md`, `docs/design/art-bible.md`, dan **OVERWRITE `TODO.md`** sebagai ringkasan final siap review user sebelum deploy.

---

## Worksheet (Live Progress & Verification Log)

| Slice | Fokus | Status | File Utama | Bukti Verifikasi | Metrik / Catatan |
|---|---|---|---|---|---|
| **Slice 1** | Anime PBR/Cel, IBL, Shadow, Crowd Fix, Highway Fade-Out | `DONE ✅` | `.gitignore`, `art-bible.md`, `stageEnv.ts`, `renderer.ts`, `post.ts`, `lights.ts`, `stage.ts`, `props.ts`, `crowd.ts`, `highway.ts` | Commit `4ff4e73`; `build` OK, `test` **35/35**, `e2e` **1/1**, visual High/Ultra OK | Luma `0.1900 / 0.1677`, 0 shadow warnings, 0 crowd dots, highway `+4.5°` + 38% fade-out |
| **Slice 2** | Referensi MaPic (`refs/`) + `img2threejs` Instrumen + `GLTFExporter` | `DONE ✅` | `materialKit.ts`, `guitarBuilder.ts`, `bassBuilder.ts`, `drumKitBuilder.ts`, `micBuilder.ts`, `band.ts`, `export-glb.mjs`, `glbExportClient.ts`, `instruments.test.ts` | Commit `c321777`; `build` `1.30s`, `export:glb` **7/7**, `test` **38/38**, `e2e` **1/1** | 7 ref MaPic (0 cr); 7 `.glb` instrumen valid di `exports/glb/`; `drum-kit.glb` 44k verts |
| **Slice 3** | Rambut Anime 12 Gaya, Rigging Eksplosif, Band Poster + Avatar 3D | `DONE ✅` | `characterSpec.ts`, `wardrobe.ts`, `builder.ts`, `animation.ts`, `band.ts`, `director.ts`, `renderer.ts`, `portraitRenderer.ts`, `bandScreen.ts`, `main.css`, `main.ts`, `characters.test.ts` | `build` `1.37s`, `export:glb` **8/8** (`character-kiki.glb`), `test` **39/39**, `e2e` **1/1**, visual Band Posters & Creator OK | 2 ref MaPic (0 cr); **12 gaya rambut**, **0% eye overlap**, articulated legs + aksi khas 4 personel, **4/4 live 3D avatars**, 0 console errors |
| **Slice 4** | 3D Explosive AMP-TO-11 Widget & Stage VFX Polish | `NEXT ⏭️` | `ampHud3d.ts`, `hud.ts`, `fx.ts` | — | Target: knob/speaker/tube 3D aktif, Overdrive arcs, Amp Blown burst + `amp-dial-3d.glb` |
| **Slice 5** | Cross-Tier QA, Final `.glb` Export, Build & Release Sync | `PENDING` | `package.json`, `roadmap.md`, `tests/*` | — | Target: 0 error di semua tier, ZIP ≤ 25 MB, semua `.glb` lolos inspeksi |

### Keputusan & Kendala Aktif
- **Kredit:** 0 kredit Genex baru dipakai (sisa 18 cr utuh); total 10 gambar referensi (1 Style Anchor + 7 Instrumen + 2 Karakter/Rambut) via **MaPic MCP (VPN `10.8.0.194`, 0 cr)**.
- **Batas Arsitektur:** `src/ui/*` tetap 100% bersih dari Three.js — `PortraitRenderer` berada di `src/render/portraitRenderer.ts` dan diinjeksi via data URL dari `src/main.ts`.
- **Checkpoint Git:** HEAD berada di `c321777` (Slice 2). Perubahan **Slice 3** berada di working tree (belum di-commit, menunggu izin user).
