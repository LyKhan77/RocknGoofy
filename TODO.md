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

### Slice 1 — Fondasi Visual Anime PBR/Cel, Lighting/Shadow, Crowd Cleanup & Highway Repositioning *(SELESAI ✅)*
- [x] **1.1** Tambahkan `refs/` dan `exports/` ke `.gitignore`, lalu perbarui [docs/design/art-bible.md](docs/design/art-bible.md) §1 dengan spesifikasi resmi **Anime Cel-Shaded × Stylized Photorealistic PBR**. *(Verifikasi: `.gitignore` & `docs/design/art-bible.md` terupdate)*
- [x] **1.2** Generate 1 Style Anchor Anime/Manga Stage baru via MaPic MCP (VPN `10.8.0.194`, **0 cr**) ke `refs/style/anime-stage-anchor.png` sebagai patokan lighting & palet. *(Verifikasi: diinspeksi visual — cel-shaded guitarist + mirror-PBR guitar + magenta/cyan/volt rim reflections)*
- [x] **1.3** Upgrade pipeline rendering di `src/render/stageEnv.ts`, `src/render/renderer.ts`, `src/render/post.ts`, `src/venue/lights.ts`, `src/venue/stage.ts`, `src/venue/props.ts`, dan `src/characters/builder.ts`:
  - Aktifkan `THREE.ColorManagement.enabled = true`, single tone mapping **ACES Filmic + Anime color grade** di `PostProcessor` (`renderer.toneMapping = THREE.NoToneMapping`, bloom soft-threshold `0.88`).
  - Tambahkan **IBL `PMREMGenerator` stage studio environment map** (`createStageEnvironmentMap` di `src/render/stageEnv.ts`) ke `venueScene` & `playScene` dengan `environmentIntensity` skalabel per tier.
  - Aktifkan **Directional Shadow Map** (`THREE.PCFShadowMap`, 0 warning `PCFSoftShadowMap`/`GL_INVALID_OPERATION`) bertingkat per `QualityTier` (Off di Low, `512²` di Med, `1024²` di High, `2048²` di Ultra) + `receiveShadow` panggung & `castShadow` hero GLBs + band.
- [x] **1.4** Nonaktifkan **titik lampu bulat mengambang pada crowd** (`this.phones.visible = false`, drawRange `0` di `src/crowd/crowd.ts`) serta pindahkan festival totems ke sisi luar panggung (`|x| >= 13.5`) dengan `MeshStandardMaterial` agar jalur pandang tengah ke panggung & highway 100% bersih.
- [x] **1.5** Reposisi **Guitar Highway** (`src/gameplay/highway.ts` + `playCam` di `src/render/renderer.ts`):
  - Turunkan posisi `y = 0.9`, sudut rebah `+4.5°`, panjang `L = 40` sehingga highway hanya menempati ~42–45% bawah layar dan **~55–58% panggung atas, band, truss, LED wall & amps terbuka lega**.
  - Tambahkan **gradient alpha fade-out halus** pada 38% ujung atas deck, garis lane, beams, dan fret + smooth gem scale-in & sustain tail far-Z clamp (`-36`).
- [x] **1.6** Gate Slice 1 LULUS:
  - `npm run build` OK (`Manifest OK: 31 assets`, `tsc --noEmit` 0 error, `vite build` `1.26s`, `index` `62.44 kB` gzip).
  - `npm test` OK (**11/11 files, 35/35 unit tests passed**).
  - `npm run test:e2e` OK (**1/1 Playwright e2e passed**, `12.1s`, 0 console/network error).
  - Inspeksi visual High & Ultra (`slice1-menu-high.png`, `slice1-play-high.png`, `slice1-play-ultra.png`): centre-weighted sRGB luma **0.1900 (High) / 0.1677 (Ultra)** (target `≥ 0.08`), **0 shadow warnings**, **0 errors**, lalu `TODO.md` di-overwrite penuh.

---

### Slice 2 — Referensi MaPic (`refs/`) + Rebuild Seluruh Alat Musik via `img2threejs` + Ekspor `.glb` Inspeksi *(BERIKUTNYA ⏭️)*
- [ ] **2.1** Generate gambar referensi Anime PBR detail via MaPic MCP (0 cr) ke `refs/instruments/`:
  - `guitar-double-cut.png`, `guitar-single-cut.png`, `guitar-v-body.png`, `guitar-zap.png`
  - `bass-guitar.png`, `drum-kit.png`, `mic-stand.png`
