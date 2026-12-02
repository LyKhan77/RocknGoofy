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
- [x] **2.4** Gate Slice 2 LULUS (`build` OK, `export:glb` 7/7, `test` 38/38, `e2e` 1/1, committed `c321777`).

---

### Slice 3 — Karakter Anime (Rambut Rapih & Variasi), Rigging Eksplosif & Band Lineup Poster Konser *(SELESAI ✅ — Commit `f47b30c`)*
- [x] **3.1** Generate 2 referensi karakter & gaya rambut Anime Cel via MaPic VPN (**0 cr**) ke `refs/characters/`.
- [x] **3.2** Rebuild 12 gaya rambut anime/rock berbasis scalp `(u, v)` + tapered ribbon-loft + hard barrier `enforceFaceClearance` (0% overlap mata/wajah) + Anime Cel ramp & manga ink outline (`characterSpec.ts`, `wardrobe.ts`).
- [x] **3.3** Articulated leg/hip/knee rig (`builder.ts`) + aksi panggung eksplosif unik 4 personel (`animation.ts`, `band.ts`) tersinkron dengan `Director.spotlightRole()`.
- [x] **3.4** Redesign Band Lineup menjadi **Poster / Tiket Konser Manga-Rock** + **Live 3D Anime Avatar Portraits** (`portraitRenderer.ts`, `bandScreen.ts`, `main.css`, `main.ts`).
- [x] **3.5** Gate Slice 3 LULUS (`build` OK, `export:glb` 8/8 termasuk `character-kiki.glb`, `test` 39/39, `e2e` 1/1, committed `f47b30c`).

---

### Slice 4 — 3D Explosive AMP-TO-11 Widget & Stage VFX Polish *(SELESAI ✅)*
- [x] **4.1** Generate referensi 3D Mini Guitar Amp Anime-PBR via MaPic VPN (**0 cr**) ke `refs/amp/amp-to-11-ref.png` (`1665 KB`) dan diinspeksi visual sebelum sculpting.
- [x] **4.2** Bangun **3D Interactive AMP-TO-11 Mesh & Viewport** (`src/render/ampHud3d.ts`, wired di `index.html`, `src/ui/hud.ts`, `src/styles/main.css`, `src/main.ts` — `src/ui/` tetap 100% bebas Three.js):
  - Mini 3D Guitar Amp Head + Speaker Cabinet PBR/Cel (tolex enclosure, brushed chrome corner guards & faceplate, stitched leather top handle, woven metallic grille + 2 bass-pumping 3D woofer cones, 2 glowing glass vacuum tubes, 11-segment LED arc, pilot jewel lamp, dan knurled chrome rotary knob 3D fisik yang berputar `0 → 11`).
  - **Animasi Eksplosif:**
    - *Hot (7–10):* getaran chassis mekanis + tabung menyala magenta-oranye + percikan panas.
    - *Overdrive (≥10):* 3 busur listrik 3D Volt-Yellow & Cyan melompat di sekitar chassis + shockwave ring 3D + glow tabung maksimum (tunduk pada *Reduce Flashing* & *Reduce Shake*).
    - *Amp Blown (0):* kepala amp mental miring terbuka secara fisik + kepulan asap 3D & percikan sekring oranye!
- [x] **4.3** Polish VFX panggung (`src/venue/fx.ts`): tambah *rising stage embers* saat dial `Hot` / `Overdrive` (`dial >= 7`), dan upgrade petir Overdrive menjadi **3-branch 3D lightning assembly** (trunk utama + 2 cabang fork + pooled `PointLight` flash tunduk pada `reduceFlashing`).
- [x] **4.4** Gate Slice 4 LULUS:
  - `npm run export:glb` mengekspor **9/9 `.glb` valid** termasuk `exports/glb/amp-dial-3d.glb` (`194.9 KB`, 34 meshes, 23 mats, 4,165 verts).
  - `npm run build` OK (`2.18s`, 0 error TS, manifest 31 aset OK).
  - `npm test` OK (**12/12 files, 40/40 unit tests passed**, termasuk validasi `buildAmpHudModel` di `tests/unit/instruments.test.ts`).
  - `npm run test:e2e` OK (**1/1 Playwright e2e passed**, `27.3s`).
  - Inspeksi visual `slice4-play-hud.png` (bug CSS `canvas { position: fixed }` ditemukan & diperbaiki!), `slice4-amp-states.png` (`Warm / Overdrive / Amp Blown`), & `slice4-glb-sheet.png` (9/9 `.glb`) — lalu `TODO.md` di-overwrite penuh.

---

