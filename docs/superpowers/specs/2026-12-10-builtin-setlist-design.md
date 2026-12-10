# Setlist Lagu Bawaan (12 lagu baru) — Desain

Tanggal: 2026-12-10. Status: disetujui user (setlist + desain singkat, chat 2026-12-10).

## 1. Intent

Pemain bisa langsung main dari setlist lagu bawaan tanpa harus upload lagu sendiri. Semua lagu original, dibuat lewat ElevenLabs Music, tanpa lagu berlisensi pihak ketiga. Custom Song (auto-chart) tetap ada sebagai jalur tambahan.

## 2. Goals / non-goals / anti-goals

**Goals**
- 12 lagu baru + *Voltage Overload* = 13 lagu di setlist.
- Tiap lagu punya stem `backing` + `guitar` (mekanik mute gitar saat miss, [ADR-0011](../../adr/0011-stem-mute-offline-split.md)) dan `chart.json` Easy/Medium/Hard.
- Menu memilih lagu dari daftar, bisa dengan mouse, keyboard, dan gamepad.

**Non-goals**
- Unlock/progresi karier, harga lagu di shop.
- Vokal/lirik (semua instrumental).
- Editor chart in-game.
- Tampilan best score per lagu di daftar (data sudah tersimpan per judul lewat `songKey`; tampilan menyusul bila diminta).

**Anti-goals** (gagal walau teknisnya jalan)
- Chart terasa acak / tidak nyambung dengan riff gitar.
- Lagu yang gitar listriknya tidak menonjol (mekanik mute jadi tak terasa).
- Prompt yang menyebut band, artis, atau lagu nyata.
- Semua lagu terdengar sama (BPM, nada dasar, feel seragam).

## 3. Constraints

- Kredit ElevenLabs Starter: sisa ±34.3k (cek 2026-12-10), reset ±2027-01-02. Biaya per menit musik belum diketahui: ukur dari lagu pertama sebelum batch.
- `scripts/validate-manifest.mjs` menolak file di `public/assets/` yang tidak tercatat di `manifest.json`: setiap `backing.ogg`, `guitar.ogg`, `chart.json` butuh entri.
- Script chart *Voltage Overload* tidak ada di repo: tool chart ditulis baru.
- Tool tersedia: Python 3.12 (`py`) + `demucs`, `numpy`, `scipy`; `ffmpeg` di PATH; tanpa `librosa`. Demucs jalan di CPU (lambat, ±beberapa menit per lagu, offline sekali).
- `.env` berisi `ELEVENLABS_API_KEY` (gitignored). Kunci tidak pernah masuk repo, log, atau dokumen.
- Lisensi: output paket berbayar ElevenLabs dicatat `ElevenLabs Starter`; syarat komersial khusus Music dicek sebelum rilis (audio-bible §8). Credits screen menyebut AI disclosure.

## 4. Approaches

| Pendekatan | Trade-off | Status |
|---|---|---|
| **A. Offline seperti *Voltage Overload*:** generate → Demucs split → OGG → chart grid-snap dari onset stem gitar → commit | Chart konsisten dan nyambung ke riff, stem-mute jalan. Butuh tool chart baru + waktu proses offline per lagu | **Dipilih** |
| B. Kirim audio saja, chart dibuat runtime oleh `buildChart` (jalur Custom Song) | Cepat, tanpa tool baru. Not terasa acak, tanpa stem-mute, label HUD "AUTO-GENERATED" | Ditolak |
| C. Chart tulis tangan penuh per lagu | Kualitas tertinggi | Ditolak: 36 chart manual tidak realistis untuk batch ini |

## 5. Setlist (keputusan art/music direction)

Urutan konser: Warm-up → Main Set → Headliner → Encore. Nada dasar dan feel dibedakan agar tidak monoton saat dimainkan berurutan. Tempo konstan sepanjang lagu; bagian pelan memakai feel half-time (BPM tetap) agar grid chart valid. Semua instrumental, gitar listrik lead jelas dan menonjol.

