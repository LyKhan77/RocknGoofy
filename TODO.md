# TODO.md — Rock-n-Goofy: Cinematic Shots *(FASE 6b — Task 3/4 SELESAI, branch `feat/cinematic-shots`)*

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
| 4 Perf + rilis 0.6.0 | ⏳ | | | | |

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
- [x] **3.3** Screenshot 16:9 (1280×720) + 21:9 (2520×1080), tier High, awal gerak (`-a`) dan ~3 detik (`-b`): `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\cs-t3\{169,219}-<shot>-{a,b}.png`; contact sheet `sheet-169.jpg`, `sheet-219.jpg`, `sheet-fix.jpg`, `sheet-fix2.jpg`.
- [x] **3.4** Nilai akhir yang berubah dari rencana: `wheel` look (72, 6, 58)→(74, 7, 58); `wings` kamera (19.5, 5.5, −31.5)→(18.5, 5.0, −29.5) fov 44 (di atas amp, di depan backline); `sweep` y −3.4; `food` kamera (−40.5, −1.0, 40)→(−40.5, −0.6, 35) fov 48, di atas untaian lampu.

## Task 4 — Perf + rilis 0.6.0 *(BERIKUTNYA)*

- [ ] **4.1** Perf 10 shot × 4 tier dalam budget.
- [ ] **4.2** Versi 0.6.0, CHANGELOG, status spec, verifikasi akhir (tsc, unit, build, e2e).
