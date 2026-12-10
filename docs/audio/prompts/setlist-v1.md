# Setlist v1 — 12 Lagu Original (2026-12-10)

Desain: [2026-12-10-builtin-setlist-design.md](../../superpowers/specs/2026-12-10-builtin-setlist-design.md). Semua audio dihasilkan lewat akun ElevenLabs Starter proyek, lalu diproses offline.

## Sumber prompt

Prompt, BPM, subdivisi grid, durasi, tier, dan bintang setiap lagu ada di [`scripts/audio/setlist.json`](../../../scripts/audio/setlist.json) (satu sumber untuk script dan dokumen ini). Pola prompt mengikuti *Voltage Overload* ([phase6.md](phase6.md) §1): genre + BPM + nada dasar + instrumen khas + `punchy distorted lead electric guitar clearly in front of the mix` + struktur + `crisp guitar articulation for rhythm game charting, no vocals`. Prompt tidak menyebut band, artis, atau lagu nyata.

## Pipeline

1. `py scripts/audio/build_song.py generate <id>`: `POST /v1/music?output_format=mp3_44100_192` dengan `{prompt, music_length_ms, force_instrumental: true}` → `exports/audio/<id>/raw.mp3` (percobaan berikutnya `raw-try<n>.mp3`). Kredit dihitung dari selisih `character_count` di `/v1/user/subscription`; counter ini telat beberapa menit setelah generate musik, jadi selisihnya dibaca ulang setelahnya.
2. QC dengar oleh user: gitar listrik menonjol, tanpa vokal, akhir lagu tidak terpotong kasar. Batch 11 lagu: user memilih mendengar semuanya sekaligus di akhir; pipeline memakai cek otomatis (BPM, keseimbangan stem, vokal) sebagai gerbang sementara.
3. `py scripts/audio/build_song.py build <id> [--raw <file>]`:
   - `demucs -n htdemucs_6s -d cpu` (±1 menit per 2:15 lagu di CPU).
   - `backing` = drums + bass + piano + other + vocals (`amix normalize=0`), `guitar` = stem guitar. Gagal bila RMS gitar < 0.25 × RMS backing.
   - Gain sama untuk kedua stem: mix backing+guitar dinormalisasi ke **−12.2 LUFS** (terukur dari *Voltage Overload*), puncak dibatasi −1 dBFS.
   - `ffmpeg -c:a libvorbis -q:a 5` → `public/assets/songs/<id>/{backing,guitar}.ogg`; panjang kedua stem harus sama (< 1 ms).
   - Grid: BPM dan fase dari stem drums (pencarian ±20% target, regresi least-squares onset drum). Gagal bila BPM nyata menyimpang > 4% dari target.
   - Chart: onset stem gitar (spectral flux), di-snap ke subdivisi grid, lane dari kontur pitch, penipisan per difficulty dengan jarak minimum Easy 0.42 s / Medium 0.19 s / Hard 0.12 s (sustain, chord, `maxSus` dari `DIFF` di `src/core/config.ts`; gap `DIFF` runtime membuat Medium lebih jarang dari Easy pada 120 BPM).
   - Cek vokal: gagal bila stem `vocals` Demucs > 20% mix di ≥ 2 detik (`check_vocals`; instrumental bersih ±0.001–0.002). `--allow-vocals` mengubahnya jadi peringatan untuk kasus pad/synth yang ikut masuk stem vokal; lagu itu wajib didengar user.
   - Akhir `build` memanggil `preview`.
4. `py scripts/audio/build_song.py preview <id>`: klip menu 20 detik (`preview.ogg`, Vorbis q3, ±300 KB) dari jendela 20 detik paling keras mix backing+guitar yang di-ship, awal di-snap ke not chart Hard, fade in 0.4 s / out 2 s.
5. `py scripts/audio/register_songs.py`: upsert entri manifest (backing, guitar, chart, preview) dan tulis ulang `BUILTIN_SONGS` sesuai urutan `setlist.json` (*Voltage Overload* membuka tier Main). Idempoten.
6. `py scripts/audio/build_song.py --self-test`: 10 tes sinyal sintetis (grid, penolakan BPM jauh, snap lurus/triplet, kontur lane, jarak not, urutan kepadatan Easy < Medium < Hard, keseimbangan stem, deteksi vokal, awal preview).

## Validasi tanpa kredit (2026-12-10)

Pipeline `build` dijalankan pada mix stem *Voltage Overload* (tidak di-commit):
- BPM terdeteksi **147.999** (target 148). Serangan drum vs grid ketukan: median **−0.6 ms**, IQR −1.3..1.6 ms (n = 293).
- Not (dengan gap `DIFF` lama 0.42/0.32/0.17 s, sebelum diganti): Easy 160 (1.18/detik), Medium 260 (1.93/detik), Hard 643 (4.76/detik).
- Catatan: fase grid *Voltage Overload* lama (offset 6.3 ms) berbeda ±20 ms dari grid drum terukur (26.9 ms pada grid 1/8). Chart lama tidak diubah di fase ini.