| # | id | Judul | Band (fiktif) | Genre / feel | BPM | Nada | Durasi | Tier | Fokus chart |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `garage-day-parade` | Garage Day Parade | The Tin Can Kids | garage power-pop, straight 8ths | 120 | E mayor | 2:00 | Warm-up | chord, ketukan stabil |
| 2 | `fuzzbeard-lullaby` | Fuzzbeard Lullaby | Fuzzbeard | stoner doom fuzz, riff berat lambat | 78 | D minor (drop D) | 2:00 | Warm-up | hold panjang |
| 3 | `stompbox-boogie` | Stompbox Boogie | Muddy Pickles | blues-rock shuffle 12/8 | 108 | A (blues) | 2:10 | Warm-up | swing / triplet |
| 4 | `neon-highway` | Neon Highway | Chrome Coyote | synthwave rock, lead gitar bernyanyi | 118 | F# minor | 2:10 | Warm-up | melodi + hold |
| 5 | `voltage-overload` | Voltage Overload | Kiki Voltage & The Goofs | arena thrash (sudah ada) | 148 | — | 2:15 | Main | — |
| 6 | `sunburn-surf-patrol` | Sunburn Surf Patrol | The Wave Wardens | surf rock, reverb + tremolo picking | 152 | G minor | 2:15 | Main | stream tremolo |
| 7 | `skate-ramp-riot` | Skate Ramp Riot | Grip Tape Gang | pop-punk, power chord downpick | 168 | D mayor | 2:15 | Main | downpick cepat |
| 8 | `checkerboard-chaos` | Checkerboard Chaos | Brass Knuckle Skank | ska-punk, upstroke offbeat + brass stab | 160 | Bb mayor | 2:15 | Main | offbeat |
| 9 | `funky-fuzz-machine` | Funky Fuzz Machine | Wah-Wah Wizards | funk rock, 16th muted scratch + wah | 104 | A dorian | 2:15 | Main | sinkop 16-an |
| 10 | `sakura-overdrive` | Sakura Overdrive | Hanabi Hazard | J-rock gaya opening anime, modulasi naik di chorus akhir | 178 | B mayor → C mayor | 2:20 | Headliner | run melodi cepat |
| 11 | `mosh-pit-meteor` | Mosh Pit Meteor | Skullcrusher Snackbar | thrash metal, gallop palm-mute | 192 | E phrygian | 2:20 | Headliner | gallop |
| 12 | `shred-tornado` | Shred Tornado | Arpeggio Overlord | neoclassical shred metal, arpeggio | 176 | B harmonic minor | 2:20 | Headliner | arpeggio |
| 13 | `stage-dive-finale` | Stage Dive Finale | Kiki Voltage & The Goofs | anthem rock, intro half-time → full band + solo panjang | 140 | G mayor | 2:30 | Encore | dinamika, solo |

Prompt final per lagu ditulis di `docs/audio/prompts/setlist-v1.md` (berversi), dengan pola dasar *Voltage Overload*: genre + BPM eksplisit + instrumen + "punchy distorted lead electric guitar ... crisp guitar articulation for rhythm game charting, no vocals", `force_instrumental: true`, `output_format=mp3_44100_192`.

## 6. Desain teknis

### 6.1 Pipeline per lagu (offline, sekali)

1. **Generate:** `POST /v1/music` (prompt + `music_length_ms` + `force_instrumental: true`) → `exports/audio/<id>/raw.mp3` (folder `exports/` sudah gitignored; output Demucs juga di sini).
2. **Dengar & QC:** gitar menonjol, tidak ada vokal, tidak ada potongan aneh di akhir. Gagal → regenerate (maks 2 percobaan per lagu, lalu revisi prompt).
3. **Split:** `py -m demucs -n htdemucs_6s` → `guitar` = stem guitar, `backing` = drums + bass + piano + other (+ vocals bila bocor). Cek RMS stem gitar cukup besar; bila gitar nyaris kosong, jalankan fallback ADR-0011 atau regenerate.
4. **Encode:** `ffmpeg -c:a libvorbis -q:a 5` untuk kedua stem dari sumber yang sama, normalisasi loudness setara *Voltage Overload*. Panjang kedua file sama (drift 0 ms), `encoderDelayMs: 0`.
5. **Chart:** tool chart (6.2) → `chart.json`.
6. **Daftar:** entri `manifest.json` (provenance `elevenlabs-music+demucs-htdemucs_6s`, prompt path, tanggal, lisensi, `aiGenerated: true`), entri `BUILTIN_SONGS`, baris `credit-ledger.md`.

Pipeline dibungkus satu script Python `scripts/audio/build_song.py` (langkah 3–5; generate dan QC dengar tetap terpisah agar regenerate tidak mengulang split). Script membaca audio lewat `ffmpeg` (pipe PCM f32), hanya numpy/scipy.

### 6.2 Tool chart

- **Grid ketukan:** BPM target dari prompt; script mendeteksi BPM nyata (autokorelasi onset stem drums, dicari di ±4% target) dan fase (geser grid untuk memaksimalkan onset drums yang jatuh di ketukan). Bila BPM terdeteksi beda jauh dari target, script berhenti dengan error, bukan menebak.
- **Subdivisi:** straight (1/8, 1/16) atau triplet (1/12) per lagu, diatur di konfigurasi lagu (`stompbox-boogie` triplet).
- **Onset not:** spectral flux stem gitar, di-snap ke subdivisi terdekat; onset di luar toleransi snap dibuang.
- **Lane:** dari pitch dominan (centroid/kroma kasar) onset gitar, dipetakan relatif ke rentang lagu ke lane 0–4, dengan aturan anti-loncat (lane berganti mengikuti naik/turun nada, bukan acak).
- **Sustain:** onset yang energinya bertahan ≥ 1 ketukan menjadi hold (Medium/Hard), dibatasi `DIFF.maxSus`.
- **Difficulty:** Hard = onset ter-snap penuh + chord (dua lane) pada power chord keras; Medium = jarak minimum `DIFF.medium.gap`, tanpa chord; Easy = ketukan kuat saja, jarak ≥ `DIFF.easy.gap`, tanpa sustain. Kepadatan target kira-kira mengikuti *Voltage Overload* (Easy ≈ 2 not/detik maks pada 148 BPM).
- **Output:** `SongChartFile` schema v1 (sudah divalidasi `validateSongChart`), waktu dibulatkan 3 desimal, not terurut.
- **Self-check:** script mengecek panjang chart vs durasi audio, tidak ada not di 1.5 detik pertama, jarak minimum per difficulty, lane 0–4.

