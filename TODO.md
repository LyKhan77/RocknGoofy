# TODO.md — Rock-n-Goofy: Cinematic Shots *(FASE 6b — Task 1–4 SELESAI ✅, v0.6.0 — sudah di-merge ke `feat/festival-grounds`, menunggu play-test user + keputusan merge ke `main`)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Dokumen acuan:**
- Design (disetujui user 2026-12-14): [docs/superpowers/specs/2026-12-14-cinematic-shots-design.md](docs/superpowers/specs/2026-12-14-cinematic-shots-design.md)
- Rencana implementasi (4 task): [docs/superpowers/plans/2026-12-14-cinematic-shots.md](docs/superpowers/plans/2026-12-14-cinematic-shots.md)
- Eksekusi: native/inline (tanpa subagent), ledger `.superpowers/sdd/2026-12-14-cinematic-shots/progress.md`
- Fase 6 Festival Grounds (v0.5.0, branch `feat/festival-grounds`): selesai, menunggu play-test + keputusan merge user. Status lengkap Fase 6 ada di `TODO.md` commit `03f98a4`.

---

## Arah Terkunci — Fase 6b

- Hanya sorotan kamera saat lagu dimainkan. Tanpa post-effect, intro/outro, atau perubahan `MENU_SHOT`.
- Pendekatan B: jenis gerak baru (crane, orbit, dolly-zoom) + 10 shot baru. Total 21 shot.
- Variasi: kategori tidak berulang berturut-turut, 50% arah terbalik, sway per kategori.
- Koordinat 11 shot lama tidak diubah.
- Budget perf §6.10 spec Festival Grounds tetap berlaku.

---

## Worksheet

