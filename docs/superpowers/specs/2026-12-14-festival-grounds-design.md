# Festival Grounds — Desain (Fase 6)

**Status:** disetujui user 2026-12-14; diimplementasikan (v0.5.0, branch `feat/festival-grounds`), menunggu review dan play-test user.

## 1. Intent

Map festival sekarang terasa seperti sandbox: satu lantai baja 160×160, sisi kiri-kanan crowd kosong, backstage tipis, dan objek jauh (bianglala, palm, tiang lampu) berdiri di luar tepi lantai. User ingin venue utama terasa seperti **lokasi festival yang utuh**, dengan referensi suasana Coachella: festival gurun, lapangan rumput datar, deretan palm, gunung di horizon, bianglala, tenda panggung kedua, instalasi seni besar.

User juga menilai crowd terlalu low poly dan kasar. Crowd ikut diperbaiki di fase ini karena crowd adalah isi lapangan terbesar di shot pit, crowd, dan reverse.

## 2. Goals, non-goals, anti-goals

**Goals**
- Setiap dari 12 sudut kamera (11 shot sinematik di `src/render/director.ts` + `MENU_SHOT`) menampilkan venue yang terisi sampai horizon: tidak ada tepi lantai, objek melayang, atau area kosong datar yang tertangkap kamera.
- Suasana **malam dengan sisa senja magenta-jingga di horizon**, gunung sebagai siluet di depan glow senja.
- Crowd terbaca sebagai **orang** (bahu, leher, pinggang, kaki), bukan tabung, di semua tier.
- Semua tetap dalam budget performa per quality tier (§6.10).

**Non-goals**
- Venue indoor (Garage, Bar, Club). Sudah direncanakan di `docs/design/gdd.md` sebagai "tangga venue" dan menjadi fase sesudah ini. Fase ini hanya memastikan desainnya tidak menghalangi venue kedua (§6.9).
- Kamera yang bisa dikendalikan pemain, shot kamera baru, atau gameplay baru.
- Golden hour / siklus siang-malam.
- Mengganti crowd Tier A (60 rig karakter penuh di baris depan).

**Anti-goals** (gagal walau secara teknis jalan)
- Memakai nama "Coachella", logo, atau meniru karya seni ikonik festival nyata (mis. menara pelangi, astronot raksasa). Suasana boleh mirip, desain harus milik sendiri.
- Background di belakang highway jadi ramai dan terang sehingga not sulit dibaca. Area layar di belakang highway (tengah-bawah) harus tetap paling tenang; objek terang ditaruh di tepi frame.
- Panggung kalah menonjol dari dekorasi. Panggung tetap fokus utama di shot wide, crane, dan menu.
- Pencahayaan yang di-bake ke aset dan bentrok dengan lampu panggung dinamis (LED, strobo, warna Flow).
- FPS turun di bawah target tier, atau unduhan membengkak di luar budget §6.10.

## 3. Kondisi sekarang

- **Lantai:** `VenueStage.buildStage` — satu `PlaneGeometry(160, 160)` bertekstur baja, `y = -7.2`, pusat `z = -20` (x ±80, z −100…+60).
- **Langit:** `VenueSky` — dome shader r = 300 (glow horizon di arah −z, di belakang panggung), bintang, bianglala procedural di (42, 8, 95) dengan R = 22 (sebagian tenggelam di bawah lantai), palm siluet `InstancedMesh` di z 30…100 dan z −55…−85, 4 tiang lampu di z 55…88, 2 glow jauh di x ±70.
- **Fog:** `FogExp2(0x191229, 0.0065)` di `renderer.ts`. Kamera `far = 400`.
- **Prop:** `FESTIVAL_VENUE_SPEC` (`schemaVersion: 1`) di `src/venue/venueSpec.ts` — 4 GLB hero (amp, speaker tower, pyro, road case) + 3 prop procedural; `VenueProps` menampilkan placeholder procedural lalu menukar ke GLB, `ready` ditunggu boot screen. Manifest `public/assets/manifest.json` divalidasi saat build; test `venue.test.ts` membatasi model ≤ 5000 tri.
- **Crowd** (`src/crowd/crowd.ts`):

  | Lapis | Low / Med / High / Ultra | Bentuk |
  |---|---|---|
  | Tier A | 10 / 25 / 40 / 60 | rig karakter `lod: 'low'` |
  | Near pit | 300 / 700 / 1200 / 1500 | tabung 6 sisi + bola 7×5 + lengan tabung 5 sisi |
  | Far | 0 / 1500 / 4000 / 6000 | tabung 5 sisi + bola 6×4, z 18…72, lebar baji `FAR_W(z)` (sampai x ±91) |

  Far crowd sampai z 72 padahal lantai berakhir di z 60.

