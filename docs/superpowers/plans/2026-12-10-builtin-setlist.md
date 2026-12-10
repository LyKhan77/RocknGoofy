# Setlist Lagu Bawaan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambah 12 lagu original (ElevenLabs Music) ke setlist bawaan, masing-masing dengan stem `backing`/`guitar` dan chart Easy/Medium/Hard, plus daftar setlist di menu.

**Architecture:** Satu script Python offline (`scripts/audio/build_song.py`) membaca konfigurasi `scripts/audio/setlist.json`, memanggil ElevenLabs, memisah stem dengan Demucs, encode OGG, lalu membuat `chart.json` dari onset stem gitar yang di-snap ke grid BPM hasil deteksi stem drums. Game hanya menambah entri `BUILTIN_SONGS` dan merender daftar setlist dari array itu; jalur load lagu (`startBuiltinSong`) tidak berubah.

**Tech Stack:** Python 3.12 (`py`) + numpy/scipy + demucs `htdemucs_6s`, ffmpeg (libvorbis, ebur128), ElevenLabs `/v1/music`, TypeScript + Vite + Vitest + Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-builtin-setlist-design.md`

## Global Constraints

- Semua lagu instrumental: `force_instrumental: true`, `output_format=mp3_44100_192`.
- Prompt tidak boleh menyebut band, artis, atau lagu nyata.
- `ELEVENLABS_API_KEY` dibaca dari `.env` (gitignored); jangan pernah dicetak, di-log, atau ditulis ke file yang di-commit.
- File kerja (raw mp3, output Demucs) hanya di `exports/audio/<id>/` (gitignored).
- Output per lagu: `public/assets/songs/<id>/{backing.ogg,guitar.ogg,chart.json}`; path di chart memakai `/assets/songs/<id>/...` (sama seperti `voltage-overload`).
- Encode: `ffmpeg -c:a libvorbis -q:a 5`, kedua stem panjang sama, `encoderDelayMs: 0`.
- Chart schema `SongChartFile` v1; waktu 3 desimal; tanpa not di 1.5 detik pertama.
- Nilai difficulty disalin dari `src/core/config.ts` `DIFF`: easy `gap 0.42, sustain false, chords false, maxSus 0`; medium `gap 0.32, sustain true, chords false, maxSus 1.4`; hard `gap 0.17, sustain true, chords true, maxSus 2.2`.
- Setiap file baru di `public/assets/` wajib punya entri `manifest.json` (`validate-manifest.mjs` menolak file tak tercatat).
- Kredit: regenerate maks 2 kali per lagu; batch (Task 4) hanya dimulai setelah user menyetujui biaya terukur di checkpoint Task 3 Step 8.

## Review Focus

1. **BPM nyata ElevenLabs meleset dari prompt** → grid salah, semua not off-beat. Harapan: deteksi BPM di ±6% target, error keras bila hasil di luar ±4%. Tes: `--self-test` kasus klik 123 BPM dengan target 120 terdeteksi 123±0.3.
2. **Stem gitar nyaris kosong / gitar bocor ke `other`** → mute gitar tak terasa, chart jarang. Harapan: script berhenti bila RMS gitar < 0.25 × RMS backing. Tes: self-test `check_stem_balance` menolak gitar senyap.
3. **Lagu shuffle (triplet) di-snap ke grid lurus** → not terasa terlambat. Harapan: `subdivision: 3` di `setlist.json` dipakai grid. Tes: self-test onset triplet tersnap tepat ke grid 1/3.
4. **Fokus keyboard/gamepad hilang di daftar panjang yang di-scroll** → pemain tak tahu lagu mana terpilih. Harapan: fokus terlihat dan elemen di-`scrollIntoView({block:'nearest'})`. Tes: e2e ArrowDown sampai lagu terakhir, `document.activeElement` = lagu terakhir.
5. **Chart lagu baru gagal dimuat** → `startBuiltinSong` diam-diam jatuh ke Demo Riff. Harapan: unit test memvalidasi semua `chart.json` di `BUILTIN_SONGS` dari disk, termasuk file stem ada. Tes: `tests/unit/songCatalog.test.ts` loop semua lagu.

---

### Task 1: Pipeline script + konfigurasi setlist

**Files:**
- Create: `scripts/audio/setlist.json`
- Create: `scripts/audio/build_song.py`
- Create: `docs/audio/prompts/setlist-v1.md`

**Interfaces:**
- Produces:
  - `setlist.json`: array objek `{ id, title, artist, bpm, subdivision (2|3|4), lengthMs, tier ("warmup"|"main"|"headliner"|"encore"), stars (1-3), prompt }`, urutan = tabel spec §5 (tanpa `voltage-overload`).
  - CLI: `py scripts/audio/build_song.py generate <id>`, `py scripts/audio/build_song.py build <id>`, `py scripts/audio/build_song.py --self-test`.
  - Fungsi murni (dipakai self-test): `detect_grid(drums: np.ndarray, sr: int, target_bpm: float) -> tuple[float, float]` (bpm, phase detik); `pick_onsets(guitar: np.ndarray, sr: int, bpm: float, phase: float, subdivision: int) -> list[Onset]`; `build_difficulty(onsets: list[Onset], diff: str, bpm: float) -> list[dict]` (dict `{t, l, d?}`); `check_stem_balance(guitar: np.ndarray, backing: np.ndarray) -> None` (raise `ValueError`).
  - `Onset` = dataclass `{ t: float, strength: float (0..1), pitch_hz: float, sustain: float }`.

- [ ] **Step 1: Tulis `setlist.json`** dengan 12 lagu sesuai spec §5 (id, judul, band, BPM, durasi → `lengthMs`, tier, `stars`: warm-up 1, main 2, headliner/encore 3). `subdivision`: 3 untuk `stompbox-boogie`, 4 untuk `funky-fuzz-machine`, `sunburn-surf-patrol`, `mosh-pit-meteor`, `shred-tornado`, 2 untuk sisanya. Prompt mengikuti pola *Voltage Overload* (`docs/audio/prompts/phase6.md` §1): `<genre/feel>, <BPM> BPM, in <nada>, <instrumen khas>, punchy distorted lead electric guitar clearly in front of the mix, tight drums, bass guitar, <struktur>, crisp guitar articulation for rhythm game charting, no vocals`. Struktur khusus: `sakura-overdrive` "final chorus modulates up a half step"; `stage-dive-finale` "half-time feel intro, then full-time anthem with long guitar solo, same tempo throughout"; `fuzzbeard-lullaby` "drop D tuning, long sustained fuzz chords".

- [ ] **Step 2: Tulis self-test dulu** di `build_song.py` (`--self-test`, assert-based, sinyal sintetis sr 22050, tanpa ffmpeg):
  - `test_detect_grid`: klik (burst noise 10 ms) tiap ketukan 123 BPM fase 0.200 s, `target_bpm=120` → `abs(bpm-123) < 0.3`, `abs(phase-0.200) < 0.015`.
  - `test_detect_grid_rejects_far`: klik 140 BPM, target 120 → raise `ValueError`.
  - `test_pick_onsets_snap`: burst sinus (220/330/440/550/660 Hz naik, 120 ms) di posisi 1/8 grid 120 BPM ditambah jitter ±12 ms → waktu onset = grid ±1 ms, jumlah sama.
  - `test_pick_onsets_triplet`: burst di posisi 1/3 ketukan, `subdivision=3` → tersnap ke kelipatan `60/bpm/3`.
  - `test_lane_contour`: 10 onset pitch naik monoton → lane hasil `build_difficulty(..., 'hard', ...)` tidak pernah turun, dan dua pitch berbeda berturut-turut tidak memakai lane sama.
  - `test_gaps`: untuk tiap difficulty, selisih waktu antar not (beda waktu) ≥ `gap`; easy tanpa `d`; tidak ada `t < 1.5`.
  - `test_stem_balance`: gitar = 0.1 × noise backing → `ValueError`; gitar setara backing → lolos.

- [ ] **Step 3: Jalankan self-test, pastikan gagal**
  Run: `py scripts/audio/build_song.py --self-test`
  Expected: gagal (fungsi belum ada).

- [ ] **Step 4: Implementasi fungsi analisis.** Semua di sr 22050 mono, STFT win 2048 hop 256 (Hann), flux = jumlah `max(0, log1p(|X_t|) - log1p(|X_{t-1}|))`.
  - `detect_grid`: flux stem drums; untuk bpm di `target×[0.94, 1.06]` langkah 0.05 dan fase di `[0, 60/bpm)` langkah 1 hop, skor = rata-rata flux pada `phase + k·60/bpm`. Ambil skor maksimum. Bila `abs(bpm/target − 1) > 0.04` → `ValueError("detected <bpm> vs target <target>")`.
  - `pick_onsets`: flux stem gitar dinormalisasi ke 0..1; puncak lokal (jendela ±50 ms) di atas `median(1 s) + 0.08`; snap ke grid `step = 60/bpm/subdivision` dari `phase`; buang bila jarak ke grid > `0.3·step`; satu onset per titik grid (ambil terkuat). `pitch_hz` = frekuensi magnitude maksimum 80–1200 Hz di 60 ms setelah onset. `sustain` = waktu sampai RMS gitar (jendela 50 ms) turun < 50% nilai di onset, dibatasi onset berikutnya − 0.1 s.
  - `build_difficulty`: buang `t < 1.5`. Lane: kuantil log2(`pitch_hz`) seluruh lagu (20/40/60/80%) → lane 0–4; bila pitch berbeda > 0.5 semitone dari not sebelumnya tapi lane sama, geser ±1 searah perubahan pitch (clamp 0–4). Penipisan: proses onset urut `strength` menurun, terima bila tidak ada not diterima dalam `gap`. Sustain: hanya bila `DIFF.sustain` dan `sustain ≥ 60/bpm`, `d = min(sustain, maxSus)`. Chord (hard saja): onset dengan `strength` ≥ persentil 90 yang jatuh tepat di ketukan → tambah not lane tetangga (lane+1, atau lane−1 bila lane 4) pada `t` sama, tanpa `d`.
  - `check_stem_balance`: RMS gitar < 0.25 × RMS backing → `ValueError`.

- [ ] **Step 5: Jalankan self-test sampai lolos**
  Run: `py scripts/audio/build_song.py --self-test`
  Expected: `self-test OK` (7 tes).

- [ ] **Step 6: Implementasi subcommand.**
  - `generate <id>`: baca `.env` (parsing baris `KEY=VALUE` sederhana) → `POST https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192` (urllib, header `xi-api-key`, body `{prompt, music_length_ms, force_instrumental: true}`, timeout 600 s). Sebelum dan sesudah, `GET /v1/user/subscription` → cetak `credits used: <selisih character_count>`. Simpan `exports/audio/<id>/raw.mp3`; bila file sudah ada, simpan sebagai `raw-try<n>.mp3` dan jangan menimpa. Error HTTP → cetak status + body (tanpa header), exit 1.
  - `build <id> [--raw <file>]`: `py -m demucs -n htdemucs_6s -o exports/audio/<id>/demucs <raw>`; backing = `amix` drums+bass+piano+other+vocals (`normalize=0`); `check_stem_balance`; gain loudness sama untuk kedua stem dihitung dari mix backing+guitar (`ebur128`) ke target LUFS dari langkah 7; encode OGG; verifikasi durasi kedua OGG sama (`ffprobe`, selisih < 1 ms); jalankan analisis (`detect_grid` pada stem drums, `pick_onsets` pada stem guitar); tulis `chart.json`; cetak ringkasan: bpm terdeteksi, fase, RMS stem, jumlah not dan not/detik per difficulty. Self-check gagal bila not/detik easy < 0.5, medium < 0.8, hard < 1.0 atau not terakhir > durasi.

- [ ] **Step 7: Ukur target loudness dari *Voltage Overload*** (mix kedua stem yang ada) dan tulis angkanya sebagai konstanta `TARGET_LUFS` di script.
  Run: `ffmpeg -i public/assets/songs/voltage-overload/backing.ogg -i public/assets/songs/voltage-overload/guitar.ogg -filter_complex "amix=inputs=2:normalize=0,ebur128" -f null - 2>&1 | grep "I:"`
  Expected: satu nilai `I: <x> LUFS`.

- [ ] **Step 8: Tulis `docs/audio/prompts/setlist-v1.md`**: endpoint dan parameter, rujukan ke `scripts/audio/setlist.json` sebagai sumber prompt, langkah pipeline, dan tabel hasil (diisi per lagu di Task 2 dan 4: percobaan, kredit, BPM terdeteksi, RMS, jumlah not E/M/H).

- [ ] **Step 9: Commit**
  ```bash
  git add scripts/audio docs/audio/prompts/setlist-v1.md docs/superpowers
  git commit -m "feat(audio): setlist pipeline script with grid-snapped chart builder"
  ```

### Task 2: Lagu #1 end-to-end + katalog

**Files:**
- Modify: `src/audio/songCatalog.ts` (`BuiltinSongMeta`, `BUILTIN_SONGS`)
- Modify: `tests/unit/songCatalog.test.ts`
- Modify: `public/assets/manifest.json`
- Modify: `docs/credit-ledger.md`, `docs/audio/prompts/setlist-v1.md`
- Create: `public/assets/songs/garage-day-parade/{backing.ogg,guitar.ogg,chart.json}`

**Interfaces:**
- Consumes: CLI Task 1.
- Produces: `BuiltinSongMeta` bertambah `tier: 'warmup' | 'main' | 'headliner' | 'encore'` dan `stars: 1 | 2 | 3`; `export type SongTier = BuiltinSongMeta['tier']`. `BUILTIN_SONGS` berurutan sesuai setlist; `voltage-overload` = `tier: 'main', stars: 2`.

- [ ] **Step 1: Tulis tes gagal** di `tests/unit/songCatalog.test.ts`: `it('every builtin song has a valid chart and stems on disk')` — untuk tiap `BUILTIN_SONGS`: baca `public/` + `chartUrl` (buang `./`) dengan `fs`, `validateSongChart` tidak null, `chart.id === meta.id`, `chart.bpm === meta.bpm`, kedua path `tracks` ada di `public/`, tiap difficulty terurut naik, lane 0–4, `t >= 1.5`, `t + (d ?? 0) <= durationSec`. Plus `it('setlist order follows tiers')`: urutan tier tidak pernah mundur (`warmup` → `main` → `headliner` → `encore`). Tes chart `voltage-overload` lama tetap.
- [ ] **Step 2: Jalankan, pastikan gagal**
  Run: `npx vitest run tests/unit/songCatalog.test.ts`
  Expected: FAIL (field `tier` tidak ada / chart `garage-day-parade` tidak ada).
- [ ] **Step 3: Generate lagu #1**
  Run: `py scripts/audio/build_song.py generate garage-day-parade`
  Expected: `exports/audio/garage-day-parade/raw.mp3` ada, `credits used: <n>` tercetak.
- [ ] **Step 4: QC dengar (user).** Berikan path `raw.mp3` ke user: gitar listrik menonjol, tanpa vokal, akhir lagu tidak terpotong kasar, cocok dengan feel garage power-pop. Ditolak → `generate` lagi (maks 2 percobaan, lalu revisi prompt di `setlist.json` dan catat).
- [ ] **Step 5: Build**
  Run: `py scripts/audio/build_song.py build garage-day-parade`
  Expected: 3 file di `public/assets/songs/garage-day-parade/`, ringkasan BPM ≈120, self-check lolos.
- [ ] **Step 6: Daftarkan.** Tambah field `tier`/`stars` ke `BuiltinSongMeta`, entri `garage-day-parade` di posisi pertama `BUILTIN_SONGS` (data dari `setlist.json`), 3 entri manifest (`song.<id>.backing|guitar|chart`, provenance meniru `voltage-overload`, `prompt: "scripts/audio/setlist.json"`), baris `credit-ledger.md` (tanggal, ElevenLabs Starter, kredit terukur), baris hasil di `setlist-v1.md`.
- [ ] **Step 7: Tes lolos**
  Run: `npx vitest run tests/unit/songCatalog.test.ts && npm run build`
  Expected: PASS, build sukses.
- [ ] **Step 8: Commit**
  ```bash
  git add src/audio/songCatalog.ts tests/unit/songCatalog.test.ts public/assets docs
  git commit -m "feat(audio): add Garage Day Parade to builtin setlist"
  ```

### Task 3: Daftar setlist di menu

**Files:**
- Modify: `index.html:53-55` (ganti `btnSongMain`)
- Modify: `src/ui/screens.ts:146-150` (render + handler)
- Modify: `src/styles/main.css` (dekat `#drop`, baris ±362)
- Modify: `src/ui/creditsScreen.ts:29`
- Modify: `tests/e2e/smoke.spec.ts:124`

