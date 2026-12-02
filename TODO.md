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

- **Gaya Utama:** **Anime / Manga Rock Festival** — kombinasi **Anime Cel-Shaded** (karakter & rambut: 2–3 band toon ramp, Fresnel rim-light tajam, *angel-ring* highlight, outline tinta tipis) × **Stylized Photorealistic PBR** (alat musik, amp, truss, prop panggung: `MeshPhysicalMaterial` clearcoat, metalness/roughness terkalibrasi, IBL `PMREM` envMap, shadow map + contact shadows, ACES Filmic color grading).
- **Folder Khusus (masuk `.gitignore`):**
  - `refs/` — gambar referensi gaya Anime PBR/Cel hasil MaPic (`refs/style/`, `refs/instruments/`, `refs/characters/`, `refs/amp/`).
  - `exports/glb/` — ekspor `.glb` seluruh aset procedural (alat musik, karakter/rambut, 3D Amp) untuk inspeksi langsung di Blender / 3D Viewer via `npm run export:glb`.
- **Skill & MCP yang Digunakan:** `MaPic MCP`, `img2threejs`, `genex-threejs-exposure-color-grading`, `genex-threejs-shadow-systems`, `genex-threejs-procedural-animation`, `genex-threejs-procedural-vfx`, `genex-threejs-camera-direction`, `frontend-design`, `genex-threejs-visual-validation`, `Blender 5.2` / `GLTFExporter`.

---

## Task List (5 Vertical Slices)

### Slice 1 — Fondasi Visual Anime PBR/Cel, Lighting/Shadow, Crowd Cleanup & Highway Repositioning *(SELESAI ✅ — Commit `4ff4e73`)*
- [x] **1.1** Tambahkan `refs/` dan `exports/` ke `.gitignore`, lalu perbarui [docs/design/art-bible.md](docs/design/art-bible.md) §1 dengan spesifikasi resmi **Anime Cel-Shaded × Stylized Photorealistic PBR**.
- [x] **1.2** Generate Style Anchor Anime/Manga Stage via MaPic MCP (VPN `10.8.0.194`, **0 cr**) ke `refs/style/anime-stage-anchor.png`.
- [x] **1.3** Upgrade rendering di `src/render/stageEnv.ts`, `renderer.ts`, `post.ts`, `src/venue/lights.ts`, `stage.ts`, `props.ts`, `src/characters/builder.ts` (`ColorManagement`, IBL `PMREM`, `PCFShadowMap` bertingkat per tier, ACES Filmic + Anime grade).
- [x] **1.4** Nonaktifkan titik putih crowd (`this.phones`) & pindahkan festival totems ke sayap luar (`|x| >= 13.5`) dengan `MeshStandardMaterial`.
- [x] **1.5** Reposisi Guitar Highway (`y = 0.9`, `+4.5°`, `L = 40`, gradient alpha fade-out 38%) sehingga ~55–58% panggung atas terbuka lega.
- [x] **1.6** Gate Slice 1 LULUS: `build` OK, `test` 35/35, `test:e2e` 1/1, sRGB luma `0.1900 (High) / 0.1677 (Ultra)`, 0 shadow warnings, committed di `4ff4e73`.

---

### Slice 2 — Referensi MaPic (`refs/`) + Rebuild Seluruh Alat Musik via `img2threejs` + Ekspor `.glb` Inspeksi *(SELESAI ✅)*
- [x] **2.1** Generate 7 gambar referensi Anime PBR detail via MaPic MCP (VPN `10.8.0.194`, **0 cr**) ke `refs/instruments/`:
  - `guitar-double-cut.png` (`1058 KB`), `guitar-single-cut.png` (`968 KB`), `guitar-v-body.png` (`933 KB`), `guitar-zap.png` (`979 KB`)
  - `bass-guitar.png` (`957 KB`), `drum-kit.png` (`1216 KB`), `mic-stand.png` (`854 KB`) — seluruhnya diinspeksi visual sebelum coding.
