# ADR-0001: Cabut constraint single-file dan pindah ke Vite + TypeScript

Status: diterima, 2026-11-20. Menggantikan constraint di `PRD.md:13-18`.

## Konteks

`PRD.md` menetapkan "single-file, no build" sebagai hard constraint. Seluruh game kini ada di satu `index.html` 4216 baris dengan three r128 dari CDN. `GLTFLoader` dan `EffectComposer` r128 tidak tersedia dari CDN yang dipakai, sehingga jalur aset GLB (Genex, Blender) tidak bisa jalan. File sebesar itu juga tidak bisa dibagi kerjanya dan tidak punya test.

## Keputusan

- Vite + ES modules + `three` dari npm versi stabil terbaru.
- TypeScript `strict`.
- Migrasi bertahap, game tetap jalan di setiap commit.
- Vitest untuk logika murni dan satu Playwright smoke test.

## Alternatif ditolak

- Tetap single-file: memblokir GLB, test, dan skala.
- Rewrite total: berisiko kehilangan visual yang sudah dituning (haze, bobot shot, warna far-crowd).
- JS tanpa tipe: data model (spec karakter, gitar, manifest) butuh tipe agar aman diubah.

## Konsekuensi

- Ada langkah build dan `package.json`.
- Upgrade three dari r128 dapat menggeser tampilan. Mitigasi lewat screenshot baseline.
- Keluaran `dist/` statis, portabel ke host mana pun.