**Interfaces:**
- Consumes: `BUILTIN_SONGS`, `SongTier` (Task 2); event `action:startBuiltinSong` (ada); `input:padNav` / `input:padConfirm` (ada, dipancarkan gamepad di luar fase `play`).
- Produces: markup `<div id="setlist">` berisi `<div class="setTier">` (label) dan `<button class="setSong" data-song="<id>">` berisi `<span class="setTitle">`, `<span class="setBand">`, `<span class="setBpm">`, `<span class="setStars">`.

- [ ] **Step 1: Tulis e2e gagal** di `smoke.spec.ts`: ganti `page.click('#btnSongMain')` dengan `page.click('#setlist [data-song="voltage-overload"]')`. Tambah sebelum itu: `#setlist .setSong` count = `BUILTIN_SONGS.length` (nilai literal saat menulis tes), label tier pertama = `WARM-UP`; fokus `.setSong` pertama, `ArrowDown` → `activeElement.dataset.song` = `data-song` elemen kedua; baca `n = await page.locator('#setlist .setSong').count()` saat runtime (jangan literal, jumlah bertambah di Task 4), tekan `ArrowDown` sampai n−1 kali dari awal → `activeElement` = `.setSong` terakhir dan `toBeInViewport()`. Tambah: klik `[data-song="garage-day-parade"]` → HUD tampil dengan `#hudSub` berisi `HAND-CHARTED`, lalu `Escape` + kembali ke menu (pola tes yang sudah ada).
- [ ] **Step 2: Jalankan, pastikan gagal**
  Run: `npx playwright test tests/e2e/smoke.spec.ts`
  Expected: FAIL (`#setlist` tidak ada).
