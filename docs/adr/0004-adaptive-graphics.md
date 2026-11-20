# ADR-0004: Grafis adaptif dengan empat tier dan mode Auto

Status: diterima, 2026-11-20.

## Konteks

Target desktop saja, dengan skala turun ke low-end. Sekarang hanya ada LOW/HIGH yang dibaca saat boot dan butuh reload. Tidak ada deteksi GPU dan tidak ada penyesuaian runtime.

## Keputusan

- Empat tier (Low, Medium, High, Ultra) plus Auto, didefinisikan sebagai data `QualityProfile`.
- Strategi tiga lapis: `GpuProbe` memilih tier awal, `FrameGovernor` menyesuaikan render scale (DRS) lalu menandai penurunan tier, dan user boleh override di Settings tanpa reload.
- Render scale boleh berubah kapan saja. Tier fitur hanya berubah di batas lagu.
- Floor low-end: Intel UHD 620 dengan 4 GB RAM, setara 720p, 30 fps. Iris Xe 60 fps di High.
- Judgement memakai audio clock, jadi 30 fps tetap akurat.

## Alternatif ditolak

- Preset manual dengan benchmark awal saja: tidak bereaksi terhadap throttle.
- Hanya DRS: tidak cukup untuk low-end ekstrem.
- Slider granular: kombinasi tidak teruji, beban QA melonjak.
- Tier berubah di tengah lagu: pop visual mengganggu.

## Konsekuensi

- Setiap sistem visual mengimplementasikan `applyQuality`.
- Angka tier tentatif sampai Phase 0.
- Butuh `?debug=perf` untuk observabilitas.