## 4. Approaches

### 4.1 Cara membangun venue (dipilih: C)

- **A. Semua procedural di kode.** Unduhan hampir nol, mudah per tier, bisa diuji unit. Kekurangan: prop dari primitif berisiko tampak kasar.
- **B. Pipeline Blender penuh** (Geometry Nodes → bake AO/lightmap → GLB), sesuai riset user. Kekurangan: cahaya bake bentrok dengan lampu panggung dinamis, lightmap memperbesar unduhan, tiap perubahan harus lewat Blender, dan lapangan datar membuat terrain Geometry Nodes hampir tak berguna.
- **C. Hybrid — dipilih user.** Layout, tanah, gunung, palm, pagar, tiang lampu, bianglala, dan crowd procedural di kode. Prop hero yang dekat kamera dibuat di Blender (lewat MCP) dan diekspor sebagai GLB Draco kecil **tanpa cahaya bake**, masuk `VenueSpec.props` dengan pola Phase 7. Tekstur tanah: set PBR CC0 kecil.

Dari flow riset user, yang dipakai: langkah 1 (gaya — sudah ditetapkan art bible), 5–6 (material berlapis dengan mask + scatter), 8 (LOD, instancing, ekspor GLB). Langkah 2–3 (heightmap noise) hanya untuk gunung di horizon.

### 4.2 Suasana (dipilih: A)

- **A. Malam, sisa senja di horizon — dipilih user.** Sesuai art bible dan style anchor; efek Flow dan LED paling menonjol; objek jauh cukup siluet.
- B. Golden hour penuh — paling mirip Coachella, tapi semua prop harus detail di cahaya terang dan efek neon kurang menonjol.
- C. Transisi senja→malam sepanjang setlist — kira-kira dua kali kerja.

### 4.3 Crowd (dipilih: 1)

- **1. Siluet manusia dari sistem badan karakter — dipilih user.** Gaya sama dengan band, animasi GPU.
- 2. Impostor/billboard — terlihat pipih saat kamera bergeser menyamping, tidak bereaksi pada lampu.
- 3. Model Blender + animasi bake ke tekstur — paling berat.

## 5. Keputusan user

1. Referensi suasana: Coachella (tanpa nama, logo, atau karya seninya).
2. Waktu: malam dengan sisa senja di horizon.
3. Crowd: siluet dari sistem badan karakter.
4. Zona map sesuai §6.1 disetujui.
5. Cara bangun: hybrid (C).
6. Indoor: fase berikutnya.
7. Tidak perlu mockup.

## 6. Desain

Koordinat: dunia sekarang (stage di z −18…−40, crowd menghadap −z, tanah `y = -7.2`). Angka koordinat di bawah adalah **usulan awal**; posisi akhir boleh digeser builder selama syarat tiap zona terpenuhi.

### 6.1 Tata letak

```
        ▲▲▲ GUNUNG (2 lapis siluet, glow senja di belakang) ▲▲▲
z -80   [backstage wing: tour bus, trailer, genset, tenda katering, pagar]
z -40   tower │      STAGE + truss + LED       │ tower
z -12 ┌───────┴──────── barikade ───────────────┴───────┐
      │ FOOD TRUCK +   │  pit crowd (siluet baru) │ INSTALASI SENI  │
      │ lampu gantung  │                          │ (desain sendiri) │
z  25 │  delay tower ◘ │    far crowd             │ ◘ delay tower    │
z  35 │                │   [FOH mixing tower]     │                  │
z  50 │ TENDA STAGE 2  │                          │   BIANGLALA      │
      │ (glow, jauh)   │                          │ (berdiri di tanah)│
z 100 └── pagar + deretan palm + tiang lampu ────────────────────────┘
      tanah: rumput aus, jalur tanah terinjak, tepi berpasir → gurun → gunung
```

