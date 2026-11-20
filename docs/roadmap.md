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
- Verifikasi generator 3D di Blender, saldo kredit, dan lisensi komersial ElevenLabs.
- Buat style anchor dan satu turnaround sheet percobaan.

**Status (2026-11-20):** overlay `?debug=perf` selesai. Baseline mesin A dan screenshot ada di [tech/baseline.md](tech/baseline.md). Sisa: baseline di perangkat low-end dan Quality LOW, verifikasi Genex (Blender belum terhubung, addon perlu diperbarui), saldo kredit, dan lisensi ElevenLabs.

**Exit:** angka baseline tercatat, budget Phase 2 divalidasi atau direvisi, kredit dan lisensi terverifikasi.

## Phase 1: Refactor bertahap

1. Tooling Vite + TS. Isi `index.html` dipindah apa adanya dan tampil identik.
2. Ekstrak modul murni (`config`, `Synth`, `Analyzer`, judgement) dengan Vitest.
3. Pecah `World` menjadi venue, crowd, lights, dan post.
4. Ganti `G` dengan event bus dan store bertipe.
5. Playwright smoke test.

**Exit:** paritas fitur dan visual terhadap baseline, tidak ada global mutable, test hijau, `npm run build` menghasilkan `dist/` yang berjalan.

## Phase 2: Sistem kualitas adaptif

Implementasi sesuai [graphics-scalability](tech/graphics-scalability.md): empat tier, Auto, DRS, ganti tier tanpa reload, perbaikan `Post.rt`.

**Exit:** target fps tercapai di perangkat baseline per tier, perpindahan tier tanpa artefak visual di tengah lagu.

## Phase 3: Karakter

Rig dasar per tipe badan lewat `img2threejs`, wardrobe, builder `CharacterSpec`, seed dan aturan kontras lineup, layar Band Lineup, Character Creator, crowd tier A dan B, animasi procedural berlapis.

**Exit:** Kiki Voltage dan tiga personel random tampil di panggung, lineup reproducible dari seed, test determinisme hijau.

## Phase 4: Instrumen dan progresi

`GuitarSpec` builder (4 body × 6 finish), `NeckSkin`, material kit, Gear, Picks, profil berversi dengan export/import.

**Exit:** kustomisasi tersimpan dan terbaca ulang, migrasi profil teruji.

## Phase 5: Meter dan UI

Amp-to-11 Dial, tangga energi crowd, Overdrive, HUD baru, layar sesuai spec, peringatan fotosensitivitas, toggle aksesibilitas, bentuk gem per lane.

**Exit:** meter terbaca jelas pada semua tier, "Kurangi kedipan" membatasi semua efek kedip.

## Phase 6: Audio dan konten

Lagu original dengan stem, SFX, announcer, chart tulis tangan, stem mute, Custom Song berlabel.

**Exit:** satu lagu lengkap dapat dimainkan dari awal sampai hasil.

## Phase 7: Environment

6–8 prop Genex lewat gate QC, konten LED, pyro dan konfeti, `VenueSpec`.

**Exit:** semua aset lolos QC dan tercatat di manifest, budget tier terpenuhi.

## Phase 8: Polish dan publish

Wizard kalibrasi, tutorial, perf pass, QA dua perangkat, credits dan disclosure AI, build rilis ke itch.io dan Vercel Hobby.

**Exit:** build rilis stabil di perangkat target dan semua exit criteria sebelumnya terpenuhi.

## Risiko

| Risiko | Mitigasi |
|---|---|
| Konsistensi gaya aset AI | Style anchor, gate QC, palet terkunci |
| Generator Genex dan ElevenLabs belum terverifikasi atau tidak terhubung | Verifikasi di Phase 0, siapkan jalur manual |
| Angka performa adalah tebakan | Baseline Phase 0, tier tentatif |
| Visual bergeser saat upgrade three | Screenshot baseline sebelum upgrade |
| Scope melebar | Vertical slice dan daftar "di luar scope" di GDD |
| Merek dagang pada aset | Aturan di asset pipeline |
| Fotosensitivitas | Paket aksesibilitas wajib di Phase 5 |
| Lisensi hosting | Vercel Hobby hanya non-komersial, lihat [ADR-0005](adr/0005-distribution.md) |
| Format audio dan offset encoder | Verifikasi di Phase 6 |