- [ ] **2.2** Terapkan workflow skill **`img2threejs`** (observation → spec → staged build → multi-angle comparison) untuk me-rebuild seluruh alat musik procedural detail:
  - **4 Body Gitar Lead** (`src/instruments/guitarBuilder.ts` + `materialKit.ts`): kontur bevel/chamfer nyata, pickguard berlapis, pickup humbucker/single-coil dengan pole-pieces, bridge & saddles, volume/tone knobs, jack plate, fretboard ber-fretwire, nut, headstock berkontur + 6 tuning pegs, dan 6 senar metalik, menggunakan `MeshPhysicalMaterial` (`clearcoat` + PBR chrome/wood).
  - **Bass Guitar** (`src/instruments/bassBuilder.ts`): bodi offset panjang, 4 senar tebal, split-coil pickup, bridge besar, 4 jumbo tuners.
  - **Drum Kit** (`src/instruments/drumKitBuilder.ts`): kick drum dengan hoop & tension lugs + kick pedal, snare di stand tripod, hi-hat stand + dual cymbals, 2 rack toms + floor tom, crash & ride cymbals di boom stands berkilau PBR.
  - **Mic & Stand** (`src/instruments/micBuilder.ts`): cast-iron round base, boom arm berengsel, klip mic, dan mikrofon dinamis berkisi metalik + kabel melingkar.
- [ ] **2.3** Bangun pipeline ekspor `.glb` otomatis (`scripts/export-glb.mjs` + `"export:glb"` di `package.json`) memakai `GLTFExporter` Three.js untuk mengekspor **seluruh aset procedural** ke `exports/glb/*.glb` (4 gitar, bass, drum kit, mic stand — plus hook untuk karakter & 3D Amp di Slice 3 & 4) agar bisa langsung diinspeksi di Blender / 3D Viewer.
- [ ] **2.4** Gate Slice 2: `npm run export:glb` sukses menghasilkan semua `.glb` valid (dicek di Blender headless / size & mesh count), `npm run build`, `npm test`, `npm run test:e2e`, screenshot close-up instrumen di Gear Shop & panggung, lalu **OVERWRITE `TODO.md`**.

---

### Slice 3 — Karakter Anime (Rambut Rapih & Variasi), Rigging Eksplosif & Band Lineup Poster Konser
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
| **Slice 1** | Anime PBR/Cel, IBL, Shadow, Crowd Fix, Highway Fade-Out | `DONE ✅` | `.gitignore`, `docs/design/art-bible.md`, `src/render/stageEnv.ts`, `renderer.ts`, `post.ts`, `src/venue/lights.ts`, `stage.ts`, `props.ts`, `src/characters/builder.ts`, `src/crowd/crowd.ts`, `src/gameplay/highway.ts` | `npm run build` OK (`1.26s`), `npm test` **35/35**, `npm run test:e2e` **1/1**, visual check `slice1-menu-high.png` / `slice1-play-high.png` / `slice1-play-ultra.png` | Luma sRGB: **0.1900 (High) / 0.1677 (Ultra)**; **0 shadow warnings**, **0 errors**; 0 crowd dots; totems dipindah ke sayap luar (`|x|≥13.5`); highway `+4.5°` + fade-out 38% membuka ~55–58% panggung atas |
| **Slice 2** | Referensi MaPic (`refs/`) + `img2threejs` Instrumen + `GLTFExporter` | `NEXT ⏭️` | `guitarBuilder.ts`, `bassBuilder.ts`, `drumKitBuilder.ts`, `micBuilder.ts`, `export-glb.mjs` | — | Target: 7 referensi MaPic (0 cr) + rebuild detail `img2threejs` + `exports/glb/*.glb` siap inspeksi |
| **Slice 3** | Rambut Anime 12 Gaya, Rigging Eksplosif, Band Poster + Avatar 3D | `PENDING` | `wardrobe.ts`, `builder.ts`, `animation.ts`, `director.ts`, `bandScreen.ts` | — | Target: 0% hair overlap wajah, aksi khas 4 personel, portrait 3D live |
| **Slice 4** | 3D Explosive AMP-TO-11 Widget & Stage VFX Polish | `PENDING` | `ampHud3d.ts`, `hud.ts`, `fx.ts` | — | Target: knob/speaker/tube 3D aktif, Overdrive arcs, Amp Blown burst |
| **Slice 5** | Cross-Tier QA, Final `.glb` Export, Build & Release Sync | `PENDING` | `package.json`, `roadmap.md`, `tests/*` | — | Target: 0 error di semua tier, ZIP ≤ 25 MB, semua `.glb` lolos inspeksi |

### Keputusan & Kendala Aktif
- **Kredit:** 0 kredit Genex baru dipakai (sisa 18 cr utuh); seluruh referensi memakai **MaPic MCP (auto LAN→VPN, 0 cr)**.
- **Runtime vs `.glb`:** Runtime tetap procedural Three.js agar kustomisasi warna/finish/rambut real-time; `npm run export:glb` (Slice 2) mengekspor `.glb` ke `exports/glb/` untuk inspeksi visual di Blender / 3D Viewer.
- **Checkpoint Git:** HEAD berada di `b06c46b` (Phase 8). Perubahan **Slice 1** berada di working tree (belum di-commit, menunggu izin user).
- **Catatan Teknis Slice 1:** Shadow map memakai `THREE.PCFShadowMap` (bukan `PCFSoftShadowMap` yang deprecated di r174+); pada hardware GPU nyata `Ultra` (`2048²`) berjalan mulus, sedangkan di headless CPU SwiftShader hanya lebih lambat saat capture otomatis.