### Slice 5 — QA Lintas Tier (`Low`–`Ultra`), Ekspor Final `.glb` & Release Sync *(BERIKUTNYA ⏭️)*
- [ ] **5.1** Verifikasi performa & visual di seluruh 4 tier (`Low / Medium / High / Ultra`) — pastikan shadow map, IBL, outline, highway fade-out, dan 3D Amp skalabel mulus tanpa error di Low/Medium/High/Ultra.
- [ ] **5.2** Jalankan `npm run export:glb` penuh untuk memastikan seluruh 9 `.glb` inspeksi di `exports/glb/` up-to-date.
- [ ] **5.3** Jalankan `npm run package:itch` (manifest check + strict TS + Vite build + itch.io ZIP ≤ 25 MB), seluruh unit test Vitest, dan seluruh Playwright e2e (0 console/network errors).
- [ ] **5.4** Perbarui `docs/roadmap.md`, `docs/design/art-bible.md`, dan **OVERWRITE `TODO.md`** sebagai ringkasan final siap review user sebelum deploy.

---

## Worksheet (Live Progress & Verification Log)

| Slice | Fokus | Status | File Utama | Bukti Verifikasi | Metrik / Catatan |
|---|---|---|---|---|---|
| **Slice 1** | Anime PBR/Cel, IBL, Shadow, Crowd Fix, Highway Fade-Out | `DONE ✅` | `.gitignore`, `art-bible.md`, `stageEnv.ts`, `renderer.ts`, `post.ts`, `lights.ts`, `stage.ts`, `props.ts`, `crowd.ts`, `highway.ts` | Commit `4ff4e73`; `build` OK, `test` **35/35**, `e2e` **1/1**, visual High/Ultra OK | Luma `0.1900 / 0.1677`, 0 shadow warnings, 0 crowd dots, highway `+4.5°` + 38% fade-out |
| **Slice 2** | Referensi MaPic (`refs/`) + `img2threejs` Instrumen + `GLTFExporter` | `DONE ✅` | `materialKit.ts`, `guitarBuilder.ts`, `bassBuilder.ts`, `drumKitBuilder.ts`, `micBuilder.ts`, `band.ts`, `export-glb.mjs`, `glbExportClient.ts`, `instruments.test.ts` | Commit `c321777`; `build` `1.30s`, `export:glb` **7/7**, `test` **38/38**, `e2e` **1/1** | 7 ref MaPic (0 cr); 7 `.glb` instrumen valid di `exports/glb/`; `drum-kit.glb` 44k verts |
| **Slice 3** | Rambut Anime 12 Gaya, Rigging Eksplosif, Band Poster + Avatar 3D | `DONE ✅` | `characterSpec.ts`, `wardrobe.ts`, `builder.ts`, `animation.ts`, `band.ts`, `director.ts`, `renderer.ts`, `portraitRenderer.ts`, `bandScreen.ts`, `main.css`, `main.ts`, `characters.test.ts` | Commit `f47b30c`; `build` `1.37s`, `export:glb` **8/8**, `test` **39/39**, `e2e` **1/1** | 2 ref MaPic (0 cr); 12 gaya rambut, 0% eye overlap, aksi 4 personel, 4/4 live 3D avatars |
| **Slice 4** | 3D Explosive AMP-TO-11 Widget & Stage VFX Polish | `DONE ✅` | `ampHud3d.ts`, `fx.ts`, `index.html`, `hud.ts`, `main.css`, `main.ts`, `glbExportClient.ts`, `instruments.test.ts` | `build` `2.18s`, `export:glb` **9/9** (`amp-dial-3d.glb`), `test` **40/40**, `e2e` **1/1**, visual `slice4-play-hud.png` & `slice4-amp-states.png` | 1 ref MaPic (0 cr); knob 0→11 fisik, speaker bass-pump, tabung membara, Overdrive 3D arcs + shockwave, Blown top-pop + smoke, 3-branch stage lightning + embers |
| **Slice 5** | Cross-Tier QA, Final `.glb` Export, Build & Release Sync | `NEXT ⏭️` | `package.json`, `roadmap.md`, `art-bible.md`, `tests/*` | — | Target: 0 error di semua 4 tier (`Low–Ultra`), ZIP ≤ 25 MB, 9/9 `.glb` & docs sinkron |

### Keputusan & Kendala Aktif
- **Kredit:** 0 kredit Genex baru dipakai (sisa 18 cr utuh); total 11 gambar referensi (1 Style Anchor + 7 Instrumen + 2 Karakter/Rambut + 1 Mini Amp) via **MaPic MCP (VPN `10.8.0.194`, 0 cr)**.
- **Batas Arsitektur:** `src/ui/*` tetap 100% bersih dari Three.js — `PortraitRenderer` & `AmpHud3D` berada di `src/render/`.
- **Checkpoint Git:** HEAD berada di `f47b30c` (Slice 3). Perubahan **Slice 4** berada di working tree (belum di-commit, menunggu izin user).
