# Roadmap

Urutan: **fondasi dulu**, lalu fitur dalam irisan vertikal. Game harus tetap jalan di akhir setiap fase.

| Fase | Fokus | Hasil utama |
|---|---|---|
| 0 | Baseline dan persiapan | Harness profiling, angka baseline, `package.json` |
| 1 | Refactor bertahap | Vite + TS, modul per domain, event bus, test |
| 2 | Sistem kualitas adaptif | `QualityProfile`, `GpuProbe`, `FrameGovernor`, `applyQuality` |
| 3 | Karakter | `CharacterSpec`, wardrobe, Band Lineup, Character Creator, crowd tier |
| 4 | Instrumen dan progresi | `GuitarSpec`, `NeckSkin`, Gear, Picks |
| 5 | Meter dan UI | Amp-to-11 Dial, HUD baru, layar, aksesibilitas |
| 6 | Audio dan konten | Lagu, stem, SFX, announcer, chart, stem mute, Custom Song |
| 7 | Environment | Prop Genex, LED content, pyro, `VenueSpec` |
| 8 | Polish dan publish | Kalibrasi, tutorial, perf pass, QA, rilis |

## Phase 0: Baseline dan persiapan

- Tambah `?debug=perf` ke prototipe (fps, p95, `renderer.info`).
- Ukur di minimal dua perangkat berbeda kelas dan simpan di `docs/tech/baseline.md`.
- Ambil screenshot baseline untuk pembanding visual saat upgrade three.
- Verifikasi Genex (`doctor`), saldo kredit, dan lisensi output.
- Buat style anchor dan satu turnaround sheet percobaan.

**Status (2026-12-02):** overlay `?debug=perf` selesai. Baseline mesin A dan screenshot ada di [tech/baseline.md](tech/baseline.md). Genex terverifikasi (12/12 lane aktif, saldo awal 158 → 123 kredit setelah prop pertama), Blender 5.2.0 LTS terverifikasi headless, dan sumber aset dikunci: gambar via MaPic LAN ([ADR-0010](adr/0010-images-via-mapic.md)), prop 3D via Genex `model` ([ADR-0009](adr/0009-props-via-genex-model.md)), audio via Genex ([ADR-0008](adr/0008-ai-asset-sources.md)), stem-mute offline via Demucs ([ADR-0011](adr/0011-stem-mute-offline-split.md)). Interpretasi animasi pivot rig dikonfirmasi ([ADR-0006](adr/0006-animation.md)). **Uji pipeline aset pertama selesai dan lolos QC:** [style-anchor-v1.png](art/style-anchor-v1.png) (0 cr) → `prop.amp-stack` (35 cr, 3.790 tri, Draco) di `public/assets/models/amp-stack.glb`. Sisa Phase 0: baseline perangkat low-end & Quality LOW (di perangkat target), serta ukur biaya nyata `music`/`voice` saat masuk Phase 6.

**Exit:** angka baseline tercatat, budget Phase 2 divalidasi atau direvisi, kredit dan lisensi terverifikasi.

## Phase 1: Refactor bertahap

1. Tooling Vite + TS. Isi `index.html` dipindah apa adanya dan tampil identik.
2. Ekstrak modul murni (`config`, `Synth`, `Analyzer`, judgement) dengan Vitest.
3. Pecah `World` menjadi venue, crowd, lights, dan post.
4. Ganti `G` dengan event bus dan store bertipe.
5. Playwright smoke test.

**Exit:** paritas fitur dan visual terhadap baseline, tidak ada global mutable, test hijau, `npm run build` menghasilkan `dist/` yang berjalan.

**Status (2026-12-02):** selesai. `index.html` single-file sudah dimigrasi penuh ke Vite + TypeScript `strict` + `three` npm (`0.174`), dipecah ke modul domain (`core/`, `audio/`, `gameplay/`, `input/`, `render/`, `venue/`, `crowd/`, `characters/`, `ui/`), tanpa global mutable `G`, aturan dependensi terverifikasi, 10 unit test Vitest + 1 smoke test Playwright hijau (0 console error), paritas visual Menu & Play terverifikasi terhadap `docs/tech/baseline/*.png`.