| Zona | Usulan posisi | Terlihat di shot | Syarat |
|---|---|---|---|
| Area crowd | x ±~30, z −12…+75 | pit, crowd, reverse, wide, crane, menu | Crowd tidak menembus prop mana pun. |
| Food truck + lampu gantung | x −30…−60, z −5…+40 | crowd, back, crane | Lampu gantung emissive; ada beberapa kelompok kecil penonton di sekitarnya. |
| Instalasi seni (2 buah) | x +30…+60, z −5…+40 | crowd, crane, wide | Desain orisinal (§6.6). |
| Delay tower (2) | x ±~22, z ~25 | reverse, crowd, crane | Pakai ulang `speaker-tower.glb` di tiang/scaffold. |
| FOH mixing tower | x ~+8…+12, z ~35 | reverse, skyline, crane | **Di luar garis tengah** supaya tidak menutup `MENU_SHOT`. |
| Tenda stage 2 | x ~−80, z ~45 | reverse, crowd, skyline | Glow dari dalam tenda; tidak perlu detail interior. |
| Bianglala | x ~+60, z ~55 | reverse, skyline | Kaki/penyangga menapak tanah; pertahankan lampu chase yang ada. |
| Backstage wing | x ±20…±50, z −30…−90 | back, drums, wide | Area di belakang LED wall tidak perlu diisi kecuali terlihat. |
| Perimeter | z ~±100, x ~±110 | reverse, skyline, crowd, menu | Pagar + palm + tiang lampu menutup tepi lapangan. |
| Gunung | radius ~240…280 dari origin | wide, crane, menu, reverse, skyline | Di dalam sky dome (r 300) dan `far` kamera (400). |

Kamera menu ada di (0, 4, 70) dan kamera shot lain di dalam area crowd; tidak ada prop baru yang boleh memotong garis pandang kamera ke subjek shot (§6.11).

### 6.2 Tanah

- Ganti lantai baja dengan tanah festival yang menutup seluruh lapangan sampai perimeter, lalu menyambung ke apron gurun sampai kaki gunung. Panggung (deck, riser) tetap baja seperti sekarang.
- Satu material tanah yang mencampur **rumput aus**, **jalur tanah terinjak**, dan **pasir** dengan mask:
  - jalur tanah: area crowd dan jalur antar-zona (dari crowd ke food truck, ke stage 2, ke bianglala);
  - pasir: tepi lapangan dan di luar perimeter;
  - noise untuk variasi supaya tiling tidak terlihat berulang.
- Tekstur: set PBR CC0 (Poly Haven) untuk rumput, tanah, pasir — 1k, diffuse + normal + roughness. Low tier boleh hanya diffuse.
- Tanah harus tetap terbaca di malam hari: tersorot lampu panggung di area depan, gelap tapi bukan hitam rata di area jauh.

### 6.3 Langit dan horizon

- Pertahankan dome shader, bintang, dan palet malam. Sesuaikan warna horizon agar glow senja magenta-jingga terlihat jelas di belakang panggung (arah −z), tetap dalam palet art bible.
- **Gunung:** 2 lapis siluet ridge procedural (noise) mengelilingi venue, lapis depan lebih gelap dari lapis belakang. Gunung paling menonjol di arah −z (belakang panggung, di depan glow senja), lebih rendah dan samar di arah +z.
- Gunung harus terbaca sebagai siluet di depan langit, **tidak tertelan fog** (fog sekarang menghabisi kontras di jarak 250 m) — gunung boleh punya penanganan fog sendiri.
- 2 glow jauh yang sudah ada (x ±70) dipertahankan sebagai cahaya kota/kemah di balik perimeter.

### 6.4 Pencahayaan zona

- Zona sisi, backstage, dan perimeter **tidak menambah lampu dinamis**. Mereka diterangi material emissive (lampu gantung, jendela food truck, panel instalasi, glow tenda stage 2, lampu tiang) + bloom yang sudah ada.
- Lampu dinamis (`dynamicLights` per tier) tetap khusus panggung.

### 6.5 Perimeter, palm, tiang lampu, bianglala

