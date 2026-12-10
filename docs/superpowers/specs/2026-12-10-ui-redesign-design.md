# Redesign UI: Menu Poster Fence, Boot Loading Soundcheck, Set List Tape Rack

- **Tanggal:** 2026-12-10
- **Status:** disetujui user 2026-12-10; diimplementasikan (v0.3.0, branch `feat/ui-redesign`)
- **Branch:** `feat/ui-redesign` (dari `main` @ `195d50f`, v0.2.0)
- **Mockup:** kanvas "Rock & Goofy UI Redesign Concepts" (artifact privat user): https://claude.ai/artifact/UfF5MiaoUCPeNWJkDsbqbi
  - Menu terpilih: artboard *Menu D2 · Festival Fence*
  - Boot loading: *Loading L1 · Soundcheck*
  - Set List: *Set List · Tape Rack* (interaktif)

## 1. Intent

User ingin UX menu lebih bagus, ada loading screen seperti game industri yang ikut membantu performa, dan halaman Set List yang kreatif (hover seperti kaset keluar).

Kondisi sekarang (dari kode):

- **Menu (`#menu` di `index.html`):** 3 panel bertumpuk dengan ±25 kontrol sekaligus (main, difficulty, quality, band, gear, controllers, tutorial, calibrate, credits, key scheme, 4 toggle aksesibilitas, 4 slider).
  - Overflow 20px di 1280×720 (740/720).
  - Overlay `.screen` 93–98% gelap menutup panggung 3D yang tetap di-render.
  - Tidak ada navigasi gamepad di menu utama (hanya Set List dan Band yang mendengar `input:padNav`).
- **Tidak ada boot loading.** Menu langsung tampil saat:
  - 4 prop GLB masih dimuat fire-and-forget (`src/venue/props.ts:118`), jadi muncul tiba-tiba (pop-in) setelah menu tampil;
  - shader dikompilasi saat frame pertama yang butuh;
  - font (`@fontsource` Anton/Barlow) belum tentu siap.
- **Loading lagu** (`#loading`, "Charting the Riff") hanya satu baris teks plus bar.
- **Set List** (`#setlistScreen`, v0.2.0) berfungsi baik, tapi barisnya berupa tombol biasa.

## 2. Goals

1. **Menu utama = "Festival Fence" (D2).**
   - Poster wheatpaste di pagar plywood hitam, dengan panggung 3D asli terlihat di atas pagar.
   - Maksimal 6 poster plus 3 stiker, menggantikan ±25 kontrol.
2. **Layar Options baru** menampung semua setting yang keluar dari menu.
3. **Boot loading "Soundcheck" (L1).**
   - Menunggu kerja nyata: font, GLB, kompilasi shader, decode SFX.
   - Diakhiri gate **PRESS ANY KEY** yang sekaligus membuka `AudioContext`.
4. **Loading lagu** memakai bahasa visual Soundcheck: checklist langkah, meter LED, tips.
5. **Set List "Tape Rack":**
   - baris jadi kaset di rak;
   - hover/fokus = kaset keluar;
   - pilih = kaset masuk deck, gulungan berputar sesuai BPM.
6. **Menu muat tanpa scroll di 1036×695 (viewport e2e), 1280×720, dan 1920×1080.**
7. **Keyboard dan gamepad bisa menjalankan seluruh alur menu:** Menu → Set List/Options/Band/Gear → main.

## 3. Non-goals

- Transisi kamera "terbang melewati pagar" ke panggung. Cukup pagar turun via CSS (§7.2).
- Aset SFX baru (mis. bunyi "klak" kaset). Pakai `audio:uiClick` yang ada.
- Musik latar di menu.
- Logo di tekstur LED wall 3D. Logo berupa teks HTML di atas area panggung.
- Layout khusus mobile/touch atau portrait.
- Terjemahan string baru. Label menu saat ini memang hard-coded English; tetap begitu.
- Mengubah gameplay, chart, atau `session.ts` selain yang disebut di §7.5.

## 4. Anti-goals (gagal walau "jalan")

