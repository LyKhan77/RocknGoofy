# TODO.md — Rock-n-Goofy: Setlist Lagu Bawaan *(FASE 3 — Slice 1–4 SELESAI ✅, Slice 5 menunggu review user 🔄 — branch `feat/builtin-setlist`, versi 0.2.0)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **Kredit ElevenLabs:** generate lagu hanya lewat `scripts/audio/build_song.py generate`; maks 2 regenerate per lagu. Setiap generate dicatat di `docs/credit-ledger.md`.
> 5. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Dokumen acuan:**
- Design (disetujui user 2026-12-10, revisi §6.3a layar Set List): [docs/superpowers/specs/2026-12-10-builtin-setlist-design.md](docs/superpowers/specs/2026-12-10-builtin-setlist-design.md)
- Rencana implementasi (5 task): [docs/superpowers/plans/2026-12-10-builtin-setlist.md](docs/superpowers/plans/2026-12-10-builtin-setlist.md)
- Hasil per lagu + catatan chart: [docs/audio/prompts/setlist-v1.md](docs/audio/prompts/setlist-v1.md)

---

## Arah Musik Terkunci — Fase 3

- 12 lagu original baru + *Voltage Overload* = **13 lagu**, semua instrumental, gitar listrik lead menonjol.
- Urutan konser: **Warm-up** (4) → **Main Set** (5, termasuk *Voltage Overload*) → **Headliner** (3) → **Encore** (1).
- Prompt tidak menyebut band/artis/lagu nyata. Sumber prompt: `scripts/audio/setlist.json`.
- Stem `backing` + `guitar` (Demucs `htdemucs_6s`), chart Easy/Medium/Hard di-snap ke grid BPM hasil deteksi, klip `preview.ogg` 20 detik.

### Ketergantungan Eksternal

| Layanan | Status 2026-12-10 | Dibutuhkan | Aksi |
|---|---|---|---|
| **ElevenLabs Starter** | ✅ aktif; terpakai 21.384 / 36.268 (sisa ±14.9k), reset ±2027-01-02 | Regenerate bila QC gagal | — |
| **Python 3.12 + demucs + numpy/scipy, ffmpeg** | ✅ tersedia (Demucs CPU) | Rebuild chart | — |
| **Lisensi komersial ElevenLabs Music** | ⚠️ belum dicek | Sebelum rilis | User cek syarat paket Starter |

---

## Task List (5 Slice)

### Slice 1 — Pipeline script + konfigurasi setlist *(SELESAI ✅ — commit `2d388f0`)*
- [x] **1.1** `scripts/audio/setlist.json` (12 lagu)
- [x] **1.2** `scripts/audio/build_song.py` self-test RED → GREEN (kini 10 tes, termasuk `test_vocals_flagged`, `test_preview_start`)
- [x] **1.3** `generate` / `build` / `preview`; `TARGET_LUFS = -12.2`. Validasi 0 kredit pada mix *Voltage Overload*: 147.999 BPM, serangan drum vs grid median −0.6 ms.
- [x] **1.4** `docs/audio/prompts/setlist-v1.md`

### Slice 2 — Lagu #1 *Garage Day Parade* + katalog *(SELESAI ✅ — commit `ca478d5`)*
- [x] **2.1** Unit test katalog semua lagu (chart, stem, preview di disk). Mutasi lane 7 → gagal dengan pesan `shred-tornado easy`.
- [x] **2.2** Generate (1.350 kredit, 1:48) + build: 119.999 BPM; Easy 202 / Medium 403 / Hard 458 not.
- [x] **2.3** `BUILTIN_SONGS` (`tier`, `stars`), manifest, credit-ledger

### Slice 3 — Setlist di menu *(SELESAI ✅ — commit `f414424`, diganti layar Set List di Slice 4b)*
- [x] **3.1** Daftar setlist + navigasi keyboard/gamepad
- [x] **3.4** Checkpoint user: lagu #1 oke, batch disetujui (user review semua lagu di akhir)

### Slice 4 — Batch 11 lagu *(SELESAI ✅ — commit `0447bf1`)*
- [x] **4.1** Warm-up: `fuzzbeard-lullaby`, `stompbox-boogie`, `neon-highway` (build ulang `--allow-vocals`, dengar 0:15–0:17)
- [x] **4.2** Main: `sunburn-surf-patrol`, `skate-ramp-riot`, `checkerboard-chaos`, `funky-fuzz-machine`
- [x] **4.3** Headliner/Encore: `sakura-overdrive`, `mosh-pit-meteor`, `shred-tornado`, `stage-dive-finale`
- [x] **4.4** Semua 11 lagu try 1; BPM terdeteksi semua dalam ±0.002 dari target; kredit 18.127 (counter 3.257 → 21.384)
- [x] **4.5** `scripts/audio/register_songs.py`: manifest 80 aset, katalog 13 lagu

