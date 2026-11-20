# Baseline Performa (Phase 0)

Tanggal: 2026-11-20. Dasar: commit `1fa7aa3` ditambah overlay `?debug=perf` di `index.html`.

## Cara mengukur

1. Jalankan server statis di folder proyek, misalnya `npx serve`.
2. Buka `index.html?debug=perf`. Overlay hijau muncul di kiri atas: fps, p95 frame time, draw call, triangle, point, state, dpr.
3. Tekan "Play Demo Riff" dan catat angka selama 30 detik. Ulangi dengan "Quality · Low" (halaman reload).
4. Draw call dan triangle dihitung per frame penuh (renderer di-reset manual karena ada beberapa pass).

## Mesin A (mesin pengembangan)

- GPU: NVIDIA GeForce RTX 3050 Laptop (ANGLE, Direct3D11), WebGL2.
- CPU: 12 thread logis, RAM 16 GB, Chrome 158 di Windows.
- Viewport 1036 × 695 CSS px, `devicePixelRatio` 1.25 (batas game 1.5). Quality HIGH (default, `localStorage` kosong).

| State | fps | p95 | Draw call | Triangle | Point |
|---|---|---|---|---|---|
| Menu | 133–144 | 7.1 ms | 94–141 | 388.9k–393.0k | 2266 |
| Play (demo, tanpa input) | 144 | 7.1 ms | 76–120 | 387.4k–390.9k | 2266 |

Rentang draw call mengikuti shot kamera yang aktif (Director berganti shot).

## Interpretasi

- **fps terkunci di 144 (vsync)**, jadi angka ini tidak menunjukkan headroom GPU. Baseline fps yang berguna harus datang dari perangkat yang tidak mencapai batas vsync.
- Beban geometri High saat ini sekitar **390k triangle dan 76–141 draw call**. Ini angka referensi untuk budget tier di [graphics-scalability](graphics-scalability.md). Budget tri per karakter belum bisa divalidasi karena belum ada pengukuran per kelompok objek.
- Tidak ada error console selain `favicon.ico` 404 saat dilayani lewat server lokal.

## Belum diukur

- Quality LOW.
- Perangkat low-end (target: Intel UHD 620 dan Iris Xe). Dibutuhkan pengukuran oleh pemilik proyek memakai langkah di atas.
- Waktu GPU dan fps tanpa vsync.

## Template mesin lain

| Mesin | GPU | Quality | State | fps | p95 | Draw call | Triangle |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Screenshot pembanding

`baseline/menu.png` dan `baseline/play.png` (viewport 1036 × 695). Dipakai untuk membandingkan tampilan sebelum dan sesudah upgrade three. Posisi kamera Director acak, jadi bandingkan komposisi umum dan warna, bukan piksel per piksel.
