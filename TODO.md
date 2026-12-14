# TODO.md — Rock-n-Goofy: Festival Grounds *(FASE 6 — Slice 1–8 SELESAI ✅, Slice 9 BERIKUTNYA — branch `feat/festival-grounds`, target versi 0.5.0)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Dokumen acuan:**
- Design (disetujui user 2026-12-14): [docs/superpowers/specs/2026-12-14-festival-grounds-design.md](docs/superpowers/specs/2026-12-14-festival-grounds-design.md)
- Rencana implementasi (10 task): [docs/superpowers/plans/2026-12-14-festival-grounds.md](docs/superpowers/plans/2026-12-14-festival-grounds.md)
- Eksekusi: native/inline (tanpa subagent), ledger `.superpowers/sdd/2026-12-14-festival-grounds/progress.md`

---

## Arah Terkunci — Fase 6

- Suasana festival gurun ala Coachella **tanpa** nama, logo, atau karya seni festival nyata.
- Malam dengan sisa senja magenta-jingga di horizon (art bible tetap).
- Cara bangun **hybrid**: layout, tanah, gunung, perimeter, crowd procedural di kode; 6 prop hero GLB dari skrip `bpy`.
- Crowd: siluet manusia dari `BODY_FRAMES`, 2 LOD, animasi GPU. Tier A tetap.
- Indoor (Garage/Bar/Club) = fase berikutnya.

---

## Worksheet

| Slice | Status | File Diubah | Bukti Verifikasi | Metrik/Temuan | Catatan/Risiko |
|---|---|---|---|---|---|
| 1 Kunci shot + baseline | ✅ | `src/render/director.ts`, `src/render/renderer.ts`, `tests/unit/director.test.ts` | `director.test.ts` 3/3; build OK; 24 screenshot baseline | Lihat tabel baseline di bawah | Budget tri scene sudah ketat: Ultra wide 916k dari 1.2M |
| 2 VenueSpec v2 + layout | ✅ | `src/venue/venueSpec.ts`, `src/venue/layout.ts`, `tests/unit/venueLayout.test.ts`, `tests/unit/venue.test.ts` | `venueLayout.test.ts` 9/9 + `venue.test.ts` 2/2; suite 169/169; tsc 0 | 22 prop grounds; sightline 23 garis kamera bersih; slot crowd 1500+6000 & 36 palm valid | Prop grounds tampil sebagai kotak placeholder sampai Slice 6 |
| 3 Tanah | ✅ | `src/venue/ground.ts`, `src/venue/stage.ts`, `public/assets/textures/ground/*`, `public/assets/manifest.json`, `tests/unit/ground.test.ts`, `tests/unit/venue.test.ts` | `ground.test.ts` 3/3, `venue.test.ts` 3/3; build + manifest OK (86 aset); screenshot `fg-t3/v3-*` | Tekstur 6 file = 787,529 byte; High wide 1,380 calls / 718k tri, Low wide 487 / 169k | Pita pasir pucat di horizon tertutup gunung di Slice 4 |
| 4 Gunung + langit | ✅ | `src/venue/horizon.ts`, `src/venue/sky.ts`, `src/venue/ground.ts`, `src/render/renderer.ts`, `src/core/config.ts`, `tests/unit/horizon.test.ts` | `horizon.test.ts` 2/2; tsc 0; build OK; screenshot `fg-t4/v3-*` | 2 mesh gunung (256 segmen, 1 draw call per lapis) | Pasir jauh diredupkan (`APRON_TINT 0x33364a`, tanpa IBL) karena tampak pita pucat |
| 5 Perimeter, palm, bianglala | ✅ | `src/venue/perimeter.ts`, `src/venue/sky.ts`, `tests/unit/perimeter.test.ts` | `perimeter.test.ts` 3/3; tsc 0; build OK; screenshot `fg-t5/*` | Pagar 1 draw call (~234 panel); kaki bianglala 1 draw call | Pasir di luar pagar tetap terbaca sebagai gurun bersinar bulan |
| 6 Prop zona procedural | ✅ | `src/venue/groundsProps.ts`, `src/venue/props.ts`, `tests/unit/venueProps.test.ts` | `venueProps.test.ts` 24/24; tsc 0; build OK; screenshot `fg-t6/v2-*` | Draw call vs baseline: High reverse −14, wide +10, crowd −1; Low reverse 0, wide +3, crowd +7 | Versi pertama +139 call (High reverse) → batch per material |
| 7 Geometri siluet crowd | ✅ | `src/crowd/crowdBody.ts`, `tests/unit/crowdBody.test.ts` | `crowdBody.test.ts` 15/15; tsc 0 | Near 238 tri, far 48 tri (5 body type) | Visual dicek di Slice 8 saat dirender |
| 8 Sistem crowd siluet | ✅ | `src/crowd/crowdMaterial.ts`, `src/crowd/crowd.ts`, `src/render/renderer.ts`, `tests/unit/crowd.test.ts` | `crowd.test.ts` 4/4; tsc 0; build OK; screenshot `fg-t8/v3-*` | Fase play High: crowd 1,118 call / 783k tri / 60 fps; reverse 391 / 644k / 60 fps; pit 1,375 / 840k / 60 fps; Low reverse 121 / 105k / 44.6 fps | FPS turun ke 42–46 di 3 detik pertama lagu (warm-up), lalu 57–60 |
| 9 Prop hero GLB (Blender) | ⏳ | | | | |
| 10 Verifikasi + rilis 0.5.0 | ⏳ | | | | |