- [x] **2.2** Terapkan workflow skill **`img2threejs`** (visual analysis → geometry/material rebuild → studio comparison sheet → self-correction) untuk seluruh alat musik procedural:
  - **Material Kit** (`src/instruments/materialKit.ts`): upgrade ke `THREE.MeshPhysicalMaterial` (`clearcoat` lacquer, chrome/gold/black metallic, pearloid/anodized/tortoise pickguard, satin maple, rosewood, crimson lacquer drum shell, hammered lathed B20 bronze/brass cymbal, woven wire-mesh mic grille).
  - **4 Body Gitar Lead** (`src/instruments/guitarBuilder.ts`): `double-cut`, `single-cut`, `v-body`, `zap` dengan `Shape` + multi-segment beveled `ExtrudeGeometry`, normalized planar UVs, pickguard berlapis, dual humbuckers + 12 pole-pieces, tune-o-matic bridge + 6 saddles + stopbar, knurled `LatheGeometry` knobs, toggle switch, 22/24 nickel fretwires, inlays, bone nut, headstock berkontur + 6 tuning pegs (6-inline / 3+3), 6 taut steel strings, dan strap rapi di belakang bodi.
  - **Bass Guitar** (`src/instruments/bassBuilder.ts`): bodi offset 4-senar panjang, full-face pickguard, 3 pickup + oversized pole-pieces, heavy 4-saddle bridge, 4 knurled knobs, 20 fretwires, maple paddle headstock + 4 cloverleaf bass tuners + 4 thick strings.
  - **Drum Kit** (`src/instruments/drumKitBuilder.ts`): 5-piece crimson lacquer shells + wooden kick hoops + chrome counterhoops & tension lugs/rods + kick mic port + spurs + kick pedal + double tom mount + 3 braced tripod boom stands + hi-hat stand + 5 animated lathed hammered brass cymbals (wired ke `src/characters/band.ts`, menghapus 111 baris primitif lama).
  - **Mic & Stand** (`src/instruments/micBuilder.ts`): stepped cast-iron round base (`LatheGeometry`), telescoping chrome shaft + ribbed clutch, T-bar swivel boom joint + counterweight, mic clip, tapered gunmetal mic body, wire-mesh spherical grille + chrome ring, dan helical XLR cable (`TubeGeometry`).
- [x] **2.3** Pipeline ekspor `.glb` otomatis (`scripts/export-glb.mjs`, `scripts/glbExportClient.ts`, `"export:glb"` di `package.json`) memakai Three.js `GLTFExporter` berhasil mengekspor **7 `.glb` valid** ke `exports/glb/`:
  - `guitar-double-cut.glb` (`670.1 KB`, 11 meshes, 19,953 verts)
  - `guitar-single-cut.glb` (`1046.7 KB`, 12 meshes, 23,325 verts)
  - `guitar-v-body.glb` (`311.6 KB`, 12 meshes, 9,285 verts)
  - `guitar-zap.glb` (`313.8 KB`, 12 meshes, 9,357 verts)
  - `bass-guitar.glb` (`725.9 KB`, 10 meshes, 22,605 verts)
  - `drum-kit.glb` (`1511.1 KB`, 11 meshes, 44,008 verts — dipangkas 52% saat self-correction)
  - `mic-stand.glb` (`317.2 KB`, 5 meshes, 9,481 verts)
- [x] **2.4** Gate Slice 2 LULUS:
  - `npm run build` OK (`1.30s`, `tsc --noEmit` 0 error, `Manifest OK: 31 assets`).
  - `npm run export:glb` OK (7/7 `.glb` header glTF v2 valid + studio inspection sheet `slice2-instruments-sheet.png` diverifikasi visual).
  - `npm test` OK (**12/12 files, 38/38 unit tests passed**, termasuk 3 tes baru di `tests/unit/instruments.test.ts`).
  - `npm run test:e2e` OK (**1/1 Playwright e2e passed**, `14.1s`) + capture in-game Gear Shop & panggung (`slice2-gear-closeup.png`, `slice2-stage-instruments.png`, 0 errors), lalu `TODO.md` di-overwrite penuh.

---

### Slice 3 — Karakter Anime (Rambut Rapih & Variasi), Rigging Eksplosif & Band Lineup Poster Konser *(BERIKUTNYA ⏭️)*
- [ ] **3.1** Generate referensi karakter & variasi rambut Anime Cel-Shaded via MaPic (0 cr) ke `refs/characters/`.
- [ ] **3.2** Perbaiki & tingkatkan sistem **Rambut & Wajah Anime** (`src/characters/wardrobe.ts`, `characterSpec.ts`) mengikuti kontrak rambut `img2threejs`:
  - Root binding ke koordinat scalp `(u, v)` dengan clearance dahi/wajah tegas → **0% rambut menembus atau menutupi mata/wajah**.
  - Upgrade shading karakter ke **Anime Cel-Shaded** (toon gradient + Fresnel rim-light + outline tinta tipis + ekspresi wajah anime ekspresif).
  - Tambah variasi gaya rambut dari 6 → **12 gaya anime/rock** (misalnya: *Spiky Shonen*, *Twin-Tails*, *Wolf-Cut*, *Pompadour*, *Visual-Kei Swept*, *High Ponytail*, *Mohawk*, *Long Metal*, *Afro*, *Bob*, *Undercut Flame*, *Bald + Beard*).