- Palm siluet dipindahkan agar berdiri di dalam atau di sepanjang perimeter (tidak di luar tanah), membentuk deretan seperti jalan masuk festival. Jumlah per tier tetap (`palms`: 16 / 24 / 36 / 36).
- Pagar perimeter: panel instanced sederhana dengan scrim gelap.
- Tiang lampu dipindahkan ke dalam tanah, lampunya tetap.
- Bianglala dipindahkan ke zona kanan-belakang, ditambah penyangga A-frame dan alas; bentuk dan animasi lampu sekarang dipertahankan (tetap procedural, bukan GLB).

### 6.6 Prop hero (GLB dari Blender)

| Prop | Jumlah tampil | Catatan |
|---|---|---|
| Food truck | 3–4 (1–2 varian) | Jendela servis emissive, tenda kecil/kursi opsional |
| FOH mixing tower | 1 | Scaffold 2 lantai dengan atap dan meja mixer |
| Tour bus | 2 | Backstage wing |
| Tenda stage 2 | 1 | Tenda besar terbuka, glow dari dalam |
| Instalasi seni A | 1 | Konsep usulan: **knob amp raksasa "Amp-to-11"** dengan cincin LED (mengikat mekanik Amp-to-11) |
| Instalasi seni B | 1 | Konsep usulan: **menara pick gitar petir** dengan panel warna elemen Flow |

Trailer, genset, tenda katering, dan pagar dibuat procedural di kode (jauh/gelap). Delay tower memakai ulang `speaker-tower.glb`.

**Budget per GLB:** ≤ 3000 tri (batas keras test tetap 5000), ≤ 600 KB, Draco, material PBR sederhana tanpa lightmap/AO bake, pivot di alas (y = 0). QC Blender seperti Phase 7 (0 hole / non-manifold), entri manifest lengkap dengan provenance.

**Cara membuat:** default **dimodel lewat skrip `bpy` di Blender MCP** (gratis). `generate_3d` (memakai kredit user) hanya dengan persetujuan user per prop. Setiap prop tetap punya placeholder procedural (pola `VenueProps` sekarang) sehingga game tetap jalan bila GLB gagal dimuat.

### 6.7 Crowd siluet

- Near dan far crowd diganti siluet manusia yang diturunkan dari `BODY_FRAMES` (5 body type), sehingga proporsinya sama dengan band dan Tier A.
- **2 LOD:**
  - near: ≤ 300 tri per orang, ada bahu, leher, pinggang, kaki terpisah, kepala + blob rambut;
  - far: ≤ 60 tri per orang, siluet tetap terbaca (kepala, bahu, kaki).
  - Sistem badan sekarang (`buildBodyGeometries`, radial 8 di `lod: 'low'`) terlalu berat untuk ini; perlu versi ring/radial yang jauh lebih sedikit, di-bake menjadi satu geometri statis per body type per LOD.
- **Warna per orang:** kaos, celana, dan kulit berbeda per instance dalam satu mesh (mis. atribut region per vertex + warna per instance). Palet mengikuti art bible; tetap gelap di malam hari tapi tidak hitam rata, dan menangkap rim light panggung.
- **Animasi di GPU** (vertex shader), per instance dengan fase sendiri: bob/lompat, angkat satu atau dua tangan, headbang. Intensitas mengikuti tahap energi crowd dan `bassLevel` yang sudah ada. Crowd-surf dan serbu barikade Tier A tidak berubah.
- Jumlah per tier tetap seperti tabel §3 kecuali budget §6.10 gagal; bila gagal, far crowd dikurangi dulu.
- Semua penonton berdiri di tanah dan berada di area crowd (tidak di luar perimeter, tidak menembus prop). Far crowd memakai area crowd baru, bukan baji `FAR_W` yang sampai x ±91.
- Phone lights dan totem/flag tetap, posisinya ikut area crowd baru.

### 6.8 Data venue

- Layout festival (batas tanah, area crowd, posisi zona, posisi bianglala, gunung) disimpan sebagai **data di `VenueSpec`**, bukan angka yang tertanam di builder. Ini mengikuti prinsip GDD "semua adalah data" dan menyiapkan venue indoor nanti.
- `VenueSpec` naik ke `schemaVersion: 2` bila field wajib bertambah; `validateVenueSpec` diperbarui.
- `PropKind` bertambah untuk prop hero dan prop procedural baru.

### 6.9 Kesiapan venue indoor (tanpa membangunnya)

- Sistem crowd siluet menerima area crowd dari spec, sehingga lantai club yang kecil bisa memakai sistem yang sama.
- Builder tanah, gunung, dan perimeter boleh dilewati oleh spec yang tidak memakainya.

