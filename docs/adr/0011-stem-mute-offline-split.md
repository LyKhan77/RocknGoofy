# ADR-0011: Mekanik stem-mute memakai pemisahan stem offline (Demucs)

Status: diterima, 2026-12-02. Menutup pertanyaan terbuka di [audio-bible](../design/audio-bible.md) §2.

## Konteks

Generator musik AI menghasilkan satu file audio stereo utuh (tanpa multi-stem terpisah), padahal mekanik inti *Rock-n-Goofy* menurunkan volume gitar utama saat pemain *miss* disertai bunyi gesekan salah.

## Keputusan

- Lagu utuh hasil generate dipisahkan secara offline sebelum masuk repo menggunakan stem splitter open-source (**Demucs**, model 4-stem atau 6-stem dengan stem gitar) menjadi dua file siap main: `backing` (drum, bass, instrumen lain) dan `guitar` (lead/rhythm gitar).
- Kedua file berasal dari satu sumber sehingga panjang dan timing 100% sinkron. Saat pemain *miss*, engine menurunkan gain track `guitar` dan memutar SFX gesekan salah; saat kena lagi, gain `guitar` kembali normal.
- **Cadangan (fallback):** bila hasil pemisahan Demucs pada lagu tertentu menyisakan artefak berat atau gitar sulit dipisahkan, gunakan backing track tanpa lead gitar ditambah nada gitar dari `Synth` in-game.

## Alternatif ditolak

- `Synth` sebagai jalur utama: bunyi instrumen lebih sederhana dibanding rekaman rock asli, dan prompt "tanpa lead gitar" sering masih menyisakan gitar.
- Ducking / low-pass pada satu file mix utuh: drum dan bass ikut meredup saat miss, sehingga terasa kurang otentik dibanding mematikan gitar saja.

## Konsekuensi

- Setiap lagu bawaan membutuhkan dua file audio yang dimuat dan dijalankan sinkron (ukuran file lagu kurang lebih 2× lipat, tetap kecil dalam format OGG/Opus atau AAC).
- Offset encoder (`encoderDelayMs`) harus identik pada kedua file dengan memotong/encode memakai pipeline yang sama.
- Pemisahan stem dilakukan sekali di tahap produksi (offline, 0 biaya runtime dan 0 kredit tambahan).
