# TODO.md — Rock-n-Goofy: Setlist Lagu Bawaan *(FASE 3 — Slice 1–2 SELESAI ✅, Slice 3 berjalan 🔄 — branch `feat/builtin-setlist`)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **Kredit ElevenLabs:** generate lagu hanya lewat `scripts/audio/build_song.py generate`; maks 2 regenerate per lagu; batch 11 lagu **hanya setelah user menyetujui biaya terukur lagu #1**. Setiap generate dicatat di `docs/credit-ledger.md`.
> 5. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Dokumen acuan:**
- Design (disetujui user 2026-12-10): [docs/superpowers/specs/2026-12-10-builtin-setlist-design.md](docs/superpowers/specs/2026-12-10-builtin-setlist-design.md)
- Rencana implementasi (5 task): [docs/superpowers/plans/2026-12-10-builtin-setlist.md](docs/superpowers/plans/2026-12-10-builtin-setlist.md)

---

## Arah Musik Terkunci — Fase 3

- 12 lagu original baru + *Voltage Overload* = **13 lagu**, semua instrumental, gitar listrik lead menonjol.
- Urutan konser: **Warm-up** (4) → **Main Set** (5, termasuk *Voltage Overload*) → **Headliner** (3) → **Encore** (1).
- Tempo konstan per lagu; bagian pelan memakai feel half-time. Nada dasar dan feel dibedakan antar lagu.
- Prompt tidak menyebut band/artis/lagu nyata. Sumber prompt: `scripts/audio/setlist.json`.
- Stem `backing` + `guitar` (Demucs `htdemucs_6s`), chart Easy/Medium/Hard di-snap ke grid BPM hasil deteksi.

### Ketergantungan Eksternal

| Layanan | Status 2026-12-10 | Dibutuhkan | Aksi |
|---|---|---|---|
| **ElevenLabs Starter** | ✅ aktif, sisa ±34.3k kredit, reset ±2027-01-02 | Slice 2, 4 | Persetujuan biaya batch di Slice 3 |
| **Python 3.12 + demucs + numpy/scipy, ffmpeg** | ✅ tersedia (Demucs CPU) | Slice 1–4 | — |
| **Lisensi komersial ElevenLabs Music** | ⚠️ belum dicek | Sebelum rilis | User cek syarat paket Starter |

---

## Task List (5 Slice)

### Slice 1 — Pipeline script + konfigurasi setlist *(SELESAI ✅ — commit `2d388f0`)*
- [x] **1.1** `scripts/audio/setlist.json` (12 lagu)
- [x] **1.2** `scripts/audio/build_song.py` self-test RED → GREEN (kini 8 tes)
- [x] **1.3** Subcommand `generate` / `build`; `TARGET_LUFS = -12.2` (terukur dari *Voltage Overload*). Validasi 0 kredit pada mix *Voltage Overload*: 147.999 BPM, serangan drum vs grid median −0.6 ms.
- [x] **1.4** `docs/audio/prompts/setlist-v1.md`

### Slice 2 — Lagu #1 *Garage Day Parade* + katalog *(SELESAI ✅, QC dengar user digabung ke checkpoint 3.4)*
- [x] **2.1** Unit test katalog semua lagu (RED: `tier` belum ada → GREEN). Mutasi: stem dihapus → test gagal.
- [x] **2.2** Generate (1.350 kredit, 1:48) + build: 119.999 BPM; Easy 202 / Medium 403 / Hard 458 not. Bug ditemukan: gap `DIFF` membuat Medium < Easy → gap chart sendiri 0.42/0.19/0.12 s (tes `test_difficulty_density_order` RED → GREEN).
- [x] **2.3** `BUILTIN_SONGS` (`tier`, `stars`), manifest (34 aset OK), credit-ledger

### Slice 3 — Daftar setlist di menu
- [x] **3.1** E2E RED (`#setlist .setSong` = 0) → `#setlist` + navigasi keyboard/gamepad GREEN (`e2e` 1/1, 20.4 s; termasuk load *Garage Day Parade*)
- [x] **3.2** Screenshot `.superpowers/sdd/2026-12-10-builtin-setlist/shots/menu-{1280x720,1920x1080}.png`. 1080p muat; 720p menu scroll (879 px konten, `#menu` overflow auto).
- [ ] **3.3** Main-test lagu #1 (Easy/Medium/Hard) — **oleh user** di checkpoint 3.4
- [ ] **3.4** **Checkpoint user:** biaya lagu #1 × 11 vs sisa kredit

### Slice 4 — Batch 11 lagu *(menunggu persetujuan 3.4)*
- [ ] **4.1** Warm-up: `fuzzbeard-lullaby`, `stompbox-boogie`, `neon-highway`
- [ ] **4.2** Main: `sunburn-surf-patrol`, `skate-ramp-riot`, `checkerboard-chaos`, `funky-fuzz-machine`
- [ ] **4.3** Headliner/Encore: `sakura-overdrive`, `mosh-pit-meteor`, `shred-tornado`, `stage-dive-finale`

### Slice 5 — Verifikasi akhir & rilis 0.2.0
- [ ] **5.1** `npm test`, `npm run build`, `npx playwright test`
- [ ] **5.2** Main-test 1 lagu per tier
- [ ] **5.3** Ukuran build lagu dicatat; `CHANGELOG.md` + `package.json` → `0.2.0`
- [ ] **5.4** Review akhir seluruh branch

## Worksheet (Progress & Verification Log)

| Slice | Fokus | Status | File Utama | Bukti Verifikasi | Metrik / Catatan |
|---|---|---|---|---|---|
| **Slice 1** | Pipeline + setlist.json | `DONE ✅` | `scripts/audio/*` | Commit `2d388f0`; self-test 7/7 | Demucs ±1 menit/lagu (CPU) |
| **Slice 2** | Lagu #1 + katalog | `DONE ✅` | `songCatalog.ts`, `manifest.json`, `build_song.py` | `vitest songCatalog` 4/4, `npm run build` OK, self-test 8/8 | 1.350 kredit untuk 1:48 (±750/menit). Counter kredit ElevenLabs telat beberapa menit. |
| **Slice 3** | Menu setlist | `DONE ✅` (checkpoint user) | `index.html`, `screens.ts`, `main.css`, `creditsScreen.ts`, `smoke.spec.ts` | `e2e` 1/1, `npm run build` OK | 720p: menu scroll ±160 px. Navigasi gamepad belum dites otomatis (Playwright tanpa gamepad). |
| **Slice 4** | Batch 11 lagu | `BLOCKED (user)` | `public/assets/songs/*` | — | — |
| **Slice 5** | Verifikasi + rilis | `TODO` | `CHANGELOG.md`, `package.json` | — | — |

### Riwayat Fase 2 (SELESAI ✅ — merge `a961ff6`, live di `main`)
Karakter Hybrid PBR, body loft procedural, outfit 3 segmen (10 TOP, 8 BOTTOM, 7 FEET), Character Creator Layout A, LOD crowd. Gate akhir: `test` 86/86, `e2e` 1/1, `export:glb` 17/17. Detail: `git show 0205984:TODO.md`.

### Riwayat Fase 1 (SELESAI ✅ — commit `4ff4e73` … `11b1168`)
Lighting Anime PBR/Cel + IBL, 7 instrumen `img2threejs`, 12 gaya rambut, 3D AMP-TO-11 HUD. Live di https://rock-n-goofy.vercel.app. Detail: `git show 11b1168:TODO.md`.