### 6.10 Budget performa

Ukur baseline dulu (HUD perf yang ada: fps, p95, draw calls, tri) di keempat tier pada shot wide, crowd, dan reverse; lalu pegang batas ini:

| Tier | Target FPS (sudah ada) | Tambahan draw call maks | Total tri scene maks |
|---|---|---|---|
| Low | 30 | +10 | 400k |
| Medium | 60 | +18 | 650k |
| High | 60 | +25 | 900k |
| Ultra | 60 | +30 | 1.2M |

- Prop hero dan prop procedural baru memakai `minTier` (pola `VenueSpec` sekarang). Low tier tetap harus terasa terisi: tanah, gunung, perimeter, bianglala, delay tower, dan siluet near crowd wajib tampil di Low.
- **Unduhan baru maks:** tekstur tanah ≤ 3 MB total, GLB baru ≤ 3,6 MB total.
- Boot screen tetap menunggu `VenueProps.ready`; waktu boot tidak boleh bertambah lebih dari ~1 detik di koneksi lokal.

### 6.11 Kamera

- 11 shot dan `MENU_SHOT` tidak diubah.
- Untuk setiap shot, garis pandang dari posisi kamera (awal dan akhir gerakan) ke titik target tidak boleh terpotong prop baru.
- Objek terang (instalasi, lampu gantung, tenda stage 2) diletakkan agar tidak jatuh di area layar belakang highway pada kamera gameplay.

### 6.12 Pengujian

- **Unit (Vitest, node):**
  - validasi `VenueSpec` v2 dan gating tier;
  - semua prop di dalam batas tanah, tidak tumpang tindih dengan deck panggung atau area crowd;
  - garis pandang tiap shot tidak terpotong bounding box prop (butuh `SHOTS` diekspor dari `director.ts`);
  - geometri crowd: tri per LOD ≤ budget, kaki di y = 0, atribut region ada;
  - posisi crowd di dalam area crowd dan tidak di dalam footprint prop;
  - manifest: GLB baru lolos budget tri, ukuran, provenance, QC.
- **E2E:** smoke test yang ada tetap hijau.
- **Visual:** screenshot 12 shot (sebelum/sesudah) di tier High dan Low, dicek manual; perf per tier dicatat di `TODO.md`.
- **Play-test user** di akhir fase.

## 7. Diserahkan ke builder

- Posisi akhir tiap zona (dalam syarat §6.1), bentuk pasti gunung, tekstur CC0 yang dipilih.
- Teknik pasti crowd LOD (cara mengurangi ring/radial dan bake), teknik warna dan animasi per instance.
- Detail model setiap prop hero dalam budget §6.6.
- Field pasti `VenueSpec` v2.
- Urutan slice implementasi.

## 8. Keputusan yang saya ambil (bisa dikoreksi user)

1. FOH tower digeser keluar garis tengah agar tidak menutup `MENU_SHOT`.
2. Bianglala tetap procedural (dipindah + diberi penyangga), bukan GLB, supaya animasi lampu chase tetap ada.
3. Delay tower memakai ulang `speaker-tower.glb`.
4. Prop hero dimodel lewat skrip `bpy` (gratis); `generate_3d` hanya dengan persetujuan per prop.
5. Konsep instalasi seni: knob "Amp-to-11" raksasa dan menara pick gitar petir.
6. Zona sisi tanpa lampu dinamis tambahan, hanya emissive + bloom.
7. Budget performa dan unduhan di §6.10.
8. Versi target 0.5.0.

## 9. Risiko

- **RAM mesin dev rendah** (sekitar 1 GB bebas saat desain): Blender + browser + Vite bersamaan bisa memicu sistem mematikan proses. Kerjakan prop Blender di slice terpisah dari verifikasi visual.
- **Tri crowd:** Ultra 1500 near × 300 + 6000 far × 60 ≈ 810k tri hanya untuk crowd — melebihi ruang di budget Ultra bila scene lain juga naik. Kemungkinan far crowd dikurangi; keputusan setelah baseline diukur.
- **Kualitas prop `bpy`:** modeling via skrip bisa kalah detail dari generator; mitigasinya iterasi dengan `look` di Blender dan cek di shot kamera sebelum ekspor.
