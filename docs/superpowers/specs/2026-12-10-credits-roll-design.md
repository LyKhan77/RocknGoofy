# Credits "End Credits Roll" (desain singkat)

- **Tanggal:** 2026-12-10
- **Status:** disetujui user 2026-12-10; diimplementasikan (ikut v0.3.0)
- **Branch:** `feat/ui-redesign` (ikut rilis 0.3.0 yang belum di-merge)
- **Mockup:** kanvas "Rock & Goofy UI Redesign Concepts", artboard *Credits B · End Credits Roll* (dipilih user dari 4 konsep)

## Intent

User ingin layar Credits seperti kredit musik/film konser. Isinya apresiasi untuk tools dan stack yang membantu pembuatan game ini, termasuk AI. Produser: **Lee Khan**.

## Approaches

| Konsep | Isi | Keputusan |
|---|---|---|
| A Liner Notes | Sampul vinyl terbuka | Tidak dipilih |
| **B End Credits Roll** | Kredit bergulir | **Dipilih user** |
| C Cassette J-Card | Sisipan kaset | Tidak dipilih |
| D Tour Tee | Punggung kaos tur | Tidak dipilih |

Cara membangun B hanya satu yang masuk akal di kode ini. Gulungan dibuat dengan animasi CSS `translateY`, dan kecepatannya diatur lewat `Animation.playbackRate` (Web Animations API).

## Goals

1. **Gulungan:** `#creditsScreen` menjadi kolom tengah 700px yang bergulir dari bawah ke atas (±70 detik). Kolom diberi mask fade di atas dan bawah, dan panggung 3D terlihat di belakangnya.
2. **Isi kredit, berurutan** (copy English, sesuai mockup B):
   - "ROCK & GOOFY!!!" / "THE GOOFY SESSIONS";
   - Produced, directed & play-tested by **Lee Khan**;
   - Code co-written with **Claude (Anthropic) via Claude Code**;
   - **THE MUSIC:** ElevenLabs Music · Demucs htdemucs_6s (Meta AI, MIT) · FFmpeg + libvorbis · ElevenLabs TTS "Charlie" · ElevenLabs SFX;
   - **THE STAGE:** MaPic (Qwen-Image) · Genex (Tripo) · Blender, Draco (Google, Apache-2.0) · three.js (MIT) · TypeScript, Vite;
   - **THE CREW:** Vitest, Playwright · Python, NumPy, SciPy · Anton (Vernon Adams), Barlow (Jeremy Tribby), SIL OFL · Superpowers, Impeccable, Claude artifacts · GitHub, Vercel;
   - **IF THE TOOLS FORMED A BAND** (bagian lucu);
   - **FEATURING (ALL FICTIONAL):** band diambil dari `BUILTIN_SONGS` (unik, berurutan);
   - **AI DISCLOSURE:** daftar dari manifest yang sudah ada (`#creditsAiList`, dihitung dari `manifest.json`, isinya tidak berubah);
   - penutup "THANKS FOR TURNING IT UP TO 11".
3. **Musik:** klip `preview.ogg` *Stage Dive Finale* (encore) diputar loop di `volumeMusic` selama layar tampil (pola `HTMLAudioElement` yang sama dengan Set List), lalu berhenti saat keluar. Label "NOW PLAYING · STAGE DIVE FINALE".
4. **Kontrol:**
   - menahan Space atau pointer = 4×; lepas = 1×;
   - gamepad A men-toggle 4×;
   - Esc / B / `#btnCreditsClose` → menu.

   Saat gulungan selesai, layar berhenti di kartu penutup dan tombol Back mendapat fokus.
5. **Reduced motion:** tanpa animasi; kolom menjadi daftar diam yang bisa di-scroll.

## Non-goals

- Memutar lagu penuh. Stem penuh ±80 MB terdekode, jadi cukup klip 20 detik yang di-loop.
- Hold-to-fast-forward di gamepad (event pad hanya saat tombol ditekan, jadi A men-toggle).
- Konsep A/C/D.

## Keputusan saya (mohon dicek)

- Sumber mesh 3D ditulis **Genex (Tripo)**, mengikuti manifest dan Credits lama. ADR-0008 menyebut Meshy; belum dijawab user.
- Ikut versi 0.3.0 (belum dirilis), bukan 0.4.0.
- Jumlah aset AI di disclosure dihitung dari manifest saat runtime (sekarang 67 dari 80), bukan angka mati.

## Testing

- **Unit:** fungsi murni `uniqueArtists(songs)` (urutan setlist, tanpa duplikat: Kiki Voltage & The Goofs muncul sekali).
- **e2e:** buka Credits → `#creditsAiList` masih berisi `prop.amp-stack` dan `ElevenLabs`, teks "Lee Khan" ada, animasi gulungan berjalan (`getAnimations().length > 0`), lalu Esc → menu dan preview berhenti.
- Screenshot di 1280×720 dan 1036×695, plus reduced-motion.