| Task | Status | File Diubah | Bukti Verifikasi | Metrik/Temuan | Catatan/Risiko |
|---|---|---|---|---|---|
| 1 Pose murni + jenis gerak | ✅ | `src/render/director.ts`, `tests/unit/director.test.ts`, `tests/unit/venueLayout.test.ts` | RED: `shotPose is not a function` (7 test) → GREEN `director.test.ts` + `venueLayout.test.ts` 19/19; tsc 0 | Gerak line identik dengan rumus lama (test regresi 11 shot) | `?shot=` kini mengulang gerak shot, tidak lagi diam di titik A |
| 2 Variasi urutan | ✅ | `src/render/director.ts`, `tests/unit/director.test.ts`, `CHANGELOG.md` | RED: `shotName` undefined, sway crowd = wide (3 test) → GREEN `director.test.ts` 14/14; tsc 0 | 1.000 cut: 0 kategori berulang, tiap shot ≥ 20×, arah terbalik ≥ 300× dan normal ≥ 300×; bag ≤ 2× jumlah shot di Low | Test tier Low baru bermakna setelah `food` (minTier medium) ada di Task 3 |
| 3 10 shot baru + test keselamatan | ✅ | `src/render/director.ts`, `tests/unit/{director,venueLayout}.test.ts`, `CHANGELOG.md` | Guard 5 sampel lulus pada 11 shot lama (10/10); RED `exports the 21 shots` + `does not leak the dolly-zoom fov` → GREEN 25/25; suite 236/236 (36 file); tsc 0; build OK; 40+ screenshot `cs-t3\` | Disetel lewat test + screenshot: `wheel` (hub di belakang highway), `wings` (kamera di belakang amp dan dinding backline → frame hitam), `sweep` (kepala crowd jadi blob), `food` (truck tak terlihat, lampu menghalangi) | Test clearance hanya mencakup prop grounds, bukan perangkat panggung; `wings` hitam hanya ketahuan lewat screenshot |
| 4 Perf + rilis 0.6.0 | ✅ | `package.json`, `package-lock.json`, `CHANGELOG.md`, spec, `TODO.md` | tsc 0; unit 236/236 (36 file); build + manifest OK (92 aset); e2e 1/1 (26 s) | Tri semua tier dalam budget; draw call setara shot `wide` lama dalam noise ±8 (tabel di bawah) | Satu sampel Low `circle`/`foh` dan High `rise` 1–2 call di atas batas, sama seperti `wide` lama di sesi ini |

---

## Task 1 — Pose murni + jenis gerak *(SELESAI ✅)*

- [x] **1.1** `ShotDef` = `LineShot` (a/b, opsional `arc`) | `OrbitShot` (`orbit`), plus `k` (kategori), opsional `fovB` dan `minTier`. Kategori ditambahkan ke 11 shot lama.
- [x] **1.2** `shotPose(s, e, reverse, out)` murni: line lerp + lengkung crane `arc·sin(πe)`, orbit di radius `r` melihat pusat `c`, fov di-lerp ke `fovB`. `reverse` = `e → 1 − e`.
- [x] **1.3** `Director.pose` publik (pose murni sebelum sway); fov kamera ditulis tiap frame dari pose.
- [x] **1.4** Lock (`?shot=`) mengulang shot dari awal tiap kali durasinya habis.

## Task 2 — Variasi urutan *(SELESAI ✅)*

- [x] **2.1** Bag menolak kategori yang sama dengan shot sebelumnya; refill bila sisa bag sekategori.
- [x] **2.2** Filter `minTier` dari `store.quality.tier`.
- [x] **2.3** 50% arah terbalik (bukan untuk `spotlightRole`/`lock`).
- [x] **2.4** Sway/shake per kategori: crowd 1.6, band 1, wide/air/grounds 0.4; `reduceShake` tetap 0.03.

## Task 3 — 10 shot baru + test keselamatan *(SELESAI ✅)*

- [x] **3.1** Test keselamatan sampel 5 titik (sightline, prop terang + hub bianglala, clearance tanah/dek/crowd/prop/palm/mast/bianglala).
- [x] **3.2** `drone`, `rise`, `circle`, `sweep`, `foh`, `halo`, `vertigo`, `wings`, `food`, `wheel`.
- [x] **3.3** Screenshot 16:9 (1280×720) + 21:9 (2520×1080), mode quality `auto` (setting tier belum terpasang; draw call auto setara High di Task 4), awal gerak (`-a`) dan ~3 detik (`-b`): `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\cs-t3\{169,219}-<shot>-{a,b}.png`; contact sheet `sheet-169.jpg`, `sheet-219.jpg`, `sheet-fix.jpg`, `sheet-fix2.jpg`.
- [x] **3.4** Nilai akhir yang berubah dari rencana: `wheel` look (72, 6, 58)→(74, 7, 58); `wings` kamera (19.5, 5.5, −31.5)→(18.5, 5.0, −29.5) fov 44 (di atas amp, di depan backline); `sweep` y −3.4; `food` kamera (−40.5, −1.0, 40)→(−40.5, −0.6, 35) fov 48, di atas untaian lampu.

## Task 4 — Perf + rilis 0.6.0 *(SELESAI ✅)*

- [x] **4.1** Perf (fase menu, shot terkunci yang mengulang gerak, 1280×720, `npm run build` + `vite preview --port 5182`, `?debug=perf&shot=<n>`, tier via `rockgoofy.quality`), nilai **maksimum** selama 1–2 putaran gerak. Batas draw call = baseline `wide` Slice 1.2 Fase 6 + budget tier (Low 503, Medium 1,038, High 1,364, Ultra 1,800):

| Tier | `wide` lama (sesi ini) | Shot baru: call maks | Shot baru: tri maks (batas) | FPS min shot baru / `wide` |
|---|---|---|---|---|
| Low | 496–504 call, 218k | 52 (`wheel`) – 505 (`foh`) | 220k (400k) | 81–98 / 76–82 |
| Medium | 1,010 call, 556k | 218 (`wheel`) – 1,025 (`food`) | 556k (650k) | 69–97 / 75 |
| High | 1,360–1,364 call, 884k | 228 (`wheel`) – 1,366 (`rise`) | 886k (900k) | 59–85 / 75–82 |
| Ultra | 1,789 call, 1.11M | 225 (`wheel`) – 1,793 (`rise`) | 1.12M (1.2M) | 51–84 / 60 |

  Temuan: FPS seluruh sesi lebih rendah dari Fase 6 (Low `wide` 76–82 vs 144), jadi mesin sedang lebih lambat; shot baru tidak lebih lambat dari `wide` di run yang sama kecuali Ultra `drone`/`rise`/`circle`/`food` (50–52 vs 60). Penyempitan fov `circle`/`foh`/`rise` dicoba dan tidak menurunkan call → dikembalikan.
- [x] **4.2** Versi 0.6.0 (`package.json`, `package-lock.json`), CHANGELOG `[0.6.0] - 2026-12-14`, status spec diperbarui. Verifikasi akhir: tsc 0; unit 236/236 (36 file); build + manifest OK (92 aset); e2e `--workers 1` 1/1 (26 s).
