# Rock-n-Goofy: Dokumen Proyek

Status: rancangan disepakati pada 2026-11-20 lewat sesi grilling (38 keputusan). Dokumen di folder ini adalah sumber kebenaran. Kode di `index.html` masih prototipe single-file lama dan akan dimigrasi bertahap (lihat `roadmap.md`).

Bahasa: Bahasa Indonesia, dengan istilah teknis tetap dalam bahasa Inggris. Teks in-game berbahasa Inggris dengan key i18n sejak awal.

## Peta dokumen

| Dokumen | Isi |
|---|---|
| [design/gdd.md](design/gdd.md) | Game Design Document: pilar, core loop, mekanik, persona Kiki Voltage, progresi, fitur slice, aksesibilitas |
| [design/art-bible.md](design/art-bible.md) | Arah visual, palet, proporsi karakter, wardrobe, gitar, crowd, venue |
| [design/ui-ux-spec.md](design/ui-ux-spec.md) | Bahasa visual UI, alur layar, HUD, token, aksesibilitas UI |
| [design/audio-bible.md](design/audio-bible.md) | Arah musik, stem, SFX, announcer, mixing, alur ElevenLabs |
| [tech/architecture.md](tech/architecture.md) | Struktur proyek target, data model, aturan dependensi, strategi test |
| [tech/asset-pipeline.md](tech/asset-pipeline.md) | Pipeline per kelas aset, gate QC, manifest, provenance |
| [tech/graphics-scalability.md](tech/graphics-scalability.md) | Sistem grafis adaptif: tier, GpuProbe, FrameGovernor, budget |
| [roadmap.md](roadmap.md) | Fase kerja, exit criteria, risiko |
| [credit-ledger.md](credit-ledger.md) | Catatan pemakaian kredit AI (batas $20 per bulan) |
| [art/prompts/](art/prompts/README.md) | Prompt generate aset: style anchor dan prop |
| [adr/](adr/) | Architecture Decision Record untuk keputusan besar |
| [HANDOFF/](HANDOFF/) | Dokumen serah terima antar sesi atau agent |

## Aturan dokumen

1. Keputusan besar dicatat sebagai ADR di `adr/`. Mengubah keputusan berarti menulis ADR baru yang menggantikan yang lama.
2. Angka bertanda "tentatif" divalidasi oleh profiling Phase 0 sebelum dikunci.
3. Dokumen yang drift dari kode adalah bug. Perbarui dokumen di commit yang sama dengan perubahan perilaku.
4. Dokumen lama `PRD.md` dan `docs/superpowers/` tetap sebagai riwayat. Constraint "single-file, no build" di `PRD.md:13-18` digantikan oleh [ADR-0001](adr/0001-drop-single-file.md).
