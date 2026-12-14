# Cinematic Shots — Desain (Fase 6b)

**Status:** disetujui user 2026-12-14; diimplementasikan (v0.6.0, branch `feat/cinematic-shots`), menunggu play-test user. Rencana: `docs/superpowers/plans/2026-12-14-cinematic-shots.md`.
**Branch:** `feat/cinematic-shots`, bertumpuk di atas `feat/festival-grounds` (butuh layout map baru).

## 1. Intent

Saat play-test Fase 6, user meminta "tambahkan scene dan lebih cinematic", lalu memperjelas: **hanya sorotan kamera baru**, dan **lebih variatif agar tidak bosan**.

Kondisi sekarang (`src/render/director.ts`):
- 11 shot. Semuanya bergerak dengan satu cara: geser lurus A→B dengan smoothstep 3–8 detik, lalu cut.
- Urutan diacak dari "bag" tanpa memperhatikan jenis shot. Akibatnya dua close-up band bisa muncul berturut-turut.
- Map festival baru (food truck, bianglala, FOH, instalasi seni) hampir tidak pernah disorot. Hanya `skyline` yang menghadap ke sana.

## 2. Goals, non-goals, anti-goals

**Goals**
- Gerak kamera lebih beragam, dengan tiga jenis gerak baru selain garis lurus:
  - orbit;
  - crane (naik-turun melengkung);
  - dolly-zoom (FOV berubah selama gerak).
- 10 shot baru, sebagian menyorot map festival. Total menjadi 21 shot.
- Urutan shot terasa bervariasi:
  - kategori shot tidak pernah sama dua kali berturut-turut;
  - arah gerak boleh dibalik;
  - intensitas goyangan tangan berbeda per kategori.
- Semua shot baru bisa dicek dengan `?shot=<nama>`, sama seperti shot lama.

**Non-goals**
- Post-effect (depth of field, letterbox, grain, vignette) dan transisi selain cut. User meminta sorotan kamera saja.
- Urutan sinematik di luar lagu (intro, band naik panggung, ending atau encore). `MENU_SHOT` juga tidak diubah.
- Pemilihan shot yang mengikuti bagian lagu (verse/chorus) atau grid beat. Aturan cut lama tetap berlaku: cut saat waktu habis, lalu menunggu strobo atau grace 1,5 detik.
- Kamera yang dikendalikan pemain.

**Anti-goals** (gagal walau secara teknis jalan)
- Gerak cepat atau goyangan besar di area layar di belakang highway (tengah-bawah) sampai note sulit dibaca. Aturan dari spec Festival Grounds tetap berlaku: objek terang ditaruh di tepi frame.
- Kamera menembus prop, crowd, atau tanah di titik mana pun sepanjang gerakannya, bukan hanya di titik awal dan akhir.
- Shot baru membuat draw call atau tri melewati budget §6.10 spec Festival Grounds di tier mana pun.
- Shot yang memperlihatkan tepi map, misalnya ujung field, belakang gunung, atau bagian bawah apron.

## 3. Pendekatan

| | Cara | Trade-off |
|---|---|---|
| A | Tambah entri ke tabel `SHOTS` dengan gerak lurus yang sama | Paling murah, tapi gerak tetap monoton |
| **B (dipilih user)** | Tambah entri **dan** jenis gerak baru (orbit, crane, dolly-zoom). Format entri lama tetap valid | Rasa sinematik datang dari gerak, bukan hanya posisi. Tetap muat di `Director` yang ada |
| C | Jalur spline dengan banyak titik kunci per shot | Paling fleksibel, tapi penulisan tiap shot mahal dan uji tabrakan lebih sulit |

## 4. Desain

### 4.1 Jenis gerak

Setiap shot tetap punya `n`, `fov`, dan `d` (rentang durasi). Jenis gerak ditentukan oleh field opsional:

- **line** (bawaan, jika tidak ada field gerak). Perilaku persis seperti sekarang: pos dan look di-lerp A→B dengan smoothstep.
- **crane**: line ditambah lengkung vertikal. Di tengah gerak, posisi kamera naik sebesar `arc` meter (profil `sin(π·e)`). Look tetap di-lerp.
- **orbit**: kamera mengelilingi pusat `c` dengan radius `r`. Sudut bergerak dari `a0` ke `a1` (derajat, diukur dari sumbu +z) dan tinggi dari `y0` ke `y1`. Kamera selalu melihat ke `c`.
- **dolly-zoom**: field `fovB`. FOV di-lerp dari `fov` ke `fovB`. Bisa digabung dengan line atau crane.

Pose kamera di setiap titik gerak dihitung oleh satu fungsi murni (tanpa state, tanpa `Math.random`) yang dipakai bersama oleh `Director` dan test. Fungsi itu menerima shot, progres `e ∈ [0,1]`, dan flag `reverse`, lalu mengembalikan posisi, titik look, dan FOV.

### 4.2 Shot baru