### 6.3 Game

- `BUILTIN_SONGS` ditambah field `tier` (`warmup | main | headliner | encore`), `stars` (1–3), dan `band` sebagai `artist`. Urutan array = urutan setlist.
- Panel "1 — Choose Weapon": tombol `btnSongMain` diganti daftar setlist (grup per tier; tiap baris: judul, band, BPM, bintang). Klik / Enter / tombol A gamepad memulai lagu lewat event `action:startBuiltinSong` yang sudah ada. Navigasi panah dan D-pad mengikuti pola grid garment di Creator. Daftar bisa di-scroll; tinggi panel tidak membesar tanpa batas.
- Demo Riff dan Custom Song tidak berubah.
- Credits screen: teks musik menyebut setlist original (bukan hanya *Voltage Overload*).
- `startBuiltinSong`, `songKey`, best score: tidak berubah (sudah per judul).

#### 6.3a Revisi 2026-12-10: layar Set List sendiri (permintaan user)

User minta halaman khusus "Rock & Goofy Set List" dengan preview lagu sebelum mulai. Keputusan builder (user review di akhir):
- Panel "1 — Choose Weapon" berisi tombol utama `#btnSetlist` ("Rock & Goofy Set List · N songs"), lalu Demo Riff dan Custom Song. Daftar lagu pindah dari menu ke layar `#setlistScreen` (`ScreenId` `'setlist'`, `src/ui/setlistScreen.ts`). Menu 1280×720 jadi hampir muat tanpa scroll.
- Layar Set List: kiri daftar per tier (baris sama seperti 6.3), kanan panel detail: tier, judul, band, bintang, BPM, durasi, pilihan Easy/Medium/Hard (sinkron dengan menu), jumlah not (dan hold bila ada) untuk difficulty terpilih, tombol Play dan Back.
- Fokus pada baris = pilih lagu + preview. Klik mouse pertama pada baris lain hanya memilih; klik kedua, Enter, atau tombol A pada lagu terpilih memulai lagu. Esc / tombol B gamepad / Back kembali ke menu. Membuka ulang layar memfokus lagu terakhir yang dipilih.
- Preview: klip `preview.ogg` 20 detik per lagu (bagian 20 detik paling keras, biasanya chorus; fade in 0.4 s, fade out 2 s), dibuat `build_song.py preview <id>` dari stem yang di-ship, diputar loop lewat `HTMLAudioElement` dengan volume Music. Alasan: decode dua stem penuh per lagu memakan ±80 MB RAM per lagu di cache audio; klip ±300 KB per lagu. Debounce 250 ms agar scroll cepat tidak memicu request per baris. Preview berhenti saat layar ditinggalkan atau lagu dimulai.

### 6.4 Tes

- Unit: setiap `chart.json` di `BUILTIN_SONGS` lolos `validateSongChart`, terurut, lane 0–4, tidak melebihi durasi; setiap `chartUrl` punya file di disk.
- Unit/self-check Python untuk grid snap dan deteksi BPM pada sinyal klik sintetis dengan BPM diketahui.
- E2E smoke: ganti `#btnSongMain` ke elemen daftar lagu pertama/*Voltage Overload*; satu lagu baru dimuat sampai HUD tampil.
- `npm run build` (validasi manifest + typecheck) lolos.

## 7. Urutan & biaya

1. Lagu #1 (`garage-day-parade`) end-to-end dulu: ukur kredit (selisih `character_count` dari `/v1/user/subscription`), waktu Demucs, kualitas chart. Main-test di game.
2. Bila biaya × 11 lagu muat di sisa kredit dengan cadangan regenerate ±30%, lanjut batch. Bila tidak, kurangi jumlah lagu atau durasi, lalu tanya user.
3. UI setlist bisa dikerjakan paralel dengan batch audio.

## 8. Diserahkan ke builder

- Angka pasti toleransi snap, ambang flux, dan rumus pemetaan lane (setel di lagu #1, lalu bekukan).
- Detail visual baris setlist mengikuti token `src/ui/tokens.css` dan gaya panel menu yang ada.
- Normalisasi loudness: ikuti angka *Voltage Overload* bila tercatat, atau -14 LUFS integrated untuk mix gabungan.
