# Setlist v1 — 12 Lagu Original (2026-12-10)

Desain: [2026-12-10-builtin-setlist-design.md](../../superpowers/specs/2026-12-10-builtin-setlist-design.md). Semua audio dihasilkan lewat akun ElevenLabs Starter proyek, lalu diproses offline.

## Sumber prompt

Prompt, BPM, subdivisi grid, durasi, tier, dan bintang setiap lagu ada di [`scripts/audio/setlist.json`](../../../scripts/audio/setlist.json) (satu sumber untuk script dan dokumen ini). Pola prompt mengikuti *Voltage Overload* ([phase6.md](phase6.md) §1): genre + BPM + nada dasar + instrumen khas + `punchy distorted lead electric guitar clearly in front of the mix` + struktur + `crisp guitar articulation for rhythm game charting, no vocals`. Prompt tidak menyebut band, artis, atau lagu nyata.

## Pipeline

1. `py scripts/audio/build_song.py generate <id>`: `POST /v1/music?output_format=mp3_44100_192` dengan `{prompt, music_length_ms, force_instrumental: true}` → `exports/audio/<id>/raw.mp3` (percobaan berikutnya `raw-try<n>.mp3`). Kredit dihitung dari selisih `character_count` di `/v1/user/subscription`; counter ini telat beberapa menit setelah generate musik, jadi selisihnya dibaca ulang setelahnya.
2. QC dengar oleh user: gitar listrik menonjol, tanpa vokal, akhir lagu tidak terpotong kasar.
3. `py scripts/audio/build_song.py build <id> [--raw <file>]`:
   - `demucs -n htdemucs_6s -d cpu` (±1 menit per 2:15 lagu di CPU).
   - `backing` = drums + bass + piano + other + vocals (`amix normalize=0`), `guitar` = stem guitar. Gagal bila RMS gitar < 0.25 × RMS backing.
   - Gain sama untuk kedua stem: mix backing+guitar dinormalisasi ke **−12.2 LUFS** (terukur dari *Voltage Overload*), puncak dibatasi −1 dBFS.
   - `ffmpeg -c:a libvorbis -q:a 5` → `public/assets/songs/<id>/{backing,guitar}.ogg`; panjang kedua stem harus sama (< 1 ms).
   - Grid: BPM dan fase dari stem drums (pencarian ±20% target, regresi least-squares onset drum). Gagal bila BPM nyata menyimpang > 4% dari target.
   - Chart: onset stem gitar (spectral flux), di-snap ke subdivisi grid, lane dari kontur pitch, penipisan per difficulty dengan jarak minimum Easy 0.42 s / Medium 0.19 s / Hard 0.12 s (sustain, chord, `maxSus` dari `DIFF` di `src/core/config.ts`; gap `DIFF` runtime membuat Medium lebih jarang dari Easy pada 120 BPM).
4. `py scripts/audio/build_song.py --self-test`: 8 tes sinyal sintetis (grid, penolakan BPM jauh, snap lurus/triplet, kontur lane, jarak not, urutan kepadatan Easy < Medium < Hard, keseimbangan stem).

## Validasi tanpa kredit (2026-12-10)

Pipeline `build` dijalankan pada mix stem *Voltage Overload* (tidak di-commit):
- BPM terdeteksi **147.999** (target 148). Serangan drum vs grid ketukan: median **−0.6 ms**, IQR −1.3..1.6 ms (n = 293).
- Not (dengan gap `DIFF` lama 0.42/0.32/0.17 s, sebelum diganti): Easy 160 (1.18/detik), Medium 260 (1.93/detik), Hard 643 (4.76/detik).
- Catatan: fase grid *Voltage Overload* lama (offset 6.3 ms) berbeda ±20 ms dari grid drum terukur (26.9 ms pada grid 1/8). Chart lama tidak diubah di fase ini.

## Hasil per lagu

| id | Percobaan | Kredit | BPM terdeteksi | RMS gitar / backing | Not E / M / H | Catatan |
|---|---|---|---|---|---|---|
| `garage-day-parade` | 1 | 1.350 | 119.999 (120) | 0.1285 / 0.2379 | 202 / 403 / 458 (+55 chord) | durasi 1:48 (diminta 2:00); 1 hold |