Nama hanya huruf kecil, agar cocok dengan regex `?shot=` yang ada. Koordinat persisnya ditentukan saat implementasi lewat screenshot dan test. Tabel ini menetapkan maksud tiap shot:

| Nama | Kategori | Gerak | Maksud |
|---|---|---|---|
| `drone` | air | line | Tinggi di atas tengah crowd, maju ke arah panggung |
| `rise` | air | crane | Dari belakang crowd setinggi kepala, naik melengkung, melihat panggung |
| `circle` | wide | orbit | Orbit lambat besar di depan panggung. Establishing shot ala drone |
| `sweep` | crowd | line | Track menyamping setinggi kepala menembus crowd tengah, menghadap panggung |
| `foh` | crowd | line | Dari atas/belakang menara FOH, melihat panggung melewati crowd |
| `halo` | band | orbit | Orbit pendek (±35°) mengelilingi vokalis |
| `vertigo` | band | line + dolly-zoom | Dolly-zoom ke drummer |
| `wings` | band | line | Dari sisi panggung (wing), rendah, melintang ke band dengan crowd di belakang |
| `food` | grounds | line | Dari deretan food truck, diagonal ke panggung melewati crowd. Lampu gantung di depan frame |
| `wheel` | grounds | crane | Dari bawah dekat bianglala, naik, melihat bianglala dan langit senja |

Kategori shot lama:

| Kategori | Shot |
|---|---|
| wide | `wide` |
| band | `gtr`, `bass`, `drums`, `singer`, `back` |
| crowd | `pit`, `crowd`, `reverse` |
| air | `crane` |
| grounds | `skyline` |

Koordinat shot lama tidak diubah.

### 4.3 Variasi urutan

- **Tidak ada kategori berulang.** Shot berikutnya tidak boleh berkategori sama dengan shot sebelumnya. Bag acak tetap dipakai. Kalau shot terdepan di bag sekategori dengan shot sebelumnya, ambil shot pertama di bag yang kategorinya berbeda. Kalau tidak ada, bag diisi ulang dengan shuffle baru, lalu dicari lagi. Dengan begitu aturan ini tidak pernah dilanggar, walau satu-dua shot bisa tertunda ke putaran berikutnya.
- **Tier.** Shot yang subjeknya hanya ada di tier tertentu memakai `minTier` dan tidak masuk bag di tier yang lebih rendah. Contohnya `food`: food truck dan lampu gantung baru muncul mulai Medium.
- **Arah dibalik.** Setiap shot acak dimainkan dengan peluang 50% dari B ke A. Ini berlaku untuk semua jenis gerak: orbit berputar ke arah sebaliknya, crane turun, dolly-zoom keluar.
- **Goyangan tangan per kategori.** Pengali sway dan shake yang ada: crowd 1,6×; band 1×; wide, air, dan grounds 0,4× (terasa seperti drone yang halus). `reduceShake` tetap mematikan shake dan memperkecil sway seperti sekarang.
- **Pengecualian.** `spotlightRole` (cut gerakan andalan) dan `lock` (`?shot=`) tidak terkena aturan kategori dan tidak pernah dibalik. Keduanya tetap deterministik.
- **`?shot=` mengulang gerak.** Saat waktunya habis, shot yang dikunci dimulai lagi dari awal. Dengan begitu orbit, crane, dan dolly-zoom bisa diperiksa, padahal sebelumnya kamera diam di titik A.

### 4.4 Uji dan verifikasi

- **Unit test fungsi pose:**
  - line identik dengan rumus lama;
  - orbit menjaga jarak `r` ke pusat;
  - crane mencapai `+arc` di `e = 0,5`;
  - `fovB` di-lerp;
  - `reverse` sama dengan `e → 1 − e`.
- **Unit test scheduler:** dalam 1.000 cut acak, tidak ada dua kategori sama berturut-turut, dan setiap shot muncul.
- **Test garis pandang dan prop terang** di `tests/unit/venueLayout.test.ts` diubah dari 2 titik (A dan B) menjadi 5 titik sepanjang gerak (`e = 0; 0,25; 0,5; 0,75; 1`).
- **Test tambahan:** kamera selalu di atas tanah plus margin, dan tidak berada di dalam kotak prop festival mana pun.
- **Perf:** setiap shot baru dikunci dengan `?shot=` dan diukur di 4 tier. Batasnya budget §6.10 spec Festival Grounds. Shot yang melewati budget dibingkai ulang, bukan budget-nya yang dilonggarkan.
- **Visual:** screenshot setiap shot baru di 16:9 dan 21:9. Periksa terhadap anti-goal §2.

## 5. Diserahkan ke implementer

- Koordinat dan durasi persis tiap shot baru, selama memenuhi maksud §4.2 dan uji §4.4.
- Apakah tabel shot dipindah ke file sendiri kalau `director.ts` jadi terlalu panjang.
- Bentuk persis field gerak di `ShotDef`, selama entri lama tetap valid tanpa diubah.