- [ ] **Step 3: Implementasi.**
  - `index.html`: `btnSongMain` diganti `<div id="setlist" aria-label="Setlist"></div>`; `btnDemo` dan `btnPick` tetap di `.row` di bawahnya.
  - `screens.ts`: `private renderSetlist(): void` dipanggil sekali di `bindMenuEvents` — label tier `WARM-UP` / `MAIN SET` / `HEADLINER` / `ENCORE` setiap tier berganti; bintang `★` × stars + `☆` × (3 − stars); BPM `"<bpm> BPM"`. Klik tombol → `blurActiveButton()`, `audio:uiClick`, `action:startBuiltinSong`. `private moveSetlistFocus(dy: number, enterFromOutside = false): boolean` meniru `bandScreen.moveGridFocus` (1 kolom): keydown `ArrowUp`/`ArrowDown` saat fokus di dalam `#setlist`; `input:padNav` saat `#menu` terlihat (masuk dari luar ke lagu pertama); `input:padConfirm` meng-klik `.setSong` yang fokus. Setelah fokus pindah: `scrollIntoView({ block: 'nearest' })`.
  - `main.css`: `#setlist` `max-height` ±260px + `overflow-y: auto`; `.setSong` satu baris grid (judul kiri, BPM + bintang kanan, band kecil di bawah judul); `:focus-visible` dan `:hover` memakai token aksen yang dipakai tombol `.primary`; `.setTier` label kecil uppercase. Pakai variabel di `tokens.css`, tanpa warna baru.
  - `creditsScreen.ts`: ganti "original instrumental *Voltage Overload*" menjadi "original instrumental setlist (`${BUILTIN_SONGS.length}` songs)".