### Slice 4b — Layar Rock & Goofy Set List + preview *(SELESAI ✅ — commit `5de36ea` + fix review)*
- [x] **4b.1** E2E RED (`#btnSetlist` tidak ada) → GREEN: buka layar, walk panah, detail + jumlah not, request `preview.ogg`, Esc kembali, klik pilih → Play, klik + Enter main
- [x] **4b.2** Screenshot `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\setlist13-1280.png` (13 lagu, 720p). Menu 720p kini 740 px (dulu 879).
- [x] **4b.3** Fix review: Esc setelah klik backdrop (fokus di `<body>`) — e2e RED baris 143 → GREEN

### Slice 5 — Verifikasi akhir & rilis 0.2.0
- [x] **5.1** `npm test` 88/88, `npm run build` OK, `npx playwright test` 1/1, self-test Python 10/10
- [ ] **5.2** **User:** QC dengar 12 lagu + main-test minimal 1 lagu per tier (Easy dan Hard)
- [x] **5.3** `dist/assets/songs` 65 MB (preview total 3.6 MB); `CHANGELOG.md` `[0.2.0]`, `package.json` 0.2.0
- [x] **5.4** Review akhir seluruh branch: self-review (tanpa subagent) — 1 temuan diperbaiki, 4 minor ditunda
- [ ] **5.5** Merge / PR — **hanya setelah review user**

## Worksheet (Progress & Verification Log)

| Slice | Fokus | Status | File Utama | Bukti Verifikasi | Metrik / Catatan |
|---|---|---|---|---|---|
| **Slice 1** | Pipeline + setlist.json | `DONE ✅` | `scripts/audio/*` | self-test 10/10 | Demucs ±1–2 menit/lagu (CPU) |
| **Slice 2** | Lagu #1 + katalog | `DONE ✅` | `songCatalog.ts`, `manifest.json` | `vitest songCatalog` 4/4 | 1.350 kredit untuk 1:48 |
| **Slice 3** | Menu setlist | `DONE ✅` | `screens.ts` | e2e 1/1 | Diganti Slice 4b |
| **Slice 4** | Batch 11 lagu | `DONE ✅` | `public/assets/songs/*`, `register_songs.py` | `npm test` 88/88, build OK | ±12.3 kredit/detik audio. *Neon Highway* lolos dengan override vokal. |
| **Slice 4b** | Layar Set List + preview | `DONE ✅` | `setlistScreen.ts`, `index.html`, `main.css`, `gamepad.ts` | e2e 1/1 (18–31 s) | Preview HTMLAudio loop, debounce 250 ms. Gamepad B = `input:padBack`. Navigasi gamepad belum dites otomatis. |
| **Slice 5** | Verifikasi + rilis | `REVIEW USER 🔄` | `CHANGELOG.md`, `package.json` | semua gate hijau | QC dengar & play-test oleh user |

### Catatan untuk play-test user
- Hold jarang (0–21/lagu), sama seperti *Voltage Overload* (0 hold).
- Hard padat di *Funky Fuzz Machine* (6.28 not/detik) dan *Skate Ramp Riot* (5.73); VO Hard 4.6.
- *Stompbox Boogie*: Medium (254) nyaris sama dengan Easy (217) karena langkah triplet 0.185 s < gap Medium 0.19 s.
- Gitar relatif pelan di *Checkerboard Chaos* dan *Neon Highway*: efek gitar mati saat miss lebih halus.
- Tes `instruments.test` "4 lead guitar silhouettes" berjalan ±4.7 s dari batas 5 s di suite penuh (sudah begitu di `main`).

### Riwayat Fase 2 (SELESAI ✅ — merge `a961ff6`, live di `main`)
Karakter Hybrid PBR, body loft procedural, outfit 3 segmen (10 TOP, 8 BOTTOM, 7 FEET), Character Creator Layout A, LOD crowd. Detail: `git show 0205984:TODO.md`.

### Riwayat Fase 1 (SELESAI ✅ — commit `4ff4e73` … `11b1168`)
Lighting Anime PBR/Cel + IBL, 7 instrumen `img2threejs`, 12 gaya rambut, 3D AMP-TO-11 HUD. Live di https://rock-n-goofy.vercel.app. Detail: `git show 11b1168:TODO.md`.