- Loading screen yang **menambah** waktu tunggu: durasi minimum palsu atau progress palsu. Progress hanya dari tugas yang benar-benar selesai.
- Boot yang **macet** karena satu aset gagal (GLB 404, decode gagal). Tugas gagal ditandai dilewati, boot lanjut.
- Poster yang sulit dibaca: rotasi > 3°, atau kontras teks di bawah 4.5:1 (body) / 3:1 (≥24px).
- Alur yang sudah ada rusak:
  - e2e smoke;
  - fokus = preview di Set List;
  - klik kedua/Enter = mulai;
  - Esc/B = kembali.
- Gerak berlebih saat `prefers-reduced-motion` atau Reduce Flashing aktif.

## 5. Constraints

- **Stack:** TypeScript + DOM vanilla + Vite. Tanpa dependency baru.
- **Gaya:** token di `src/ui/tokens.css` (ink/magenta/volt/cyan/paper, Anton/Barlow, border 3px + hard shadow).
  - Hard offset shadow sah: dunia visual game ini memang neobrutalist.
- **ID DOM yang dibaca `ScreenManager` dan e2e tetap dipertahankan.** Elemen boleh pindah tempat; `el(id)` tetap menemukannya.
- **three r174:**
  - `WebGLRenderer.compileAsync(scene, camera)` tersedia (sudah dicek di `node_modules/three/src/renderers/WebGLRenderer.js:1039`).
  - Tanpa `KHR_parallel_shader_compile`, kompilasinya tetap berjalan tetapi bisa memblokir.
- **Browser:**
  - `AudioContext` butuh gesture pengguna untuk `resume()`.
  - Decode (`decodeAudioData`) jalan walau context masih suspended.
- **Validator manifest** menolak file baru tak terdaftar di `public/assets/`. Desain ini tidak menambah aset.
- **Versi:** fitur baru, jadi **0.3.0**. `CHANGELOG.md` dan `TODO.md` diperbarui tiap slice (aturan proyek).

## 6. Approaches yang dipertimbangkan

**Menu (6 konsep di kanvas):**

| Konsep | Isi | Trade-off |
|---|---|---|
| A Live Stage | Menu vertikal kiri + panggung kanan | Paling familiar, paling generik |
| B Pedalboard | 5 stompbox = 5 lane | Paling khas kontrol, maks 5 aksi |
| C Amp Head | Panel amp, knob = navigasi | Taktil, affordance mouse lemah |
| **D Gig Poster Wall** | Dinding flyer; poster = aksi | **Dipilih user.** Paling "goofy", rawan ramai |
| E Note Highway | Menu di strike line | Mengajar kontrol, teks perspektif sulit |
| F Taped Setlist | Kertas setlist spidol | Hangat, font tulisan tangan berisiko |

**Latar D:**

| Opsi | Isi | Trade-off |
|---|---|---|
| D1 Rolling Shutter | Poster di rolling door; 3D dijeda di menu | Paling ringan, panggung tak terlihat |
| **D2 Festival Fence** | Poster di pagar; panggung 3D terlihat di atas | **Dipilih user.** Identitas 3D tetap, ruang poster ±490px |

**Loading:**

| Opsi | Trade-off |
|---|---|
| **L1 Soundcheck** | **Dipilih user untuk boot.** Saran saya: bahasa visualnya juga dipakai di loading lagu, user belum mengoreksi |
| L2 Tape Deck | Tidak dipakai. Tema kaset cukup di Set List |
| L3 Tuner | Tidak dipakai |

**Set List:** Tape Rack disetujui user.

## 7. Desain

### 7.1 Arsitektur informasi

**Menu (pagar):**

| Elemen | ID (tetap/baru) | Aksi |
|---|---|---|
| Poster besar "TONIGHT! 13-SONG SET" + stempel PLAY | `#btnSetlist` (tetap) | Buka Set List |
| Poster "QUICK RIFF" | `#btnDemo` (tetap) | Demo Riff |
| Poster "OPEN MIC NIGHT" + zona drop | `#btnPick`, `#drop`, `#filename`, `#file` (tetap, pindah ke poster) | Custom Song: klik untuk pilih file, atau drop MP3/WAV ke poster |
| Poster "BAND LINEUP" | `#btnBand` (tetap) | Layar Band |
| Poster "GEAR & PICKS" | `#btnGear` (tetap) | Layar Gear |
| Stensil "OPTIONS" | `#btnOptions` (baru) | Layar Options |
| Stiker TUTORIAL / CALIBRATE / CREDITS & AI | `#btnTutorial`, `#btnCalibrate`, `#btnCredits` (tetap) | Seperti sekarang |