- [ ] **3.3** Upgrade **Rigging & Animasi Band Eksplosif** (`src/characters/builder.ts`, `animation.ts`, `band.ts`, `src/render/director.ts`) menggunakan `genex-threejs-procedural-animation` + `genex-threejs-camera-direction`:
  - Tambah artikulasi rig: **pelvis root** (untuk jongkok/lompat), **spine/torso twist**, **lutut/kaki power-stance**, dan **pergelangan tangan**.
  - Tambah **Unique Performance Action Scenes** per personel yang dipicu oleh momen lagu (combo tinggi, Overdrive, miss, solo):
    - *Kiki (Guitarist):* Power-Slide / Kneel Solo, 360° Windmill Strum, Overdrive Jump-Split + Lightning Pose, Amp-Shock Recoil.
    - *Vocalist:* Mic-Stand Lean-Back Scream, Stage-Edge Crowd Point, Jump Kick.
    - *Bassist:* Low-Stance Groove Bounce, Neck-Swing Accent.
    - *Drummer:* Double-Stick Overhead Cymbal Crash, Rapid Double-Kick Fill.
  - Sinkronkan cut kamera `Director` untuk menyorot aksi unik tiap personel saat momen puncak.
- [ ] **3.4** Redesign **Halaman Band Lineup** (`src/ui/bandScreen.ts`, `src/styles/main.css`) menggunakan `frontend-design`:
  - Ubah kartu personel menjadi **Poster / Tiket Konser Manga-Rock** (bingkai gig-poster miring, nomor tur, stempel role band, sobekan/barcode tiket, tipografi Neobrutalist).
  - Tambah **Avatar Portrait 3D Wajah Live** di setiap kartu (render offscreen portrait snapshot 256×256 langsung dari mesh 3D karakter tiap kali re-roll atau diedit di Character Creator).
- [ ] **3.5** Ekspor karakter Kiki + variasi rambut ke `exports/glb/character-kiki.glb` untuk inspeksi, jalankan unit test determinisme + `npm run build` + `npm run test:e2e`, verifikasi screenshot Band Lineup + Character Creator + aksi band panggung, lalu **OVERWRITE `TODO.md`**.

---

### Slice 4 — 3D Explosive AMP-TO-11 Widget & Stage VFX Polish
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
| **Slice 2** | Referensi MaPic (`refs/`) + `img2threejs` Instrumen + `GLTFExporter` | `DONE ✅` | `materialKit.ts`, `guitarBuilder.ts`, `bassBuilder.ts`, `drumKitBuilder.ts`, `micBuilder.ts`, `band.ts`, `scripts/export-glb.mjs`, `scripts/glbExportClient.ts`, `tests/unit/instruments.test.ts` | `build` `1.30s`, `export:glb` **7/7 `.glb`**, `test` **38/38**, `e2e` **1/1**, visual `slice2-instruments-sheet.png` + Gear Shop + Stage | 7 ref MaPic (0 cr); 7 `.glb` siap inspeksi di `exports/glb/`; `drum-kit.glb` dioptimasi ke 44k verts (`1.51 MB`); 0 console/runtime errors |
| **Slice 3** | Rambut Anime 12 Gaya, Rigging Eksplosif, Band Poster + Avatar 3D | `NEXT ⏭️` | `wardrobe.ts`, `characterSpec.ts`, `builder.ts`, `animation.ts`, `director.ts`, `bandScreen.ts` | — | Target: 0% hair overlap wajah, 12 gaya rambut, aksi khas 4 personel, portrait 3D live + `character-kiki.glb` |
| **Slice 4** | 3D Explosive AMP-TO-11 Widget & Stage VFX Polish | `PENDING` | `ampHud3d.ts`, `hud.ts`, `fx.ts` | — | Target: knob/speaker/tube 3D aktif, Overdrive arcs, Amp Blown burst + `amp-dial-3d.glb` |
| **Slice 5** | Cross-Tier QA, Final `.glb` Export, Build & Release Sync | `PENDING` | `package.json`, `roadmap.md`, `tests/*` | — | Target: 0 error di semua tier, ZIP ≤ 25 MB, semua `.glb` lolos inspeksi |

### Keputusan & Kendala Aktif
- **Kredit:** 0 kredit Genex baru dipakai (sisa 18 cr utuh); 8 gambar referensi (1 Style Anchor + 7 Instrumen) via **MaPic MCP (VPN `10.8.0.194`, 0 cr)**.
- **Runtime vs `.glb`:** Runtime tetap procedural Three.js agar kustomisasi warna/finish/hardware/pickguard real-time; `npm run export:glb` menghasilkan 7 file `.glb` lengkap di `exports/glb/` (termasuk CanvasTextures ter-embed) tanpa membebani bundle produksi `dist/`.
- **Checkpoint Git:** HEAD berada di `4ff4e73` (Slice 1). Perubahan **Slice 2** berada di working tree (belum di-commit, menunggu izin user).
