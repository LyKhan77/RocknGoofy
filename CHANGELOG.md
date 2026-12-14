# Changelog

Semua perubahan penting pada Rock-n-Goofy dicatat di sini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), dan versi mengikuti [Semantic Versioning](https://semver.org/spec/v2.0.0.html): `MAJOR.MINOR.PATCH`.
- **PATCH** (`0.x.Y`): perbaikan bug, penyetelan, aset diganti tanpa fitur baru.
- **MINOR** (`0.X.0`): fitur atau konten baru yang kompatibel dengan save lama.
- **MAJOR** (`X.0.0`): perubahan yang memutus kompatibilitas save atau rilis 1.0.

## [Unreleased]

## [0.6.1] - 2026-12-14

Audit performa sebelum deploy (branch `perf/single-pass-glow-and-glb-textures`).

### Fixed
- Unduhan awal turun dari 12,7 MB ke 2,6 MB. Tekstur empat prop panggung (amp stack, speaker tower, road case, pyro canister) di-encode ulang ke JPEG: base color dan normal map 1024 px, metallic-roughness 512 px. Geometrinya tidak berubah, dan di layar prop tampak sama pada jarak shot normal.
- Performa: kerucut sorot lampu, kabut panggung, glow langit, efek Flow, dan cincin kejut Amp HUD tidak lagi memaksa three.js menyusun ulang program shader dua kali per frame. Di tier High, sampah memori per frame turun sekitar 31% dan waktu CPU per frame turun dari sekitar 7 ms ke 4 ms (diukur saat lagu berjalan). Tampilan tidak berubah karena semua material ini memakai blending additive.

### Changed
- Build kini gagal kalau ukuran file yang tercatat di `public/assets/manifest.json` tidak cocok dengan file asetnya, supaya angka budget aset tidak melenceng diam-diam.

## [0.6.0] - 2026-12-14

Fase 6b (branch `feat/cinematic-shots`, di atas `feat/festival-grounds`): Cinematic Shots. Menunggu play-test user sebelum merge.

### Added
- 10 sorotan kamera baru saat lagu dimainkan, sehingga total ada 21: drone tinggi di atas crowd menuju panggung, kamera yang naik melengkung dari belakang crowd, orbit lebar di depan panggung, track menyamping menembus crowd, pandangan dari menara FOH, orbit mengelilingi vokalis, dolly-zoom ke drummer, pandangan dari sisi atas panggung, pandangan dari atas deretan food truck (tier Medium ke atas), dan kamera yang naik di bawah bianglala.
- Kamera kini punya tiga jenis gerak baru selain geser lurus: crane (naik-turun melengkung), orbit (mengitari subjek), dan dolly-zoom (sudut lensa berubah selama gerak).
- Parameter `?shot=<nama>` kini mengulang gerakan shot dari awal, tidak lagi diam di titik awal.

### Changed
- Urutan sorotan kamera saat lagu dimainkan kini lebih bervariasi. Jenis shot yang sama (close-up band, crowd, udara, wide, area festival) tidak pernah muncul dua kali berturut-turut, dan setiap shot punya peluang separuh untuk dimainkan dengan arah gerak terbalik. Shot crowd bergoyang seperti kamera yang dipegang tangan, sedangkan shot udara, wide, dan area festival meluncur halus seperti drone. Opsi Reduce Shake tetap meredam semuanya.

## [0.5.0] - 2026-12-14

Fase 6 (branch `feat/festival-grounds`): Festival Grounds. Menunggu review dan play-test user sebelum merge.

### Changed
- Crowd tidak lagi berupa tabung: 7.500 penonton (Ultra) kini berbentuk siluet manusia dengan bahu, leher, pinggang, kaki, dan rambut. Proporsinya diambil dari 5 body type karakter band. Warna kaos, celana, dan kulit berbeda per orang. Lompat, headbang, dan angkat tangan dihitung di GPU mengikuti energi crowd, dan sebagian penonton berkerumun di dekat food truck serta instalasi seni.
- Di tier Low, crowd siluet memakai 3 dari 5 body type sehingga tambahan draw call tetap dalam budget Low.
- Bianglala kini berdiri di tanah dengan penyangga A-frame di sisi kanan-belakang lapangan. Palm berjajar di jalan masuk, kedua sisi, dan belakang panggung. Tiang lampu dan glow kota pindah ke dalam dan ke luar pagar, sehingga tidak ada lagi objek yang melayang di luar lantai.
- Lantai baja diganti tanah festival: rumput aus, jalur tanah terinjak di area crowd dan antar-zona, serta pasir di tepi lapangan sampai jauh ke horizon. Teksturnya CC0 dari Poly Haven (total 788 KB) dan diredupkan agar cocok dengan suasana malam. Bila tekstur gagal dimuat, tanah tetap tampil dengan warna dasar.

### Added
- Zona festival terisi:
  - deretan food truck dengan lampu gantung di kiri penonton;
  - dua instalasi seni orisinal di kanan (knob amp "Amp-to-11" raksasa dan menara pick gitar bercahaya);
  - FOH mixing tower di tengah penonton dan dua delay tower di scaffold;
  - tenda panggung kedua di kiri jauh;
  - backstage berisi tour bus, trailer, genset, dan tenda katering.
- Enam prop hero dimodel lewat skrip Blender (`scripts/blender/*.py`) dan dimuat sebagai GLB Draco kecil (total 42 KB): food truck, FOH tower, tour bus, tenda stage 2, knob Amp-to-11, dan menara pick.
- Semua prop zona statis digabung menjadi dua batch (permukaan dan glow) per tier aktif, sehingga tambahan draw call tetap dalam budget (High +20, Low +8 di shot wide).
- Pagar perimeter bertirai gelap mengelilingi lapangan, dengan celah gerbang masuk di belakang penonton.
- Dua lapis siluet gunung mengelilingi venue, paling tinggi di belakang panggung. Langit mendapat sisa senja magenta-jingga tipis di atas punggung gunung.
- Param URL `?shot=<nama>` mengunci kamera pada satu shot (wide, pit, crowd, gtr, bass, drums, singer, crane, back, reverse, skyline) untuk screenshot dan pengukuran performa.

## [0.4.0] - 2026-12-11

Fase 5 (branch `feat/adrenaline-flow`): Adrenaline Flow, fondasi scoring, perbaikan rig band. Menunggu review dan play-test user sebelum merge.

### Changed
- Gitaris dan bassist kini memegang instrumen dengan IK: tangan fret menggenggam neck dan tangan strum berada di atas pickup, untuk kelima body type. Bahu bisa maju sedikit supaya badan heavy tetap sampai.
- Strap mengikuti kedalaman dada dan perut. Neck dimiringkan ±40° (sebelumnya hampir tegak) sehingga tangan fret bekerja setinggi bahu.
- Tangan fret gitaris bergeser mengikuti lane yang dipukul pemain (lane 0 dekat nut, lane 4 dekat badan gitar), dan setiap hit memicu satu ayunan strum.

### Added
- Drummer kini memegang stik di kedua tangan, dan ujung stik benar-benar mendarat di drum:
  - tangan kanan menjaga tempo di ride, tangan kiri memukul snare mengikuti ketukan lagu;
  - `doubleCrash` memukul dua crash, `rapidFill` berkeliling tom.
- Drummer duduk 0.45 m lebih dekat ke kit supaya lengan dan stik sampai.
- Vokalis memegang mic di stand pada frasa bergantian.
- Aksi baru `micGrab`: mic diangkat dari klip, dibawa ke mulut, diarahkan ke penonton, lalu dikembalikan.
- **Fondasi scoring:**
  - skor, combo, dan AMP kini dihitung satu reducer murni (`scoring.ts`, ruleset `rg-score-2`);
  - setiap run menghasilkan log event yang bisa diputar ulang ke skor yang sama;
  - identitas chart (`chartId`) disiapkan untuk leaderboard online atau multiplayer nanti;
  - aturan skor 0.3.0 tidak berubah.
- Profil v4: high score disimpan per chart dan ruleset (akurasi, combo, full combo, Flow), lengkap dengan tanggal. High score lama tetap tersimpan di `legacyBests`. Skor Open Mic dan Tutorial ditandai tidak rankable.
- Layar hasil kini menampilkan rincian skor: Notes, Holds, Flow Cashed, Flow Lost, Peaks.
- **Adrenaline Flow (Band Relay):**
  - **Mengisi:** setiap Perfect/Great saat Overdrive mengisi satu sel gauge; 16 sel = READY.
  - **Memicu:** tombol SPECIAL (Enter / tombol Back di gamepad) memulai Flow selama 32 ketukan (16 s kalau BPM tidak diketahui).
  - **Bonus:** selama Flow, bonus ×2 (Full Band Peak ×3) masuk Flow Bank. Bank dicairkan kalau Flow selesai tanpa melewati batas salah.
  - **Gagal:** batas salah easy 7 / medium 6 / hard 5. Kalau terlewati, bank hangus, AMP kembali ke 5.5, dan relay kembali ke drummer.
  - **Relay:** BLAZE (drummer) → QUAKE (bassist) → SIREN (vokalis) → VOLT (gitaris) → FULL BAND PEAK.
  - **HUD:** gauge di panel AMP, banner elemen, Flow Bank, sisa salah, dan jalur relay.
  - Flow dimatikan di Tutorial.
  - **Highway ikut elemen saat Flow:**
    - BLAZE: lidah api biru di kedua rel;
    - QUAKE: retakan lava berdenyut per ketukan;
    - SIREN: gelombang suara menyapu turun;
    - VOLT: petir di pembatas lane (berubah bentuk ≤ 3×/detik);
    - Full Band Peak: semuanya sekaligus.
  - Warna deck, garis, dan gem ikut elemen. Bentuk gem dan ring target tetap memakai warna lane asli agar tetap terbaca.
  - Tier Low hanya menampilkan satu overlay. Mode Reduce Flashing menghentikan kedip dan denyut.
  - **Atraksi puncak tiap 4 s selama Flow, dengan spotlight kamera ke member giliran:**
    - drummer berdiri, memutar stik, lalu memukul dua crash;
    - bassist menghentak;
    - vokalis `micGrab`;
    - gitaris knee-slide solo;
    - Full Band Peak: keempatnya melompat.
  - Audio: SFX elemen saat mulai, pyro saat cash-out, ledakan amp saat break.

### Fixed
- Mic stand terbalik. Boom dulu mengarah menjauhi vokalis (ke penonton), dan badan mic meruncing ke arah grille. Sekarang stand menghadap vokalis, kapsul berada tepat di depan mulut, dan tingginya mengikuti body type vokalis. Mic kini bagian terpisah yang bisa dipegang.

## [0.3.0] - 2026-12-10

Redesign UI (Fase 4, branch `feat/ui-redesign`). Menunggu review dan play-test user sebelum merge.

### Added
- Layar **Options** (`#optionsScreen`): grup Gameplay (difficulty, skema tombol, sync), Video (quality), Audio (volume), Aksesibilitas, Controls. Esc / tombol B / Back kembali ke menu; D-pad menelusuri kontrol dan menggeser slider.
- Layar boot **Soundcheck**: menunggu font, model 3D props (GLB), kompilasi shader, dan efek suara sebelum menu tampil, tanpa waktu tunggu palsu. Tugas yang gagal atau lewat 10 detik ditandai dilewati. Diakhiri **PRESS ANY KEY TO PLUG IN** yang sekaligus menyalakan audio.

### Changed
- Setting pindah dari menu utama ke layar Options. Layar Controllers kembali ke Options.
- Menu utama didesain ulang menjadi **Festival Fence**: poster di pagar plywood (Set List, Quick Riff, Open Mic untuk lagu sendiri, Band Lineup, Gear & Picks), stensil OPTIONS, stiker Tutorial/Calibrate/Credits. Navigasi panah dan D-pad antar poster, papan poster diskalakan agar muat tanpa scroll. Drop MP3/WAV ke poster Open Mic.
- Kamera menu memakai satu shot tetap ke panggung (truss, LED wall, lampu) di atas pagar.
- Layar loading lagu memakai gaya Soundcheck: tiap langkah muat tampil sebagai checklist, meter LED bersegmen, dan tip.
- Set List bergaya **Tape Rack**: tiap lagu jadi kaset dengan strip warna tier; kaset keluar dari rak saat di-hover/fokus dan saat dipilih; deck kaset di panel detail dengan gulungan yang berputar sesuai tempo lagu selama preview berbunyi. Bintang digambar SVG. Tombol main menjadi "INSERT TAPE & PLAY".
- Layar **Credits** menjadi *End Credits Roll* gaya film konser: kredit bergulir di atas panggung sambil klip encore *Stage Dive Finale* diputar. Isinya apresiasi untuk tools, stack, dan AI yang membantu pengerjaan game (produser: Lee Khan; code co-written with Claude), daftar band fiktif dari setlist, dan disclosure AI dari `manifest.json`. Tahan Space/mouse = 4×, gamepad A men-toggle 4×, Esc/B kembali.
- Versi `package.json` 0.2.0 → 0.3.0.
- Tes unit instrumen diberi batas waktu 20 detik (build mesh penuh ±2.6 detik, tidak punya ruang di suite paralel).

## [0.2.0] - 2026-12-10

Setlist lagu bawaan (Fase 3, branch `feat/builtin-setlist`). Menunggu QC dengar dan play-test user sebelum merge.

### Added
- Setlist lagu bawaan: konfigurasi 12 lagu original baru (`scripts/audio/setlist.json`) dan pipeline offline `scripts/audio/build_song.py` (ElevenLabs Music → Demucs → OGG → chart grid-snap).
- 12 lagu original baru (total 13 dengan *Voltage Overload*), masing-masing dengan stem backing/guitar, chart Easy/Medium/Hard, dan klip preview: Warm-up *Garage Day Parade*, *Fuzzbeard Lullaby*, *Stompbox Boogie*, *Neon Highway*; Main *Voltage Overload*, *Sunburn Surf Patrol*, *Skate Ramp Riot*, *Checkerboard Chaos*, *Funky Fuzz Machine*; Headliner *Sakura Overdrive*, *Mosh Pit Meteor*, *Shred Tornado*; Encore *Stage Dive Finale*.
- Katalog lagu bawaan punya `tier` (Warm-up / Main Set / Headliner / Encore) dan `stars` (1–3).
- Layar **Rock & Goofy Set List** (`#setlistScreen`): daftar lagu per tier (judul, band, BPM, bintang) dan panel detail (durasi, jumlah not per difficulty, pilihan difficulty, Play/Back). Navigasi panah, D-pad, tombol A untuk main, tombol B / Esc untuk kembali.
- Preview lagu: klip 20 detik bagian paling keras tiap lagu (`preview.ogg`) diputar loop saat lagu dipilih.
- Pipeline: perintah `preview <id>`, cek kebocoran vokal (`check_vocals`, override `--allow-vocals`), dan `scripts/audio/register_songs.py` (manifest + katalog dari `setlist.json`).
- Gamepad: tombol B (indeks 1) mengirim `input:padBack` di luar gameplay.

### Changed
- Versi `package.json` 0.1.0 → 0.2.0.
- Tes e2e smoke memakai batas waktu 60 detik.
- Tombol tunggal *Voltage Overload* di menu diganti tombol Set List yang membuka layar Set List.
- Layar credits menyebut setlist original, bukan satu lagu.

## [0.1.0] - 2026-12-03

Baseline sebelum changelog dibuat (Fase 1 + Fase 2, merge `a961ff6`).

### Added
- Gameplay rhythm 5 lane dengan Easy/Medium/Hard, hold, chord, Overdrive, AMP-TO-11 dial 3D.
- Lagu original *Voltage Overload* (ElevenLabs + Demucs, chart tulis tangan), Demo Riff, Custom Song dengan auto-chart lokal.
- Venue festival, crowd, lighting Anime PBR/Cel + IBL, 7 instrumen procedural.
- Karakter Hybrid PBR: body loft procedural 5 body type, outfit 3 segmen (10 TOP, 8 BOTTOM, 7 FEET), Character Creator Layout A dengan navigasi keyboard/gamepad.
- Kalibrasi latency, rebinding tombol, dukungan gamepad, shop gear, layar credits dengan disclosure AI.

### Fixed
- Ukuran gitar tidak lagi berubah mengikuti Body Type.