**Options (layar baru `#optionsScreen`, `ScreenId` `'options'`).** Elemen yang ada dipindah apa adanya beserta ID-nya:

| Grup | Isi |
|---|---|
| Gameplay | `#diffRow` (difficulty untuk Quick Riff/Custom Song; tetap tersinkron dengan `#setDiffRow`), `#schemeRow`, slider `#offset` + `#offsetVal` |
| Video | `#qualRow`, `#qualHint` |
| Audio | `#volMusic`, `#volSfx`, `#volVoice` |
| Aksesibilitas | `#btnReduceFlash`, `#btnReduceShake`, `#btnSubtitles`, `#btnLocale` |
| Controls | `#btnPad` (layar Controllers) |
| — | Hint kontrol (sustain, Amp Dial 10+, Esc/R, 5 bentuk gem) dari panel 3 lama |

Kembali: tombol `#btnOptionsBack`, Esc, atau gamepad B (`input:padBack`) → menu. Tampilan Options memakai panel yang sudah ada (`.panel`), satu kolom grup. Tidak ada mockup; itu keputusan saya.

### 7.2 Menu "Festival Fence"

**Lapisan, dari belakang ke depan:**

1. **Canvas 3D**, terlihat di sepertiga atas. Background `#menu` tidak lagi memakai overlay `.screen` 93%: area atas transparan dengan scrim tipis.
2. **Logo** "ROCK & GOOFY!!!" (Anton, volt, shadow 5px) di tengah atas, di depan area LED wall.
3. **Pagar**, full-bleed dari ±32% tinggi layar sampai bawah.
   - Plywood hitam dengan sambungan tiap ±320px dan tepi atas 6px hitam.
   - Light spill statis (radial magenta/cyan/kuning lemah).
4. **Kluster poster** didesain di kanvas 1280×720 lalu diskalakan utuh: `scale = min(innerWidth/1280, innerHeight/720)`, berjangkar bawah-tengah, dihitung ulang saat `resize`.
   - Di 1036×695 skalanya 0.81, tanpa scroll.
   - Latar pagar tetap full-bleed di rasio layar apa pun.

**Kamera:** selama `store.phase === 'menu'`, `Director` memakai satu shot tetap ("menu shot") yang membingkai truss + LED wall + lampu di sepertiga atas, bukan rotasi shot acak. Nilai posisi/fov diserahkan ke builder; lihat dengan screenshot. Sapuan lampu dari sistem lampu 3D yang ada; tidak ada animasi kerucut CSS.

**Poster** (ukuran di kanvas desain, mengikuti mockup D2):

- Poster besar 400×430, magenta halftone + paper, stempel PLAY volt.
  - Teks: "TONIGHT!", "13-SONG SET", "WARM-UP · MAIN · HEADLINER · ENCORE", "Featuring The Tin Can Kids, Fuzzbeard, Chrome Coyote, Kiki Voltage & The Goofs and more."
  - Jumlah lagu dari `BUILTIN_SONGS.length`.
- Quick Riff 250×190 volt; Band Lineup 250×190 magenta; Open Mic 260×300 cyan; Gear 200×220 paper.
- Rotasi poster −2.5°…+2.5°.
- Stensil OPTIONS: teks paper langsung di pagar.
- Stiker: kotak kecil miring ≤5°.

**Interaksi:**

- **Hover/fokus:** poster lurus (rotate 0) + `scale(1.04)` + naik ke depan, 220ms `cubic-bezier(.2,1.3,.4,1)`. Ring fokus volt 3px untuk `:focus-visible`.
- **Keyboard:** panah memindah fokus mengikuti urutan geometris poster (mis. kiri/kanan antar kolom, atas/bawah dalam kolom; peta tetangga statis). Enter/Space mengaktifkan.
- **Gamepad:** `input:padNav` memindah fokus dengan peta yang sama, `input:padConfirm` mengklik, mengikuti pola `SetlistScreenView`. Saat menu tampil, poster besar mendapat fokus.
- **Drop file:** drag-over pada poster Open Mic memberi highlight dashed volt. Handler drop yang sekarang dipindah ke elemen poster.
- **Saat menu tampil:** kluster poster naik dari balik bawah pagar (`translateY(110%)` → 0, 300ms ease-out). Ini animasi masuk saja, jadi pindah layar tidak tertunda. Dengan reduced-motion: langsung, tanpa animasi.

