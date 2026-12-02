# Audio Bible

## 1. Arah musik

Satu lagu original untuk slice: arena rock goofy, 140–160 BPM, sekitar 2:30. Riff gitar harus jelas dan bisa ditandai chart. Semua musik original dan dihasilkan (lane `music` Genex). Tidak ada lagu berlisensi pihak ketiga.

Lagu bawaan memakai chart tulis tangan. Draft chart boleh dibuat dari analisis FFT lalu dirapikan manual.

## 2. Stem

Lane `music` Genex menghasilkan satu *looping instrumental* berdurasi 10–300 detik, tanpa stem terpisah. Rencana awal lima stem (drums, bass, rhythm guitar, lead guitar, vocals) tidak tersedia lewat jalur ini.

- Mekanik "stem gitar mute saat miss" menurunkan volume lead guitar dan memutar gesekan salah.
- **Keputusan ([ADR-0011](../adr/0011-stem-mute-offline-split.md)):** lagu stereo utuh dipisahkan offline memakai **Demucs** menjadi dua file sinkron (`backing` + `guitar`), lalu engine me-mute track `guitar` saat miss. Cadangan bila ada artefak berat: backing track tanpa lead + `Synth` in-game.

## 3. Format

Format file final belum diputuskan. Yang perlu diverifikasi sebelum memilih: dukungan `decodeAudioData` di Chrome, Firefox, dan Edge, serta offset encoder (encoder delay) yang menggeser timing. Offset dicatat di metadata lagu (`encoderDelayMs`) dan dikompensasi di clock. Wizard kalibrasi hanya menangani latency perangkat, bukan offset encoder.

## 4. SFX

| Kelompok | Isi |
|---|---|
| Gitar | Gesekan pick, gesekan salah (miss), kilat petir |
| Amp | Dengung, buzz, sekring putus (amp meledak) |
| Crowd | Lapisan sorak per tahap energi, boo, chant |
| UI | Klik, hover, pembelian Picks, kartu re-roll |
| Panggung | Pyro, konfeti |

Lapisan crowd dikunci ke tahap energi (GDD 5.4). Boo dan cheer yang sekarang procedural di `Audio_` boleh dipertahankan sebagai fallback.

## 5. Announcer

20–30 baris, satu suara dari preset lane `voice` Genex (`narrator`, `heroine`, `gruff`, `elder`, `robot`, `imp`). Kandidat `gruff` atau `narrator`, diuji pada generate pertama. Persona: pembawa acara festival yang terlalu antusias. Kelompok baris: callout judgement, awal lagu, masuk Overdrive, amp meledak, hasil. Setiap baris punya key i18n dan subtitle.

## 6. Mixing

- Prioritas: stem lead guitar > announcer > crowd > musik lainnya > SFX UI.
- Announcer ducking pada musik sebesar tentatif 4 dB saat bicara.
- Master limiter untuk mencegah clipping di Overdrive.

## 7. Alur Genex (backend ElevenLabs)

Audio dibuat lewat lane Genex `sfx` (2 kredit), `music` (27 kredit), dan `voice` (12 kredit), yang memakai ElevenLabs ([ADR-0008](../adr/0008-ai-asset-sources.md)). Biaya `voice` per baris atau per panjang teks belum diketahui dan diukur pada generate pertama.

1. Cek saldo (`doctor`) dan lisensi komersial output Genex.
2. Tulis prompt di `docs/audio/prompts/` dengan versi.
3. Generate, dengar, dan terima atau tolak.
4. Catat di [credit-ledger](../credit-ledger.md): tanggal, prompt, biaya, hasil, file.
5. Normalisasi loudness dan simpan di `public/assets/audio/`.

## 8. Lisensi dan disclosure

Lisensi komersial output Genex (termasuk lane ElevenLabs) harus dicek sebelum rilis. Game wajib mencantumkan disclosure konten AI di halaman rilis (Steam mewajibkannya, dan ketentuan itch.io dicek sebelum rilis) dan di layar credits.