## Phase 2: Sistem kualitas adaptif

Implementasi sesuai [graphics-scalability](tech/graphics-scalability.md): empat tier, Auto, DRS, ganti tier tanpa reload, perbaikan `Post.rt`.

**Exit:** target fps tercapai di perangkat baseline per tier, perpindahan tier tanpa artefak visual di tengah lagu.

**Status (2026-12-02):** implementasi selesai (`QualityProfile`, `GpuProbe`, `FrameGovernor`, `applyQuality` live tanpa reload di seluruh sistem visual, perbaikan `Post.rt` dengan DPR × renderScale + MSAA, throttle upload buffer, pause saat `visibilitychange`, UI selector Auto/Low/Medium/High/Ultra, dan `?debug=perf` menampilkan tier & render scale). Teruji: 15 unit test Vitest + Playwright e2e ganti tier live tanpa reload (0 console error; beban geometri terukur turun dari 536k tri di Ultra → 388k di High → 187k di Medium → 55k di Low). Validasi fps akhir di perangkat low-end fisik (Intel UHD 620 / Iris Xe) tetap dilakukan saat pemilik proyek menguji di perangkat target.

## Phase 3: Karakter

Rig dasar per tipe badan lewat `img2threejs`, wardrobe, builder `CharacterSpec`, seed dan aturan kontras lineup, layar Band Lineup, Character Creator, crowd tier A dan B, animasi procedural berlapis.

**Exit:** Kiki Voltage dan tiga personel random tampil di panggung, lineup reproducible dari seed, test determinisme hijau.

**Status (2026-12-02):** selesai. Turnaround sheet Kiki Voltage tersimpan di [art/kiki-turnaround-v1.png](art/kiki-turnaround-v1.png) (0 kredit via MaPic). Implementasi: `src/core/rng.ts`, `CharacterSpec` berversi (`characterSpec.ts`), generator lineup deterministik dengan aturan kontras 4 tipe badan berbeda (`lineup.ts`), wardrobe bersama (6 rambut, 6 outfit, 5 ekspresi, 3 aksesori, toon shading 3-band), rig parametrik pivot (`builder.ts`), animasi procedural berlapis + `AnimationMixer` klip intro Gitaris (`animation.ts`, ADR-0006), Crowd Tier A & B dengan variasi 5 tipe badan (`crowd.ts`), serta layar **Band Lineup** (tampil pada run pertama & dari menu) dan **Character Creator** dengan preview 3D langsung (`bandScreen.ts`). Terverifikasi: 19 unit test Vitest + Playwright e2e (0 console error) + cek visual Character Creator.

## Phase 4: Instrumen dan progresi

`GuitarSpec` builder (4 body × 6 finish), `NeckSkin`, material kit, Gear, Picks, profil berversi dengan export/import.

**Exit:** kustomisasi tersimpan dan terbaca ulang, migrasi profil teruji.

**Status (2026-12-02):** selesai. Implementasi: `GuitarSpec` (4 body `double-cut`/`single-cut`/`v-body`/`zap` × 6 finish `solid`/`matte`/`burst`/`sparkle`/`pearl`/`gold-top` × 3 hardware × 4 pickguard) & `NeckSkin` (4 permukaan fretboard `rosewood`/`maple`/`carbon`/`neon` × 4 inlay `dot`/`block`/`bolt`/`skull` × 3 preset warna lane termasuk Okabe-Ito + `fretGlow`) di `src/instruments/guitarSpec.ts`, `materialKit.ts`, `guitarBuilder.ts`; katalog gear & imbalan Picks di `src/profile/catalog.ts`; profil berversi `schemaVersion: 2` dengan migrasi v1/legacy, validasi ketat, dan JSON export/import di `src/profile/profileStore.ts`; serta layar **Gear & Picks** (`src/ui/gearScreen.ts`) dengan preview 3D langsung (gitar pada Kiki & NeckSkin pada highway). Terverifikasi: `npm run build` bersih, 24 unit test Vitest + Playwright e2e (unlock Picks, NeckSkin, export/import profil, 0 console error) + cek visual 3 screenshot.

## Phase 5: Meter dan UI