### 7.3 Boot loading "Soundcheck"

Layar baru `#bootScreen` (`ScreenId` `'boot'`), ditampilkan pertama di `main.ts` sebelum routing photo/band/menu.

**Tugas:**

| Baris (copy pemain) | Tag kecil | Kerja nyata |
|---|---|---|
| Hanging the banners | FONTS | `document.fonts.ready` |
| Rigging the amp stacks | GLB PROPS | Promise baru `ready` di sistem props = `Promise.all` dari semua `loadTemplate` |
| Warming up the lights | SHADER COMPILE | Setelah props siap: `renderer.compileAsync(venueScene, camera)`, lalu satu render frame di balik layar boot (pass post-processing ikut terkompilasi) |
| Arming the sound effects | AUDIO BUFFERS | `preloadCoreSfx()` mengembalikan `Promise.all` dari `fetchAndDecode` yang sudah ada |

**Aturan runner** (modul kecil murni, mis. `src/ui/bootTasks.ts`, diuji unit):

- Tugas jalan berurutan sesuai tabel.
- Status tiap baris: `pending`, `active`, `done`, atau `skipped`.
- Tugas yang throw/reject atau melewati batas waktu 10 detik → `skipped`, lanjut ke tugas berikut.
- Progress = tugas selesai (`done` + `skipped`) / 4. Meter LED 20 segmen: cyan 0–40%, volt 40–65%, magenta sisanya.
- Tanpa durasi minimum.

**Tampilan** sesuai mockup L1:

- Judul "SOUNDCHECK";
- subjudul "Check one, two. The crew is getting the stage ready.";
- checklist 4 baris;
- meter LED;
- satu tip acak dari hint yang sudah ada;
- siluet mic stand di bawah lampu sorot (SVG inline statis).

**Gate:**

- Setelah semua tugas selesai, tombol **PRESS ANY KEY TO PLUG IN** aktif.
- `keydown` apa saja, `pointerdown`, atau tombol A gamepad memanggil `audio.init()` (resume) dan `audio:uiClick`.
- Lalu routing seperti sekarang: photo (first run) → band (first run) → menu.
- Gate selalu muncul di setiap muat halaman, karena audio wajib gesture. Ini pola standar "Press Start".

### 7.4 Loading lagu

`#loading` dibuat ulang dengan gaya Soundcheck. **`session.ts` tidak diubah.**

- `ScreenManager` menyimpan daftar teks `loading:progress` untuk muatan ini:
  - teks baru → baris sebelumnya ditandai selesai, baris baru jadi aktif;
  - daftar dikosongkan setiap `#loading` ditampilkan.
  - Teks error ("… falling back to Demo Riff") tampil sebagai baris aktif biasa.
- `#barFill` menjadi meter LED via `repeating-linear-gradient` bersegmen. Lebarnya tetap dari `pct`.
- Judul tetap "CHARTING THE RIFF" (copy yang ada). Satu tip acak.

### 7.5 Set List "Tape Rack"

Restyle `#setlistScreen`. **Struktur, ID, dan perilaku v0.2.0 tetap:**

- fokus = pilih + preview (debounce 250ms);
- klik pertama memilih;
- klik kedua / Enter / A = mulai;
- Esc / B / Back = menu.

**Daftar:**

- `.setSong` menjadi kaset: kotak paper, border 3px, garis warna tier 10px di kiri (`data-tier` baru pada tombol).
  - Warna tier: warm-up cyan, main volt, headliner magenta, encore danger.
- Isi baris: judul Anton, band, BPM (tabular-nums), bintang SVG.
- Tiap baris duduk di "slot" rak gelap. `.setTier` menjadi label rak berwarna tier.
- **Hover/fokus:** `translateX(28px) rotate(-1.2deg)` + shadow, 240ms `cubic-bezier(.2,1.5,.4,1)`.
- **Terpilih** (`aria-current="true"`): `translateX(56px)` + outline magenta.
- Daftar tetap bisa di-scroll (`max-height` sekarang). Baris terfokus tetap di-scroll ke dalam view (perilaku yang ada).