- [ ] **Step 4: Tes lolos**
  Run: `npx playwright test tests/e2e/smoke.spec.ts && npm run build`
  Expected: PASS.
- [ ] **Step 5: Cek visual** menu di 1280×720 dan 1920×1080 (screenshot Playwright): panel tidak meluber, fokus terlihat jelas.
- [ ] **Step 6: Main-test `garage-day-parade`** di `npm run dev` pada Easy, Medium, Hard: not terasa di ketukan, hold wajar, miss membuat gitar mute. Chart terasa salah → setel ambang di Task 1 (`pick_onsets`/`build_difficulty`), `build` ulang, ulangi.
- [ ] **Step 7: Commit**
  ```bash
  git add index.html src/ui src/styles tests/e2e
  git commit -m "feat(menu): setlist picker with keyboard and gamepad navigation"
  ```
- [ ] **Step 8: Checkpoint user.** Laporkan: kredit lagu #1, proyeksi × 11 lagu (+30% cadangan regenerate) vs sisa kredit, catatan kualitas chart. **Task 4 tidak dimulai tanpa persetujuan user.**

### Task 4: Batch 11 lagu sisanya (setelah persetujuan user di Task 3 Step 8)

**Files:**
- Create: `public/assets/songs/<id>/*` untuk 11 id sisanya
- Modify: `src/audio/songCatalog.ts`, `public/assets/manifest.json`, `docs/credit-ledger.md`, `docs/audio/prompts/setlist-v1.md`