Amp-to-11 Dial, tangga energi crowd, Overdrive, HUD baru, layar sesuai spec, peringatan fotosensitivitas, toggle aksesibilitas, bentuk gem per lane.

**Exit:** meter terbaca jelas pada semua tier, "Kurangi kedipan" membatasi semua efek kedip.

**Status (2026-12-02):** selesai. Implementasi: logika `Amp-to-11 Dial` (0–11, hysteresis Overdrive masuk ≥10 / keluar <9, multiplier ganda saat Overdrive, fail Amp Blown pada 0), tangga energi crowd 5 tahap (`1 Bosan` → `5 Serbu Panggung` dengan crowd-surf Tier A di tahap 4 & serbu barikade di tahap 5), serta `FlashRateLimiter` WCAG 2.3.1 (≤3 kedipan/detik) di `src/gameplay/dial.ts`; kamus i18n EN/ID (`src/core/i18n.ts`); 5 bentuk gem unik per lane (`● ▲ ■ ◆ ★`) di `src/gameplay/highway.ts` & keycaps HUD; efek 3D petir Overdrive Volt-Yellow & asap/percikan Amp Meledak (`src/venue/fx.ts`); UI/HUD bergaya **Thrash Neobrutalism × Amp Panel Metal** dengan font self-hosted OFL **Anton** & **Barlow** (`src/ui/tokens.css`, `src/styles/main.css`), jarum analog SVG Amp-to-11, equalizer metal beranimasi, subtitle announcer, kartu Pause, layar peringatan fotosensitivitas run pertama, serta toggle aksesibilitas (`Reduce Flashing`, `Reduce Shake`, `Subtitles`, `Lang EN/ID`). Terverifikasi: `npm run build` bersih, 29 unit test Vitest + Playwright e2e (termasuk hit-test anti click-trap & 0 console error) + cek visual 5 screenshot.

## Phase 6: Audio dan konten

Lagu original dengan stem, SFX, announcer, chart tulis tangan, stem mute, Custom Song berlabel.

**Exit:** satu lagu lengkap dapat dimainkan dari awal sampai hasil.

**Status (2026-12-02):** selesai. Lagu original **Voltage Overload** (2:15, 148 BPM) + 8 SFX inti + 16 baris announcer festival (`Charlie`) dihasilkan via ElevenLabs Starter offline (`1.799` kredit ElevenLabs, `0` kredit Genex), lalu lagu dipisah offline memakai **Demucs `htdemucs_6s`** ([ADR-0011](adr/0011-stem-mute-offline-split.md)) menjadi `backing.ogg` & `guitar.ogg` (sinkron 135,0298 dtk, drift 0 ms, normalisasi loudness OGG/Vorbis). Chart deterministik tulis-tangan (`Easy 260 / Medium 525 / Hard 620` notes) tersimpan di `public/assets/songs/voltage-overload/chart.json`. Engine audio (`src/audio/context.ts`, `songCatalog.ts`, `session.ts`) mendukung playback dual-stem sinkron, **stem gitar mute saat miss** + SFX gesekan salah, limiter master, announcer ducking `-4 dB`, slider volume Music/SFX/Voice tersimpan di profil, serta **Custom Song** berlabel eksplisit `AUTO-GENERATED CHART · LOCAL ONLY`. Terverifikasi: `npm run build`, 31 unit test Vitest + Playwright e2e memutar lagu *Voltage Overload* dual-stem tanpa console error.

## Phase 7: Environment

6–8 prop hasil generator 3D lewat gate QC, konten LED, pyro dan konfeti, `VenueSpec`.

**Exit:** semua aset lolos QC dan tercatat di manifest, budget tier terpenuhi.

