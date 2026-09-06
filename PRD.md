# Product Requirements Document (PRD)

**Project:** Single-File 3D Rhythm Game (Guitar Hero Clone)

**Platform:** Web Browser (Desktop-first)

**Stack:** Single-File HTML5, Three.js (CDN), Web Audio API, Vanilla CSS/JS

---

## 1. Project Overview & Constraints

Aplikasi ini merupakan game ritme 3D berbasis web yang terinspirasi dari *Guitar Hero*. Seluruh kode (logika game, rendering visual 3D, decoding audio, analisis ketukan, dan UI/HUD) berjalan sepenuhnya di sisi klien (*client-side*) dalam **satu file `.html` mandiri** tanpa ketergantungan backend, proxy server, atau pipeline build (*bundler*).

### Technical Constraints

* **Single HTML Distribution:** Semua script, stylesheet, dan markup terangkum dalam satu file teks. Dependensi eksternal terbatas pada Three.js core dan modul kontrolnya melalui CDN umum.
* **Pure Client-Side Audio:** Tidak ada server pemrosesan audio. Sumber audio berasal dari file lokal pengguna (`.mp3`/`.wav`) atau synthesizer prosedural internal.
* **Performance Budget:** Target frame rate 60 FPS pada monitor standar dengan latensi audio-ke-visual di bawah 20 ms.

---

## 2. Visual & Aesthetic Design (Metallica / Thrash Metal)

Antarmuka dan grafis 3D mengadopsi tema konser heavy metal stadium dengan tipografi tegas bersudut, efek pencahayaan dinamis, dan palet warna terkurasi.

### Color Palette Specification

| Hex Code | Nama Peran | Implementasi UI / 3D |
| --- | --- | --- |
| `#0d1321` | Void Navy (Base) | Latar langit panggung, struktur truss baja, base background HUD |
| `#ba1200` | Blood Crimson (Accent) | Danger zone pada Rock Meter, efek aura multiplier 4x, strobo panggung |
| `#f2f4f3` | Bone Silver (Light) | Tipografi skor/angka, receptor ring target, specular highlight |
| `#467599` | Stadium Steel (Secondary) | Wireframe highway, truss accent, balok lampu sorot panggung |

### 3D Concert Environment (Procedural Three.js)

1. **Panggung & Rigging:**
* Struktur rangka atap panggung (*truss grid*) menggunakan silinder baja geometris bermaterial `MeshStandardMaterial` metalik gelap (`#0d1321`).
* Tumpukan kabinet amplifier gitar (Marshall-style) di sisi kiri dan kanan *highway*.


2. **Dynamic Volumetric Spotlights:**
* 6 kerucut cahaya semi-transparan (`ConeGeometry`) dengan rotasi acak terkontrol.
* Lampu berganti warna antara `#ba1200` dan `#467599`. Strobo putih (`#f2f4f3`) terpicu saat mendeteksi lonjakan energi bass tinggi.


3. **Animated Silhouette Crowd:**
* Penonton di bagian bawah panggung dirender via `InstancedMesh` (500–1.000 instans siluet).
* Transformasi translasi Y (lompat) dan rotasi X (*headbanging*) dipetakan secara matematis terhadap BPM/energi audio.



### 5-Lane Highway & Note Gems

* **Highway Perspective:** Bidang miring miring 35°–45° menghadap kamera dengan efek *fog* yang memudar di horizon.
* **Lane Layout & Note Colors:**
* **Lane 1 (Kiri Ekstrem):** `#467599` (Deep Blue)
* **Lane 2 (Tengah Kiri):** `#ba1200` (Blood Crimson)
* **Lane 3 (Tengah):** `#f2f4f3` (Silver Chrome)
* **Lane 4 (Tengah Kanan):** Amber Gold (Penyeimbang visibilitas)
* **Lane 5 (Kanan Ekstrem):** Cyan Highlight


