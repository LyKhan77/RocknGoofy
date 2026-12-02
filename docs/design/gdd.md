# Game Design Document

## 1. Ringkasan

Rock-n-Goofy adalah rhythm game 3D di browser desktop. Player memainkan Gitaris sebuah band rock konyol di panggung festival. Notes jatuh di highway yang berupa fretboard gitar, dan performa player terlihat langsung pada band, crowd, dan lampu panggung.

## 2. Pilar desain

1. **Goofy tapi presisi.** Tone visual dan naratif konyol, tetapi timing judgement ketat dan adil.
2. **Panggung yang bereaksi.** Kualitas permainan terlihat pada crowd, lampu, dan band (feedback diegetic), tidak hanya pada angka.
3. **Semua adalah data.** Gitar, karakter, skin, dan venue didefinisikan sebagai spec JSON berversi. Konten baru tidak mengubah engine.
4. **Skala turun dengan mulus.** Dari iGPU lama sampai GPU kuat tanpa mengubah gameplay (lihat [graphics-scalability](../tech/graphics-scalability.md)).

## 3. Platform dan scope

- Desktop browser. Mobile bukan target dan tidak ada QA mobile. Input touch yang sudah ada boleh tetap tanpa dukungan.
- Distribusi pertama gratis: itch.io dan Vercel Hobby ([ADR-0005](../adr/0005-distribution.md)).
- **Vertical slice:** 1 lagu original, 4 personel band, 1 venue (Festival), 1 skema penilaian, crowd 5 tipe badan × 6 outfit. Angka crowd ini menggantikan "4 tipe crowd" dari rancangan awal.
- Solo dev. Breadth baru ditambah setelah slice terbukti.

## 4. Core loop

Menu → pilih lagu (bawaan atau Custom Song) → main → hasil (grade, Picks) → Gear (gitar, NeckSkin, wardrobe) → ulang.

## 5. Mekanik inti

### 5.1 Highway

- 5 lane (`LANE_X`), gem dari object pool, sustain tail dari pool terpisah.
- Skema tombol: ergo `D F J K L`, classic `A S D F Space`, gamepad. Remap tersimpan di profil.
- Tiga tingkat kesulitan (`DIFF`: easy, medium, hard).
- Highway adalah fretboard. Tampilannya ditentukan oleh `NeckSkin` (lihat [art-bible](art-bible.md)).

### 5.2 Judgement

- Window 45/90/140 ms dikali `DIFF.window`. Poin 100/50/25 dikali multiplier. Tier combo di 10/20/30. Sustain memberi +5 per 50 ms.
- **Invariant:** timing dihitung dari `AudioContext.currentTime` ditambah offset kalibrasi, bukan dari frame counter. Gameplay tetap akurat pada 30 fps.

### 5.3 Amp-to-11 Dial

Pengganti rock meter. Satu nilai kontinu 0–11 yang menggerakkan HUD dan dunia.

| Zona | Nilai (tentatif) | Efek |
|---|---|---|
| Dingin | 0–3 | Jarum lemah, crowd bosan |
| Hangat | 3–7 | Jarum stabil |
| Panas | 7–10 | Jarum bergetar mengikuti combo |
| Overdrive | ≥ 10 | Zona merah: petir dari gitar Kiki, strobo, multiplier tambahan, crowd frenzy |

- Masuk Overdrive di nilai ≥ 10, keluar di nilai < 9 (hysteresis agar tidak berkedip).
- **Gagal:** nilai jatuh ke 0, amp "meledak" (asap, bunyi sekring), lagu berakhir. Menggantikan fail generik.
- Nilai awal dipetakan dari rock meter yang ada. Multiplier Overdrive dan laju naik-turun dituning di Phase 5.

### 5.4 Tangga energi crowd

Satu nilai dial menggerakkan lima tahap crowd, kecerahan phone sea, konten LED wall, dan pyro.

| Tahap | Perilaku crowd |
|---|---|
| 1 Bosan | Diam, sedikit bergoyang |
| 2 Goyang | Mengangguk mengikuti kick |
| 3 Lompat | Melompat, phone sea menyala |
| 4 Crowd-surf | Sebagian crowd tier A dioper di atas kepala |
| 5 Serbu panggung | Overdrive: crowd merapat ke barikade, pyro menyala |

### 5.5 Stem gitar mute saat miss

Saat note meleset, stem gitar lead di-duck dan terdengar gesekan salah. Pulih saat note berikutnya kena. Stem terpisah tidak tersedia dari lane `music`, jadi caranya masih terbuka (lihat [audio-bible](audio-bible.md)).

### 5.6 Callout judgement

Teks goofy dengan suara announcer. Nama awal (tentatif): Perfect = "SHRED!", Great = "ROCKIN'", Okay = "MEH-K", Miss = "OOPS". Disimpan sebagai key i18n.

## 6. Karakter