**Status (2026-12-02):** selesai. 4 prop hero Genex 3D (`amp-stack.glb` 3.790 tri, `speaker-tower.glb` 3.754 tri, `pyro-canister.glb` 3.704 tri, `road-case.glb` 3.748 tri — semua lolos QC Blender 5.2 dengan 0 hole/non-manifold dan kompresi Draco; total saldo Genex terpakai 140 cr, sisa 18 cr) + 3 tipe prop festival procedural bergaya Art Bible (`monitor-wedge`, `confetti-cannon`, `banner-pole`) dibungkus dalam `FESTIVAL_VENUE_SPEC` (`src/venue/venueSpec.ts`) dan dimuat lewat `GLTFLoader` + `DRACOLoader` self-hosted offline (`public/draco/`, `src/venue/props.ts`) dengan gating otomatis per `QualityTier`. Konten LED wall dinamis terhubung ke 5 tahap energi crowd (`src/venue/stage.ts`), semburan pyro Overdrive berkala terikat ke koordinat `pyroNozzles` + konfeti dari `confettiCannons` (`src/venue/fx.ts`). Seluruh 31 aset di `public/assets/` tercatat lengkap dengan provenance & status QC di `public/assets/manifest.json` dan tervalidasi otomatis saat `npm run build` (`scripts/validate-manifest.mjs`). Terverifikasi: build + manifest check + 33 unit test Vitest + Playwright e2e + cek visual panggung High tier (0 console/HTTP error).

## Phase 8: Polish dan publish

Wizard kalibrasi, tutorial, perf pass, QA dua perangkat, credits dan disclosure AI, build rilis ke itch.io dan Vercel Hobby.

**Exit:** build rilis stabil di perangkat target dan semua exit criteria sebelumnya terpenuhi.

**Status (2026-12-02):** selesai (siap rilis). Implementasi: **Wizard Kalibrasi Latency** metronom 120 BPM 8-tap dengan trimmed median & kompensasi tanda otomatis (`src/audio/calibration.ts`, `src/ui/calibrationScreen.ts`); **Tutorial Interaktif** 24 detik mencakup 5 lane/bentuk gem, sustain hold, dan Amp-to-11 Overdrive (`src/gameplay/tutorial.ts`); **Layar Credits & AI Disclosure** yang membaca langsung `public/assets/manifest.json` (`src/ui/creditsScreen.ts`); seluruh path aset & Draco dikonversi ke jalur relatif (`./assets/...`, `./draco/`) agar portabel di subpath itch.io maupun root domain Vercel Hobby; code-splitting bundle (`three-vendor` terpisah, app chunk `61 kB` gzipped, 0 warning Vite); `vercel.json` statis; serta skrip paket rilis `npm run package:itch` (`scripts/package-itch.mjs` → `release/rock-n-goofy-itch.zip` `17,08 MB` zipped / `18,31 MB` unzipped, di bawah batas `25 MB` ADR-0005). Terverifikasi: `npm run package:itch`, 35 unit test Vitest, Playwright e2e (0 error), dan cek visual seluruh layar Phase 8. Sisa verifikasi manual pemilik proyek: QA fisik pada perangkat low-end kedua (iGPU) dan upload ke itch.io / Vercel Hobby.

## Post-Review Visual & Gameplay Refinement (Slices 1–5 — SELESAI ✅)

Setelah uji coba lokal Phase 8, seluruh 8 poin umpan balik pemilik proyek diselesaikan dalam 5 Vertical Slices dengan **0 kredit Genex tambahan** (11 referensi via MaPic MCP auto LAN→VPN ke `refs/`, seluruh aset procedural diekspor ke `exports/glb/*.glb` via `npm run export:glb`):