* **Note Types:**
* **Single Gem:** Bentuk berlian/silinder pipih 3D bersudut tajam.
* **Sustain Note (Note Panjang):** Kepala gem diikuti pita transparan (*extruded ribbon*) di sepanjang lane, diakhiri dengan penutup *tail-cap*.



---

## 3. Audio Ingestion & Beat Extraction Engine

Game membutuhkan jadwal ketukan yang telah dihitung sebelum lagu mulai berjalan (*pre-computed onset chart*).

```
[Audio Input] 
      │
      ├──> A. Local File (.mp3 / .wav) ──> AudioContext.decodeAudioData()
      │
      └──> B. Built-in Synth Demo ─────> Prosedural Pattern Buffer
                                                  │
                                                  ▼
                                      [Offline Analysis Pipeline]
                                                  │
                                                  ├── Filter Split (5 Band)
                                                  ├── Spectral Flux / RMS Peak
                                                  └── Sustain Tail Duration Scan
                                                  │
                                                  ▼
                                      [Game Note Chart Array]

```

### Audio Source Options

1. **File Input (MP3/WAV):**
* Drag-and-drop area atau tombol upload standar.
* File dibaca via `FileReader.readAsArrayBuffer()` dan didekode via `AudioContext.decodeAudioData()`.


2. **Built-in Metal Riff Demo:**
* Modul synthesizer mini menggunakan Web Audio API Oscillator (Sawtooth + Distortion WaveShaperNode) dan Noise Buffer untuk snare/kick.
* Menghasilkan loop thrash metal 30 detik secara instan tanpa perlu memuat aset audio eksternal.



### Pre-computation & Frequency Separation

Audio buffer mentah dipindai secara offline dalam 1–3 detik komputasi dengan membagi spektrum ke 5 jalur:

| Lane | Rentang Frekuensi | Target Instrumen | Sensitivitas Deteksi |
| --- | --- | --- | --- |
| **Lane 1** | 40 – 120 Hz | Kick drum & sub-bass | Ambang energi tinggi |
| **Lane 2** | 120 – 380 Hz | Rhythm guitar & low bass riff | Ambang flux menengah |
| **Lane 3** | 380 – 1.600 Hz | Snare, vokal agresif | Peak threshold tajam |
| **Lane 4** | 1.600 – 4.500 Hz | Lead guitar / solo crunch | RMS menengah-tinggi |
| **Lane 5** | 4.500 – 16.000 Hz | Hi-hat, ride, cymbal crash | High-pass transient |

### Sustain Note Detection

* Jika energi pada frekuensi tertentu bertahan di atas ambang batas kontinuitas selama $\ge 250\text{ ms}$, note tersebut didefinisikan sebagai *sustain note*.
* Properti note: `{ time: startSec, duration: lengthSec, lane: laneIndex, isSustain: true }`.

### Difficulty Scaling

* **Easy:** Hanya memetakan Lane 1 dan 3 (Kick + Snare). Jeda minimum antar-note 300 ms. Tanpa sustain note.
* **Medium:** Menggunakan Lane 1, 2, dan 3. Jeda minimum 180 ms. Sustain note sederhana aktif.
* **Hard/Expert:** Seluruh 5 Lane aktif. Jeda minimum 90 ms. Chord (2 note bersamaan) dan sustain note aktif penuh.

---

## 4. Gameplay Mechanics & Interaction

### Input Scheme

Sistem mendukung dua konfigurasi input keyboard:

* **Ergonomis (Dua Tangan - Default):** `D` (L1), `F` (L2), `J` (L3), `K` (L4), `L` (L5).
* **Klasik Satu Tangan:** `A` (L1), `S` (L2), `D` (L3), `F` (L4), `Space` (L5).

### Timing Windows & Hit Scoring

Presisi input dihitung dari selisih waktu (`$\Delta t$`) saat tombol ditekan terhadap target waktu note di receptor line:

| Penilaian | Window Waktu ($\Delta t$) | Poin Dasar | Pengaruh Rock Meter |
| --- | --- | --- | --- |
| **PERFECT** | $\le \pm 45\text{ ms}$ | 100 pt | $+4\%$ |
| **GREAT** | $\le \pm 90\text{ ms}$ | 50 pt | $+2\%$ |
| **OK** | $\le \pm 140\text{ ms}$ | 25 pt | $+0.5\%$ |
| **MISS** | $> 140\text{ ms}$ / Note lewat | 0 pt (Streak reset) | $-6\%$ |

### Sustain Note Evaluation

* **Inisiasi:** Pemain harus menekan tombol dalam window *Hit* pada note pembuka.
* **Hold Phase:** Tombol harus tetap ditahan selama durasi ekor berjalan. Setiap 50 ms tombol ditahan, skor bertambah secara kontinu (+5 pt) dan partikel percikan muncul di receptor.
* **Release:** Melepas tombol sebelum 80% durasi ekor berakhir memotong skor sisa sustain (dihitung *Incomplete Hold*).

### Rock Meter & Multiplier Progression

* **Rock Meter:** Rentang 0% hingga 100%. Dimulai dari 50%. Jika mencapai 0%, status lagu berubah menjadi **FAILED** (audio dimatikan, penonton menyoraki).
* **Combo Multiplier:**
* 1x (0–9 streak)
* 2x (10–19 streak)
* 3x (20–29 streak)
* 4x (30+ streak) $\rightarrow$ Mengaktifkan bingkai api merah (`#ba1200`) di sisi HUD.



---

## 5. Software Architecture & Implementation Blueprint

```
index.html
├── <head>
│   ├── Inline CSS (Metallica HUD, Stencil Fonts, Layout Grids)
│   └── CDN Script: Three.js (r128+)
│
└── <body>
    ├── UI Container (#ui-layer)
    │   ├── Upload & Song Selection Modal (Difficulty Selector, Demo Button)
    │   ├── In-Game HUD (Score, Rock Meter, Streak Multiplier, Hit Feedback)
    │   └── Game Over / Victory Summary
    │
    ├── 3D Canvas (#webgl-canvas)
    │
    └── <script> (Game Core Logic)
        ├── Module: AudioManager (Decode, Synthesizer, Web Audio Clock Sync)
        ├── Module: BeatExtractor (FFT, Filter, Onset & Sustain Detection)
        ├── Module: World3D (Scene, Rigging, Moving Lights, Crowd Instancing)
        ├── Module: Highway3D (Fretboard, Receptor Rings, Object Pooler)
        ├── Module: InputManager (Keydown/Keyup listeners, Touch fallback)
        └── Module: Engine (Game loop, Delta time, State machine)

```

### Performance & Memory Guidelines

* **Zero Allocation During Gameplay:** Tidak ada pembuatan instance `new THREE.Mesh` atau array baru di dalam loop `requestAnimationFrame`.
* **Object Pooling:** Highway menggunakan pool tetap berisi 100 mesh gem dan 30 mesh ribbon sustain yang posisinya diperbarui via matriks transformasi.

---

## 6. Acceptance Criteria

1. **Self-Contained Execution:** File `index.html` dapat dijalankan langsung di Chrome/Edge/Firefox modern melalui protokol `file://` atau server lokal tanpa error CORS pada library CDN Three.js.
2. **Instant Playability:** Menekan tombol "Play Demo Riff" langsung menginisialisasi audio synth internal, memproses chart, dan memulai gameplay dalam waktu kurang dari 2 detik.
3. **Synchronization Accuracy:** Note tiba di receptor line persis saat suara ketukan instrumen terdengar (drift koreksi di bawah 15 ms).
4. **Interactive Responsiveness:** Sistem mendeteksi *single tap*, *chord* (2 tombol serentak), serta mekanisme tahan-lepas pada *sustain note* secara akurat.