**Interfaces:**
- Consumes: CLI Task 1, struktur katalog Task 2.

Per lagu, urut setlist:
- [ ] **Step 1: Generate** — `py scripts/audio/build_song.py generate <id>`; catat kredit.
- [ ] **Step 2: QC dengar** — kriteria Task 2 Step 4. Kumpulkan path beberapa lagu sekaligus untuk didengar user dalam satu putaran.
- [ ] **Step 3: Build** — `py scripts/audio/build_song.py build <id>`; bila `detect_grid` atau `check_stem_balance` gagal: regenerate (dalam batas 2), atau revisi prompt (catat di `setlist-v1.md`).
- [ ] **Step 4: Daftarkan** — entri `BUILTIN_SONGS` di posisi setlist, 3 entri manifest, ledger, tabel hasil.
- [ ] **Step 5: Tes** — `npx vitest run tests/unit/songCatalog.test.ts`; Expected: PASS.
- [ ] **Step 6: Commit per 2–3 lagu**
  ```bash
  git add public/assets src/audio/songCatalog.ts docs
  git commit -m "feat(audio): add <judul> to builtin setlist"
  ```

Bila kredit habis sebelum 11 lagu: berhenti, commit yang sudah jadi, laporkan ke user (setlist tetap jalan dengan lagu yang ada).

### Task 5: Verifikasi akhir

- [ ] **Step 1:** `npm test && npm run build && npx playwright test` → semua PASS.
- [ ] **Step 2:** Main 1 lagu per tier di `npm run dev` (Easy dan Hard): not di ketukan, hold terasa wajar, mute gitar saat miss.
- [ ] **Step 3:** Ukuran build: `du -sh dist/assets/songs` dicatat di `setlist-v1.md`.
- [ ] **Step 4:** Commit sisa dokumen bila ada.
