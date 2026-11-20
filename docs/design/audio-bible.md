# Audio Bible

## 1. Arah musik

Satu lagu original untuk slice: arena rock goofy, 140–160 BPM, sekitar 2:30. Riff gitar harus jelas dan bisa ditandai chart. Semua musik original dan dihasilkan (ElevenLabs Music atau sejenis). Tidak ada lagu berlisensi pihak ketiga.

Lagu bawaan memakai chart tulis tangan. Draft chart boleh dibuat dari analisis FFT lalu dirapikan manual.

## 2. Stem

Target lima stem terpisah: drums, bass, rhythm guitar, lead guitar (stem pemain), vocals.

- Mekanik "stem gitar mute saat miss" menurunkan volume lead guitar dan memutar gesekan salah.
- Kalau generator tidak menghasilkan stem terpisah, fallback: satu mix penuh ditambah lead guitar yang diproduksi terpisah. Keputusan fallback dicatat sebagai ADR saat Phase 6.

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

20–30 baris, satu suara. Persona: pembawa acara festival yang terlalu antusias. Kelompok baris: callout judgement, awal lagu, masuk Overdrive, amp meledak, hasil. Setiap baris punya key i18n dan subtitle.

## 6. Mixing

- Prioritas: stem lead guitar > announcer > crowd > musik lainnya > SFX UI.
- Announcer ducking pada musik sebesar tentatif 4 dB saat bicara.
- Master limiter untuk mencegah clipping di Overdrive.

## 7. Alur ElevenLabs

ElevenLabs tidak terhubung sebagai tool di sesi pengembangan ini. Aset dibuat lewat web atau API key milik pemilik proyek, atau lewat skrip terpisah yang disiapkan kemudian.

1. Cek saldo kredit dan lisensi komersial paket yang dipakai.
2. Tulis prompt di `docs/audio/prompts/` dengan versi.
3. Generate, dengar, dan terima atau tolak.
4. Catat di [credit-ledger](../credit-ledger.md): tanggal, prompt, biaya, hasil, file.
5. Normalisasi loudness dan simpan di `public/assets/audio/`.

## 8. Lisensi dan disclosure

Lisensi komersial paket ElevenLabs harus dicek sebelum rilis. Game wajib mencantumkan disclosure konten AI di halaman rilis (Steam mewajibkannya, dan ketentuan itch.io dicek sebelum rilis) dan di layar credits.