**Panel detail:**

- Kaset besar di atas judul: label paper berisi judul dan band, strip warna tier, dua gulungan SVG.
- Gulungan berputar dengan `animation-duration: (240 / bpm)s`: 4 ketukan per putaran, di-set lewat CSS custom property saat `select()`.
- Gulungan dan EQ bar kecil "PREVIEW · 20 S" hanya bergerak saat audio preview benar-benar memutar (`playing`); berhenti saat `pause`/`stop`.
- `#btnSetPlay` berlabel "INSERT TAPE & PLAY".

### 7.6 Motion dan aksesibilitas

- **`prefers-reduced-motion: reduce`:** tanpa transform/rotasi hover, tanpa poster naik, tanpa putaran gulungan, tanpa EQ bar. Highlight tetap (warna/outline).
- **Reduce Flashing:** tidak ada kedip baru. Satu-satunya pulsa (baris aktif boot) ≤ 1.2 Hz.
- **Kontras:** ink di atas volt/cyan/paper/magenta lolos 4.5:1. Paper di atas magenta hanya untuk judul ≥ 42px dengan shadow hitam (≥ 3:1).
- Semua kontrol `<button>`/`<input>` asli, `aria-label` untuk yang ikonik. Meter LED `role="progressbar"` dengan `aria-valuenow`.

## 8. Testing

- **Unit:**
  - runner boot (urutan, skip saat reject, skip saat timeout, progress);
  - pemetaan tetangga fokus poster;
  - teks/daftar loading lagu bila diekstrak jadi fungsi murni.
- **e2e smoke** (diperbarui):
  - boot tampil → tombol gate aktif → tekan tombol → menu;
  - poster-poster ada;
  - tombol Options membuka `#optionsScreen` yang berisi `#qualRow`, `#volMusic`, `#btnReduceFlash`, `#btnLocale` (langkah smoke yang sekarang memakai elemen itu harus membuka Options dulu);
  - alur Set List yang ada tetap lulus.
- **Visual:** screenshot menu, Options, boot, loading lagu, Set List di 1036×695, 1280×720, 1920×1080. Gagal bila ada scroll di menu atau teks terpotong.
- `npm test`, `npm run build`, `npx playwright test` hijau di tiap slice.

## 9. Urutan slice (usulan untuk rencana)

1. Layar Options + pemindahan setting. Menu lama masih tampil; e2e disesuaikan.
2. Menu Festival Fence: layout, skala, navigasi keyboard/gamepad, drop file, menu shot kamera.
3. Boot Soundcheck: runner, `ready` props, `compileAsync`, preload SFX ber-Promise, gate.
4. Loading lagu bergaya Soundcheck.
5. Set List Tape Rack.
6. QC visual, CHANGELOG 0.3.0, TODO.

## 10. Keputusan saya (mohon dicek)

- Difficulty pindah ke Options > Gameplay. Set List tetap punya pemilih sendiri (sudah tersinkron).
- Options tanpa mockup, memakai panel yang ada.
- Gate PRESS ANY KEY muncul setiap muat halaman.
- Kamera menu = satu shot tetap, bukan transisi terbang.
- Tanpa SFX hover baru.
- Batas waktu per tugas boot 10 detik.
- Versi 0.3.0.

## 11. Diserahkan ke builder

- Nilai shot kamera menu.
- Peta tetangga poster.
- Daftar tip.
- Copy poster minor (dengan semangat mockup, tanpa klaim fitur yang tidak ada).
- Cara mengakses `venueScene`/kamera/props dari `SceneHost` untuk tugas boot.

## 12. Risiko

- `compileAsync` bisa lama di GPU lemah tanpa ekstensi parallel compile. Dibatasi timeout, lalu dilewati.
- Skala kluster poster di rasio ekstrem (ultra-wide) menyisakan banyak pagar kosong di kiri-kanan. Ini dapat diterima.
- e2e berubah cukup banyak (gate boot + Options).