## Hasil per lagu

| id | Percobaan | Kredit | BPM terdeteksi | RMS gitar / backing | Not E / M / H | Catatan |
|---|---|---|---|---|---|---|
| `garage-day-parade` | 1 | 1.350 | 119.999 (120) | 0.1285 / 0.2379 | 202 / 403 / 458 (+55 chord) | durasi 1:48 (diminta 2:00); 1 hold |
| `fuzzbeard-lullaby` | 1 | ≈1,350 | 78.000 (78) | 0.1561 / 0.2097 | 133 / 265 / 296 | durasi 1:50 (diminta 2:00); hold M/H 0/0; vokal maks 0.045 |
| `stompbox-boogie` | 1 | ≈1,600 | 108.000 (108) | 0.1446 / 0.1798 | 217 / 254 / 572 | durasi 2:10 (diminta 2:10); hold M/H 0/0; vokal maks 0.157 |
| `neon-highway` | 1 | ≈1,600 | 117.999 (118) | 0.0994 / 0.2181 | 139 / 270 / 310 | durasi 2:10 (diminta 2:10); hold M/H 4/4; **build pertama gagal cek vokal** (detik 0:15–0:17, rasio 0.30–0.42, kemungkinan pad synth) → dibangun ulang dengan `--allow-vocals`; **dengar 0:15–0:17** |
| `sunburn-surf-patrol` | 1 | ≈1,660 | 151.998 (152) | 0.1672 / 0.2124 | 180 / 578 / 645 | durasi 2:15 (diminta 2:15); hold M/H 2/2; vokal maks 0.151 |
| `skate-ramp-riot` | 1 | ≈1,770 | 167.999 (168) | 0.1382 / 0.2106 | 214 / 336 / 825 | durasi 2:24 (diminta 2:15); hold M/H 3/3; vokal maks 0.167 |
| `checkerboard-chaos` | 1 | ≈1,660 | 160.000 (160) | 0.0805 / 0.2406 | 199 / 347 / 605 | durasi 2:15 (diminta 2:15); hold M/H 0/0; vokal maks 0.167 |
| `funky-fuzz-machine` | 1 | ≈1,660 | 104.000 (104) | 0.0832 / 0.1776 | 229 / 384 / 848 | durasi 2:15 (diminta 2:15); hold M/H 0/0; vokal maks 0.159 |
| `sakura-overdrive` | 1 | ≈2,070 | 177.999 (178) | 0.1389 / 0.2235 | 272 / 407 / 979 | durasi 2:48 (diminta 2:20); hold M/H 7/7; vokal maks 0.178 |
| `mosh-pit-meteor` | 1 | ≈1,480 | 191.998 (192) | 0.1421 / 0.2387 | 192 / 338 / 530 | durasi 2:00 (diminta 2:20); hold M/H 15/21; vokal maks 0.071 |
| `shred-tornado` | 1 | ≈1,600 | 176.001 (176) | 0.1849 / 0.2038 | 208 / 394 / 632 | durasi 2:10 (diminta 2:20); hold M/H 2/1; vokal maks 0.237 |
| `stage-dive-finale` | 1 | ≈1,850 | 140.000 (140) | 0.1423 / 0.1819 | 330 / 658 / 768 | durasi 2:30 (diminta 2:30); hold M/H 1/1; vokal maks 0.168 |

Kredit per lagu batch adalah perkiraan (durasi × ±12.3 kredit/detik): counter ElevenLabs hanya terbaca per kelompok 2–3 lagu. Total terukur setlist (12 lagu): **19.477 kredit** (counter 1.907 → 21.384); sisa paket ±14.9k.

Catatan chart untuk play-test:
- Hold jarang (0–21 per lagu). Konsisten dengan *Voltage Overload* (0 hold di semua difficulty): sustain dibatasi onset gitar berikutnya.
- Kepadatan Hard tinggi di beberapa lagu Main: *Funky Fuzz Machine* 6.28 not/detik, *Skate Ramp Riot* 5.73 (VO Hard 4.6).
- *Stompbox Boogie* (shuffle triplet 108 BPM): Medium 254 vs Easy 217, nyaris setara, karena langkah triplet 0.185 s < gap Medium 0.19 s.
- Gitar pelan relatif backing di *Checkerboard Chaos* (0.33×) dan *Neon Highway* (0.46×): efek gitar mati saat miss lebih halus.
- Ukuran build `dist/assets/songs`: 65 MB (13 lagu; klip preview total 3.6 MB).
