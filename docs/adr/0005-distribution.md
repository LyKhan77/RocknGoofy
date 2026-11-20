# ADR-0005: Distribusi pertama gratis di itch.io dan Vercel Hobby

Status: diterima, 2026-11-20.

## Konteks

Game dipublish sebagai build web statis. Vercel Hobby dibatasi untuk penggunaan personal non-komersial menurut fair use guidelines Vercel. Semua penggunaan komersial membutuhkan Pro atau Enterprise. Kuota bandwidth Hobby menurut sumber pihak ketiga sekitar 100 GB per bulan (belum diverifikasi di halaman resmi).

## Keputusan

- Rilis gratis tanpa donasi, tanpa iklan, tanpa pay-what-you-want.
- itch.io untuk discovery. Vercel Hobby untuk halaman demo di domain sendiri.
- Steam lewat wrapper dipertimbangkan belakangan.
- Disclosure AI dan lisensi aset dicatat sejak awal.

## Alternatif ditolak

- Berbayar dari awal: menuntut konten jauh lebih banyak (8–10 lagu atau lebih).
- Vercel Pro atau Cloudflare Pages sejak awal: belum perlu untuk rilis gratis. Syarat komersial Cloudflare dan batas ukuran per file belum diverifikasi.

## Konsekuensi

- Sebelum monetisasi apa pun, build statis dipindahkan ke host yang mengizinkan penggunaan komersial. `dist/` portabel, jadi perpindahan tidak mengubah kode.
- Pantau bandwidth, karena unduhan awal 25 MB menghabiskan kuota Hobby dalam sekitar 4000 kali muat penuh.
