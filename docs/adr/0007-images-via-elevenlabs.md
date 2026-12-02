# ADR-0007: Gambar konsep dibuat lewat ElevenLabs

Status: digantikan oleh [ADR-0008](0008-ai-asset-sources.md), 2026-11-20. Semula menggantikan pilihan SpriteCook di rancangan awal (Q14). Alasan penggantian: Genex tidak menyediakan ElevenLabs untuk gambar, dan pemilik proyek hanya punya akun Genex.

## Konteks

Konsep karakter dan texture awalnya akan dibuat lewat SpriteCook. Pemilik proyek memilih memakai ElevenLabs untuk gambar juga, sehingga satu layanan melayani audio dan gambar dalam satu anggaran.

## Keputusan

- Gambar konsep (style anchor, turnaround sheet, texture) dibuat di ElevenLabs Image & Video.
- Tool ElevenLabs tidak terhubung ke sesi pengembangan. Pemilik proyek men-generate lewat web atau API key dan menyimpan hasilnya ke `docs/art/`.
- Anggaran $20 per bulan kini mencakup Genex dan ElevenLabs (audio dan gambar). SpriteCook dikeluarkan dari alokasi.

## Alternatif ditolak

- SpriteCook (sudah terhubung sebagai tool): lebih mudah diotomasi, tetapi menambah satu layanan berbayar.

## Konsekuensi

- Gambar dan audio berebut satu kuota kredit ElevenLabs. Biaya per gambar harus dilihat di antarmuka sebelum generate, dan alokasi gambar dibatasi di [credit-ledger](../credit-ledger.md).
- Konsistensi gaya bergantung pada satu style anchor dan pemakaiannya sebagai referensi di setiap generate. Kemampuan referensi gambar di ElevenLabs belum diverifikasi.