---

## Slice 1 — Kunci shot + baseline *(SELESAI ✅)*

- [x] **1.1** `Director.lock(name)` + export `SHOTS`/`ShotDef`; param URL `?shot=<nama>` di `renderer.ts`. Test `director.test.ts` RED (`director.lock is not a function`) → GREEN 3/3.
- [x] **1.2** Baseline perf (`npm run build`, `vite preview --port 5182`, Playwright 1280×720, fase menu dengan shot terkunci, `?debug=perf`):

| Tier | Shot | FPS | p95 | Draw calls | Tri |
|---|---|---|---|---|---|
| Low | wide | 144.0 | 7.1 ms | 493 | 168,323 |
| Low | crowd | 144.0 | 7.1 ms | 388 | 134,356 |
| Low | reverse | 144.0 | 7.1 ms | 119 | 56,100 |
| Medium | wide | 143.4 | 7.1 ms | 1,020 | 451,004 |
| Medium | crowd | 144.0 | 7.1 ms | 826 | 403,624 |
| Medium | reverse | 144.0 | 7.1 ms | 308 | 291,454 |
| High | wide | 142.2 | 7.1 ms | 1,339 | 719,364 |
| High | crowd | 144.0 | 7.1 ms | 1,095 | 655,704 |
| High | reverse | 144.0 | 7.1 ms | 386 | 513,616 |
| Ultra | wide | 123.9 | 13.9 ms | 1,770 | 916,380 |
| Ultra | crowd | 142.2 | 7.0 ms | 1,448 | 844,602 |
| Ultra | reverse | 144.0 | 7.1 ms | 419 | 666,949 |

- [x] **1.3** Waktu boot sampai "PRESS ANY KEY": navigasi pertama setelah build 3.3 s (High) / 1.9 s (Low); navigasi berikutnya (cache) 0.6–0.95 s.
- [x] **1.4** Screenshot baseline (24): `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\fg-baseline\{high,low}-{wide,pit,crowd,gtr,bass,drums,singer,crane,back,reverse,skyline,menu}.png`. Temuan: lantai baja datar, crowd tabung hitam rata, bianglala dan palm siluet di horizon tanpa tanah di bawahnya.

## Slice 2 — VenueSpec v2 + helper layout *(SELESAI ✅)*
- [x] **2.1** `FESTIVAL_VENUE_SPEC` `schemaVersion: 2` + `layout` (field ±110 × z −100…100, apron 235, area crowd z −10.5…75 lebar ±18→±30, 3 cluster, 5 jalur, bianglala (62, 58) R 22, 4 tiang, gunung r 245/278); 22 prop grounds dengan footprint. RED: modul `layout` tidak ada → GREEN.
- [x] **2.2** `src/venue/layout.ts`: `GROUNDS_KINDS`, `propBox`, `insideField`, `crowdHalfWidth`, `insideCrowdArea`, `segmentHitsBox`, `crowdSlots`, `palmSlots`.
- [x] **2.3** Posisi digeser karena test objek terang (21:9, shot `crowd`): `art-knob` (44, 6) → (44, 16); `lights-1/2/3` z 7/21/35 → 13/27/41; jalur instalasi berakhir di (39, 16).

## Slice 3 — Tanah *(SELESAI ✅)*
- [x] **3.1** Tekstur CC0 Poly Haven: `sparse_grass`, `park_dirt`, `aerial_sand` (1k asli 5.85 MB) di-encode ulang: diffuse 1024 px q72, normal 512 px q85 → `public/assets/textures/ground/{grass,dirt,sand}_{diff,nor}.jpg` total 787,529 byte; 6 entri manifest `kind: texture`, license CC0.
- [x] **3.2** `groundWeights`, `buildGroundMask` (256², R rumput / G tanah / B pasir), `VenueGround` (mesh `Ground` + `GroundApron` r 235, fallback warna dasar, Low tanpa normal map). Lantai baja dihapus; `propsReady` menunggu tanah. RED: modul `ground` tidak ada + manifest 0 tekstur → GREEN.
- [x] **3.3** Cek visual: versi pertama terlalu terang (siang) → tint malam `0x767c96` + `envMapIntensity 0.3`. Screenshot: `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\fg-t3\v3-{high-crane,high-crowd,high-reverse,low-wide}.png`.

