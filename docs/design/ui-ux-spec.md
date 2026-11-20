# UI/UX Spec

## 1. Arah

**Gig-poster + amp-panel.** Font display condensed, tekstur halftone, stiker dan kertas sobek, aksen outline neon. Palet dan token dari [art-bible](art-bible.md).

UI tetap berupa **DOM overlay** di atas canvas WebGL (`#ui-layer`), karena aksesibilitas, i18n, dan layout responsif lebih mudah dibanding UI di dalam canvas.

## 2. Token

Disimpan sebagai CSS variables di `src/ui/tokens.css`.

- Warna: `--ink`, `--ink-2`, `--magenta`, `--volt`, `--cyan`, `--paper`, `--danger`.
- Tipografi: display **Anton** (OFL, self-hosted), body **Barlow** (OFL, self-hosted). Tanpa CDN font agar offline-safe.
- Spacing skala 4 px. Radius kecil dan tegas. Outline neon 2 px.
- Motion: durasi 120/240/400 ms. Semua motion non-esensial dimatikan oleh "Kurangi kedipan" atau `prefers-reduced-motion`.

## 3. Alur layar

```
Boot -> Peringatan fotosensitivitas (run pertama) -> Band Lineup (run pertama)
     -> Menu utama -> Pilih lagu -> Play (HUD) <-> Pause -> Hasil -> Gear
                   -> Band (re-roll, Character Creator)
                   -> Gear (gitar, NeckSkin, wardrobe)
                   -> Custom Song
                   -> Tutorial
                   -> Kalibrasi
                   -> Settings (grafis, audio, kontrol, aksesibilitas)
```

Semua layar bisa dinavigasi dengan keyboard dan gamepad (urutan fokus eksplisit, `Esc` atau tombol B untuk kembali).

## 4. HUD

```
+------------------------------------------------------+
| SCORE 000000        COMBO x12           MULT x3      |
|                                                      |
|              (panggung dan band terlihat)            |
|                                                      |
|  [AMP DIAL]         ___ highway (fretboard) ___      |
|   0..11            | lane | lane | lane | lane | lane |  [callout]
+------------------------------------------------------+
```

- **Amp Dial:** jarum analog di knob amp, skala 0–11, zona merah di ≥ 10. Jarum bergetar saat combo naik. Pada gagal, dial meledak (animasi).
- **Callout:** teks goofy yang muncul dekat highway, key i18n, durasi pendek.
- **Gem:** bentuk unik per lane (lingkaran, segitiga, kotak, belah ketupat, bintang) plus warna.
- HUD di-update lewat dirty flag (`flushHud`), tidak per frame.

## 5. Layar penting

- **Band Lineup:** tiga kartu NPC (re-roll, kunci), satu kartu Gitaris (buka Character Creator), tombol "Mulai Manggung".
- **Character Creator:** preview 3D, daftar slot (body, skin, hair + warna, wajah, outfit + tint, accessory, nama). Tombol reset ke preset Kiki.
- **Gear:** tab gitar, NeckSkin, wardrobe. Item terkunci menampilkan harga dalam Picks.
- **Hasil:** grade, skor, combo maksimum, Picks yang didapat, tahap crowd tertinggi.
- **Settings > Grafis:** Auto / Low / Medium / High / Ultra, plus indikator tier aktif dan alasannya. Perubahan diterapkan tanpa reload.

## 6. Aksesibilitas UI

- Kontras teks minimal 4.5:1 pada token yang dipakai.
- Fokus terlihat jelas. Target klik minimal 44 px.
- Peringatan fotosensitivitas tidak bisa dilewati pada run pertama.
- Subtitle announcer dengan ukuran yang bisa diatur.
- Semua string lewat `i18n`. Tidak ada string literal di komponen.

## 7. Debug overlay

`?debug=perf` menampilkan fps, frame time p95, draw call (`renderer.info`), tier aktif, dan render scale. Hanya aktif lewat query string.