- **Slice 1 (`4ff4e73`):** Kunci gaya **Anime Cel-Shaded × Stylized Photorealistic PBR**, `THREE.ColorManagement.enabled = true`, procedural PMREM stage IBL (`stageEnv.ts`), `PCFShadowMap` bertingkat, ACES Filmic + Anime color grade, hapus titik putih crowd & geser totems ke sayap luar, serta reposisi Guitar Highway (`+4.5°`, `L = 40`, fade-out 38% atas) membuka ~55–58% panggung atas.
- **Slice 2 (`c321777`):** 7 referensi MaPic (`refs/instruments/`) + rebuild seluruh instrumen detail via `img2threejs` & `MeshPhysicalMaterial` clearcoat (4 bodi gitar lead, offset 4-string bass, 5-piece drum kit + hammered brass cymbals, dynamic mic & boom stand + helical XLR cable) + pipeline `npm run export:glb`.
- **Slice 3 (`f47b30c`):** 2 referensi MaPic (`refs/characters/`) + 12 gaya rambut anime/rock berbasis scalp `(u, v)` & tapered ribbon-loft dengan **0% overlap wajah**, 4-band Anime Cel + manga ink outline, articulated hip/knee rig + aksi panggung eksplosif unik 4 personel tersinkron kamera `Director`, serta redesign **Band Lineup** menjadi **Poster/Tiket Konser Manga-Rock** dengan **Live 3D Anime Avatar Portraits** (`portraitRenderer.ts`) + ekspor `character-kiki.glb`.
- **Slice 4 (`38adc81`):** Referensi MaPic (`refs/amp/`) + **3D Explosive AMP-TO-11 Widget** (`ampHud3d.ts` — knob 0→11 fisik, dual bass-pumping speakers, 2 glowing vacuum tubes, Overdrive 3D lightning arcs + shockwave ring, Amp Blown physical head-pop + 3D smoke/sparks) + 3-branch stage lightning & rising embers (`fx.ts`) + ekspor `amp-dial-3d.glb`.
- **Slice 5 (Final QA & Production Deploy):** QA visual & telemetri lintas seluruh 4 tier (`Low / Medium / High / Ultra`, sRGB luma `0.1916–0.2099`, 0 errors/warnings/failed requests), **9/9 `.glb`** up-to-date di `exports/glb/`, `npm run package:itch` **`17.10 MB` zipped / `18.37 MB` unzipped** (`≤ 25 MB`), **40/40 unit tests Vitest**, dan **Playwright e2e passed**. Di-push ke `https://github.com/LyKhan77/RocknGoofy` (`main`) dan **LIVE di Production Vercel**: `https://rock-n-goofy.vercel.app`.

## Fase 2: Karakter Hybrid PBR, Outfit Tersegmen & Character Creator Visual (branch `feat/character-pbr-outfit`)

Spec: `docs/superpowers/specs/2026-12-03-character-pbr-outfit-design.md`. Plan: `docs/superpowers/plans/2026-12-03-character-pbr-outfit.md`. Progres lengkap ada di `TODO.md`.

- **Slice 1 (`69f45e1`, `main`):** gitar & bass berukuran tetap di semua body type.
- **Slice 2:** body loft procedural, `CharacterSpec` v2 + migrasi, profil v3 (NPC yang di-lock dipin), garment shell + `fabricKit`, harness clipping.
- **Slice 3–4:** 25 item (10 TOP, 8 BOTTOM, 7 FEET), 0 tembus di 5 body × (diam, groove, duduk). Referensi MaPic: body depan/samping, sheet TOP, detail kain.
- **Slice 5:** Character Creator Layout A (tab, thumbnail 3D, kamera per segmen, hover try-on, Q/E + LB/RB).
- **Slice 6:** crowd LOD, QA 4 tier (frame time tidak berubah), `package:itch` `18.41 MB` unzipped, 17 `.glb`.
- **Tertunda:** tekstur kain dari Blender (MCP offline), sheet referensi BOTTOM/FEET (MaPic gagal).

## Risiko

| Risiko | Mitigasi |
|---|---|
| Konsistensi gaya aset AI | Style anchor, gate QC, palet terkunci |
| Gaya gambar konsep (fal-image) dan model 3D (Tripo) belum teruji konsisten | Uji satu gambar dan satu prop sebelum batch |
| Mekanik stem mute tanpa stem terpisah | Putuskan lewat ADR sebelum Phase 6 (lihat audio-bible) |
| Angka performa adalah tebakan | Baseline Phase 0, tier tentatif |
| Visual bergeser saat upgrade three | Screenshot baseline sebelum upgrade |
| Scope melebar | Vertical slice dan daftar "di luar scope" di GDD |
| Merek dagang pada aset | Aturan di asset pipeline |
| Fotosensitivitas | Paket aksesibilitas wajib di Phase 5 |
| Lisensi hosting | Vercel Hobby hanya non-komersial, lihat [ADR-0005](adr/0005-distribution.md) |
| Format audio dan offset encoder | Verifikasi di Phase 6 |
| Lisensi komersial output Genex belum final | Provenance di manifest, aset bisa diganti, cek ulang sebelum monetisasi atau Steam |