### 6.1 Persona Gitaris: Kiki Voltage

Gitaris adalah karakter pemain. Kiki Voltage adalah preset default.

- **Tetap:** kepribadian, gimmick petir, baris suara, gitar yang selalu raksasa relatif ke badan (sekitar 1.3 kali tinggi torso).
- **Bebas diubah player:** nama dan seluruh penampilan lewat Character Creator.
- **Kepribadian:** hiperaktif, percaya diri berlebihan, yakin tiap solo memanggil petir. Panik-lucu saat miss, dan menyalahkan amp.
- **Gerakan khas:** windmill yang berlebihan, solo sambil berlutut, tersengat saat miss, pose Overdrive.
- **Contoh baris:** "Itu bukan miss, itu gaya!", "Petir, jangan malu-malu!", "Amp-nya yang salah, bukan aku!".
- **Arc (pasca-slice):** dari garasi sampai festival, ditampilkan lewat tangga venue.

### 6.2 Band

Vokalis, Bassis, dan Drummer di-random per run pertama. Player tidak bisa mengedit mereka, hanya re-roll dan mengunci per slot.

- Seed 32-bit per personel disimpan di profil. Modelnya dibangun ulang dari seed.
- Aturan: 4 tipe badan band selalu berbeda (termasuk dari tipe badan Gitaris), warna dan palet outfit dari palet Art Bible, role koheren (vokalis memegang mic, bassis membawa bass, drummer duduk), tanpa duplikat.
- Bobot kecenderungan per role adalah usulan awal, bukan aturan keras: vokalis condong ke kurus atau tinggi, bassis condong ke gendut, drummer condong ke regular.
- Keyboardist dan hype-man berkostum maskot masuk setelah slice.

### 6.3 Alur Band Lineup

- **Run pertama:** boot → layar Band Lineup → menu. Slot NPC punya tombol re-roll, kunci, dan "re-roll semua". Slot Gitaris membuka Character Creator. Klik pertama sekaligus membuka `AudioContext`.
- **Run berikutnya:** langsung ke menu. Lineup bisa dibuka lagi lewat entri "Band".

### 6.4 Character Creator (slot)

Body (5 tipe), skin, hair + warna, wajah, outfit + tint, accessory, nama. Semua tersimpan sebagai `CharacterSpec` ([architecture](../tech/architecture.md)).

## 7. Instrumen dan kustomisasi

- `GuitarSpec` (JSON berversi): 4 bentuk body, 6 finish, hardware, pickguard, strap. Mesh dibangun saat runtime dari part. Selalu berukuran raksasa relatif ke badan.
- `NeckSkin` terpisah dari gitar: surface (rosewood, maple, neon, carbon), inlay (dot, block, skull, petir), warna lane. Texture dihasilkan procedural.
- Editor stiker dan decal ditunda.

## 8. Progresi

- Skor memberi mata uang **Picks**. Picks membuka body gitar, finish, NeckSkin, dan item wardrobe.
- Venue tunggal di slice (Festival), dibungkus `VenueSpec`. Tangga venue (Garage → Bar → Club → Festival) ditambah pasca-slice.
- Profil di `localStorage` berformat JSON berversi, dengan export/import file. Tanpa cloud save.

## 9. Mode dan fitur slice

- Lagu bawaan memakai chart tulis tangan (JSON deterministik). **Custom Song** memakai auto-chart dari FFT, berlabel "auto-generated". File diproses lokal di browser dan tidak diunggah.
- Wizard kalibrasi latency (mengisi offset sync yang sekarang manual).
- Tutorial singkat satu lagu: 5 lane, hold note, Amp-to-11 Dial. Layar peringatan fotosensitivitas menyatu di sini.
- Mode latihan ditunda ke pasca-slice.

## 10. Aksesibilitas

- Layar peringatan fotosensitivitas di run pertama.
- Toggle "Kurangi kedipan" (maksimal 3 kedipan per detik sesuai WCAG 2.3.1) dan toggle screen shake. Menghormati `prefers-reduced-motion`.
- Setiap lane punya bentuk gem unik selain warna, karena warna lane bisa diganti.
- Subtitle untuk baris announcer.
- Remap tombol dan sync offset tetap tersedia.

## 11. Di luar scope slice

Multiplayer, leaderboard online, editor stiker/decal, tangga venue, keyboardist dan hype-man, mode latihan, mobile, cloud save.

## 12. Pertanyaan terbuka

- Nilai tuning Amp-to-11 Dial dan multiplier Overdrive.
- Format audio final (lihat [audio-bible](audio-bible.md)).
- Cara mempertahankan mekanik stem mute tanpa stem terpisah.
- Suara announcer: satu dari 6 preset lane `voice`.
- Apakah klip sinematik Gitaris cukup sebagai keyframe track pada rig pivot ([ADR-0006](../adr/0006-animation.md)).
