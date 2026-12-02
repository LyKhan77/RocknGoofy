# Phase 6 Audio Prompts (2026-12-02)

Semua audio dihasilkan lewat akun ElevenLabs Starter milik proyek (0 kredit Genex) lalu diproses offline (`Demucs htdemucs_6s` + `ffmpeg libvorbis` normalisasi loudness) sebelum masuk `public/assets/`.

## 1. Lagu Original — *Voltage Overload* (148 BPM, ~2:15)

- **Endpoint:** ElevenLabs `/v1/music?output_format=mp3_44100_192`, `music_length_ms: 135000`, `force_instrumental: true`
- **Prompt:**
  `High-energy upbeat goofy arena thrash rock instrumental, 148 BPM, punchy distorted lead electric guitar riff with catchy melodic solo, tight driving rock drums, chunky bass guitar, stadium festival energy, crisp guitar articulation for rhythm game charting, no vocals`
- **Offline Stem Split ([ADR-0011](../../adr/0011-stem-mute-offline-split.md)):**
  - `python -m demucs -n htdemucs_6s`
  - RMS terukur: `guitar = 0.1131`, `drums = 0.1225`, `bass = 0.0850`, `piano/vocals/other <= 0.0004` (pemisahan bersih tanpa kebocoran vokal).
  - Encode seragam `ffmpeg -c:a libvorbis -q:a 5`: `backing.ogg` (`135.0298s`, 2.65 MB) & `guitar.ogg` (`135.0298s`, 2.33 MB), drift `0.0 ms`, `encoderDelayMs: 0`.
- **Chart deterministik (`public/assets/songs/voltage-overload/chart.json`):** `Easy = 260`, `Medium = 525`, `Hard = 620` notes pada grid 148 BPM (phase offset `6.3 ms`).

## 2. 8 Core SFX (`/v1/sound-generation`, normalisasi `-16 LUFS` → `public/assets/audio/sfx/*.ogg`)

| ID | Durasi | Prompt |
|---|---|---|
| `miss-twang` | 0.6s | Discordant muted electric guitar string buzz and wrong fret twang, short punchy sound effect |
| `overdrive-lightning` | 1.8s | Electric guitar power chord fused with loud crackling thunderbolt lightning strike, stadium rock energy |
| `amp-blown` | 1.8s | Guitar tube amplifier electrical short circuit pop, fuse blowing out, sparks and power-down hum |
| `pyro-blast` | 1.5s | Rock concert stage pyrotechnic flame jet whoosh and punchy boom |
| `crowd-cheer` | 3.0s | Enthusiastic outdoor rock festival stadium crowd roaring cheer and applause |
| `crowd-boo` | 2.4s | Playful cartoon rock concert crowd groaning and booing |
| `ui-click` | 0.5s | Crisp heavy metallic guitar amplifier toggle switch click, short tactile mechanical sound |
| `ui-buy` | 0.9s | Bright electric guitar pick harmonic chime strum, positive shop purchase sound effect |

## 3. 16 Baris Announcer Festival (`/v1/text-to-speech`, voice `Charlie` `IKne3meq5aSn9XLyUdCD`, `eleven_turbo_v2_5`, normalisasi `-15 LUFS` → `public/assets/audio/voice/*.ogg`)

- `start-1`: "Festival! Make some noise for Voltage Overload!"
- `start-2`: "Crank the amps! Show them what you got!"
- `shred-1`: "Shred!"
- `shred-2`: "Pure lightning!"
- `rockin-1`: "Rockin'!"
- `streak-1`: "Unstoppable riff! Keep it rolling!"
- `streak-2`: "The pit is going wild!"
- `miss-1`: "Oops! Watch those frets!"
- `miss-2`: "Whoa, blame the amp on that one!"
- `overdrive-1`: "Turned up to eleven! Overdrive!"
- `overdrive-2`: "Lightning strike! The crowd is storming the stage!"
- `amp-blown-1`: "Amp blown! Somebody grab a spare fuse!"
- `encore-1`: "The crowd lost their minds! Encore earned!"
- `complete-1`: "Solid set! The festival still stands!"
- `surf-1`: "Crowd surfers incoming!"
- `gear-1`: "Fresh axe! Looking loud!"