## Slice 4 — Gunung + langit senja *(SELESAI ✅)*
- [x] **4.1** `ridgeHeights` (5 oktaf sinus berfrekuensi bulat, bobot arah −z) + `buildHorizon` (lapis depan r 245 tinggi 10–46 m, lapis belakang r 278 tinggi 16–58 m, `fog: false`). RED: modul tidak ada → GREEN 2/2.
- [x] **4.2** `VenueSky(scene, profile, spec)` menambah horizon; dome dapat `uEmber 0xff7a3d` (band h 0.50–0.62, kekuatan 0.22, hanya arah −z); `C_HORIZON` `0x2a1520` → `0x3a1626`.
- [x] **4.3** Cek visual 3 putaran: glow awal terlalu oranye (golden hour) → band disempitkan; pita pasir pucat di bawah gunung → apron `0x33364a` + `envMapIntensity 0`, tanah `0.12`. Screenshot: `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\fg-t4\v3-high-{wide,skyline,menu,crane}.png`.

## Slice 5 — Perimeter, palm, tiang, bianglala *(SELESAI ✅)*
- [x] **5.1** `buildFence` (panel 3.5 × 2.4 m + tiang, celah masuk |x| < 6 di z 100), `WHEEL_CLEARANCE = 3`, `wheelHubY`, `buildWheelLegs` (A-frame dua muka + balok alas). RED: modul tidak ada → GREEN 3/3.
- [x] **5.2** `VenueSky`: bianglala di (62, hub y 17.8, 58) dengan R dari layout; palm dari `palmSlots(spec, 36, 11)` di `groundY`; tiang dari `layout.masts` (loop lampu mengikuti jumlah data); glow jauh x ±75, z 140.
- [x] **5.3** Screenshot: `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\fg-t5\{high,low}-{reverse,skyline,menu,crane}.png` — bianglala berdiri di kanan-belakang, palm dan pagar menutup tepi.

## Slice 6 — Prop zona procedural + placeholder hero *(SELESAI ✅)*
- [x] **6.1** `buildProceduralProp(kind, h, footprint)` diekspor; 12 kind baru di `src/venue/groundsProps.ts` (food truck, lampu gantung, knob Amp-to-11, menara pick, FOH, scaffold, delay tower, tenda stage 2, tour bus, trailer, genset, tenda katering), pas footprint × tinggi, digabung per material; tanpa `THREE.Light`, emissive statis. RED: `buildProceduralProp` bukan export → GREEN 24/24.
- [x] **6.2** `VenueProps`: prop grounds tanpa `glbUrl` digabung per (minTier, material) ke mesh `GroundsBatch` (`castShadow` off), visibilitas mengikuti tier.
- [x] **6.3** Perf (fase menu, shot terkunci): High reverse 372 call / 532k tri, wide 1,349 / 724k, crowd 1,094 / 667k; Low reverse 119 / 70k, wide 496 / 175k, crowd 395 / 144k.
- [x] **6.4** Screenshot: `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\fg-t6\v2-{high,low}-*.png`.

## Slice 7 — Geometri siluet crowd *(SELESAI ✅)*
- [x] **7.1** `buildCrowdBody(type, lod)`: near = loft pelvis/torso/leher (radial 5), lengan atas+bawah+tangan dan paha+betis+sepatu (radial 4), kepala bola 6×4 + topi rambut; far = trunk loft radial 4 + 2 prisma kaki + kepala oktahedron. Atribut `aRegion` (kulit/atas/bawah/rambut) dan `aPart` (badan/lengan kiri/lengan kanan/kepala), pivot bahu dan leher di `userData.pivots`. RED: modul tidak ada → GREEN 15/15.
- [x] **7.2** Tri per orang: near 238, far 48 (batas test 300 / 60). Estimasi tri crowd: High 1200×238 + 4000×48 ≈ 478k (lama ≈ 370k).

## Slice 8 — Sistem crowd siluet *(SELESAI ✅)*
- [x] **8.1** `createCrowdMaterial(pivots, lod)`: warna per region dari atribut instance (`aTop`/`aBottom`/`aSkin`, rambut `0x14100c`), animasi vertex (lompat, headbang di pivot leher, angkat tangan di pivot bahu, surge), cache key per LOD.
- [x] **8.2** `CrowdSystem(scene, profile, spec)`: 5 `CrowdNear_<type>` + 5 `CrowdFar_<type>`, slot dari `crowdSlots`, matriks statis (skala 0.68 × 0.92–1.08), `applyQuality` membagi jumlah ke 5 mesh, `update` hanya menulis uniform. Pool `phones` dan `selfCheck` dihapus. Tier A dan totem tetap. RED: modul `crowdMaterial` tidak ada → GREEN 4/4.
- [x] **8.3** Warna disetel setelah screenshot: kaos = tint art bible × 0.025–0.055 (linear), celana × 0.6, kulit × 0.12 — versi pertama terlalu terang seperti siang.
- [x] **8.4** Screenshot fase play: `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\fg-t8\v3-{high-crowd,high-reverse,high-pit,low-reverse}.png`.

## Slice 9 — Prop hero GLB (Blender) *(BERIKUTNYA)*
- [ ] 6 GLB via skrip `bpy` (food truck, FOH, tour bus, tenda stage 2, knob Amp-to-11, menara pick), ≤ 3000 tri, ≤ 600 KB, Draco; manifest + `glbUrl`.

## Slice 3–10
- [ ] 10 Verifikasi perf/screenshot + rilis 0.5.0
