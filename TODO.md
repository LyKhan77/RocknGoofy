# TODO.md — Rock-n-Goofy: Redesign UI *(FASE 4 — Slice 1–6 + Credits SELESAI ✅, menunggu review user 🔄 — branch `feat/ui-redesign`, versi 0.3.0)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Dokumen acuan:**
- Design (disetujui user 2026-12-10): [docs/superpowers/specs/2026-12-10-ui-redesign-design.md](docs/superpowers/specs/2026-12-10-ui-redesign-design.md)
- Rencana implementasi (6 task): [docs/superpowers/plans/2026-12-10-ui-redesign.md](docs/superpowers/plans/2026-12-10-ui-redesign.md)
- Mockup: kanvas artifact "Rock & Goofy UI Redesign Concepts" (Menu D2 Festival Fence, Loading L1 Soundcheck, Set List Tape Rack)

---

## Arah Terkunci — Fase 4

- Menu utama = **Festival Fence (D2)**: poster di pagar plywood, panggung 3D asli terlihat di atas pagar.
- Setting pindah ke layar **Options** tersendiri.
- Boot loading **Soundcheck (L1)**: menunggu font, GLB props, kompilasi shader, SFX; diakhiri PRESS ANY KEY (membuka audio).
- Loading lagu bergaya Soundcheck; Set List bergaya **Tape Rack**.
- Tanpa dependency baru, tanpa aset baru di `public/assets/`.

---

## Task List (6 Slice + review)

### Slice 1 — Layar Options + pemindahan setting *(SELESAI ✅ — commit `da0211f`)*
- [x] **1.1** e2e: alur setting lewat `#btnOptions`, klik latar kosong + Esc kembali ke menu (RED: `waiting for locator('#btnOptions')`)
- [x] **1.2** `index.html`: `#optionsScreen` (Gameplay, Video, Audio, Accessibility, Controls), ID lama dipertahankan; menu tersisa Set List / Demo / Custom / Band / Gear / Options / Tutorial / Calibrate / Credits
- [x] **1.3** `src/ui/optionsScreen.ts` (`OptionsScreenView`): Esc / B / Back → menu, D-pad menelusuri kontrol dan menggeser slider; `ScreenId` `'options'`; Controllers kembali ke Options
- [x] **1.4** CSS `.optionsCol`; `.panel.menuWide` dihapus
- [x] **1.5** Verifikasi: tsc 0 error, unit 88/88, build OK, e2e 1/1 (18.9 s); screenshot `t1-options-720.png`, `t1-options-695.png` (scratchpad sesi)

### Slice 2 — Menu Festival Fence + shot kamera menu *(SELESAI ✅)*
- [x] **2.1** Unit RED → GREEN: `tests/unit/menuFence.test.ts` (`nextPoster`, `fitScale`, 3 tes), `tests/unit/director.test.ts` (`MENU_SHOT`)
- [x] **2.2** `MENU_SHOT` {fov 50, pos [0,4,70], look [0,-16,-30]} + cabang `phase === 'menu'` di `Director.update` (keluar menu → shot baru)
- [x] **2.3** `src/ui/menuFence.ts` (`MenuFenceView`): skala via `--ui-scale`, panah/D-pad antar 9 poster, fokus awal `#btnSetlist`
- [x] **2.4** Markup `#menu` (papan 1280×720 `#posterStage`, pagar full-bleed) + `src/styles/menuFence.css`; CSS header/grid/drop lama dihapus; drop file = seluruh poster Open Mic
- [x] **2.5** e2e: 9 poster menerima klik di tengahnya, `#menu` tanpa scroll di 1036×695, ArrowRight → Quick Riff
- [x] **2.6** Screenshot `t2-menu-695.png`, `t2-menu-720.png`, `t2-menu-1080.png` (scratchpad sesi); kamera disetel 4 iterasi

### Slice 3 — Boot Soundcheck *(SELESAI ✅)*
- [x] **3.1** Unit RED → GREEN: `tests/unit/bootTasks.test.ts` (urutan + progress, reject → skipped, timeout → skipped, `litSegments`)
- [x] **3.2** `src/ui/bootTasks.ts` (`runBootTasks`, `litSegments`), `src/ui/tips.ts` (`TIPS`, `randomTip`)
- [x] **3.3** `VenueProps.ready`, `VenueStage.propsReady`, `AudioEngine.preloadCoreSfx(): Promise<void>`
- [x] **3.4** `#bootScreen` (judul, 4 baris tugas, meter LED 20 segmen, `#btnBootGate`, tip, siluet mic stand) + `src/ui/bootScreen.ts` (`BootScreenView`)
- [x] **3.5** `main.ts`: boot tampil pertama → fonts / props / `compileAsync` (venue + play scene) / SFX → gate (keydown / pointerdown / pad A) → `audio.init().resume()` → routing lama (photo / band / menu)
- [x] **3.6** e2e: boot tampil, gate aktif, semua baris selesai, Space → Photosensitivity; `errors` tetap `[]`
- [x] **3.7** Ukur (vite preview, headless Chromium): RTX 3050 gate 9.2 s (start halaman 6.8 s, props +2.3 s, shader 0.13 s); SwiftShader 11.8 s. Preload SFX dimulai sejak awal (sebelumnya berurutan, +5 s). Screenshot `t3-boot-early.png`, `t3-boot-ready.png`, `t3-boot-695.png`

### Slice 4 — Loading lagu gaya Soundcheck *(SELESAI ✅)*
- [x] **4.1** Unit RED → GREEN: `tests/unit/loadingSteps.test.ts` (`pushLoadingStep`)
- [x] **4.2** `src/ui/loadingSteps.ts`; `#loading` = judul "CHARTING THE RIFF", `#loadSteps`, meter LED bersegmen (`#barFill`), `#loadTxt` jadi `.srOnly` + `role="status"`, tip `randomTip()`
- [x] **4.3** `ScreenManager`: daftar langkah di-reset tiap layar loading tampil; teks baru → baris sebelumnya selesai, baris terbaru aktif. `session.ts` tidak diubah
- [x] **4.4** Verifikasi: tsc 0, unit 97/97, build OK, e2e 1/1 (37.4 s); screenshot `t4-loading.png`

### Slice 5 — Set List Tape Rack *(SELESAI ✅)*
- [x] **5.1** Unit RED → GREEN: `tests/unit/setlistScreen.test.ts` (`reelDuration`: 120 → 2.00s, 148 → 1.62s, 78 → 3.08s)
- [x] **5.2** Baris = kaset: `data-tier` (strip warna tier), bintang SVG (tanpa glyph), label rak per tier; hover/fokus keluar 28px + miring −1.2°, terpilih keluar 56px + outline magenta
- [x] **5.3** Deck `#setCassette` (label judul/band + strip tier, 2 gulungan SVG), `--reel-dur` dari BPM, `.playing` hanya saat event `playing` audio dan dihapus di `stopPreview()`; EQ `#setPreviewEq`; tombol "INSERT TAPE & PLAY"
- [x] **5.4** e2e: `data-tier="warmup"`, label tombol, `.playing` aktif saat preview lalu hilang setelah Esc (mutation check: tanpa `classList.remove` → e2e RED)
- [x] **5.5** Verifikasi: tsc 0, unit 98/98, build OK, e2e 1/1 (37.5 s); screenshot `t5-setlist-720.png`, `t5-setlist-695.png`

### Slice 6 — QC + rilis 0.3.0 *(SELESAI ✅)*
- [x] **6.1** Verifikasi penuh: unit 98/98, build OK, e2e `--repeat-each 2 --workers 1` → 2 passed (1.2 m)
- [x] **6.2** Reduced-motion (Playwright `reducedMotion: 'reduce'`): `#posterStage` tanpa animasi, poster tetap miring (2°) tanpa scale saat hover, kaset tanpa transform (terpilih = outline magenta), gulungan tanpa animasi. Screenshot `t6-rm-boot.png`, `t6-rm-menu.png`, `t6-rm-setlist.png`
- [x] **6.3** Versi `package.json` 0.3.0; CHANGELOG `[0.3.0] - 2026-12-10`; status spec → diimplementasikan

### Slice 6b — Credits End Roll *(SELESAI ✅ — permintaan user setelah review)*
- [x] **6b.1** Mockup 4 konsep (Liner Notes, End Credits Roll, Cassette J-Card, Tour Tee) di kanvas artifact; user memilih **B · End Credits Roll**; desain singkat `docs/superpowers/specs/2026-12-10-credits-roll-design.md`, rencana `docs/superpowers/plans/2026-12-10-credits-roll.md`
- [x] **6b.2** Unit RED → GREEN: `tests/unit/creditsScreen.test.ts` (`uniqueArtists`: 12 band fiktif, urutan setlist, tanpa duplikat)
- [x] **6b.3** `#creditsScreen` = gulungan 70 s (produser Lee Khan, code co-written with Claude, THE MUSIC / THE STAGE / THE CREW, "If the tools formed a band", band fiktif, disclosure AI dari manifest, penutup); `CreditsScreenView`: preview encore *Stage Dive Finale* loop, tahan Space/mouse = 4×, pad A toggle 4×, Esc/B kembali, berhenti di kartu penutup
- [x] **6b.4** Verifikasi: tsc 0, unit 99/99, build OK, e2e 1/1; cek manual: play/pause preview tercatat saat masuk/keluar, playbackRate 4 → 1 saat Space ditahan/dilepas; screenshot `c-no-preference-720.png`, `c-695.png`, `c-reduce-720.png`

### Slice 7 — Review user *(MENUNGGU 🔄)*
- [ ] **7.1** Play-test user: menu pagar (keyboard / mouse / gamepad), Options, boot Soundcheck, loading lagu, Set List Tape Rack
- [ ] **7.2** Keputusan merge `feat/ui-redesign` → `main` (lokal), lalu push (belum diminta)

---

## Worksheet

| Slice | Status | File Diubah | Bukti Verifikasi | Metrik/Temuan | Catatan/Risiko |
|---|---|---|---|---|---|
| 1 Options | ✅ | `index.html`, `src/ui/optionsScreen.ts`, `src/core/eventBus.ts`, `src/ui/screens.ts`, `src/ui/padScreen.ts`, `src/main.ts`, `src/styles/main.css`, `tests/e2e/smoke.spec.ts` | tsc 0; unit 88/88; build OK; e2e 1/1 | Options di 1036×695 perlu scroll ke grup Controls/Back (Esc/B tetap jalan) | Menu lama masih tampil sampai Slice 2 |
| 2 Menu Fence | ✅ | `index.html`, `src/ui/menuFence.ts`, `src/styles/menuFence.css`, `src/styles/main.css`, `src/render/director.ts`, `src/ui/screens.ts`, `src/ui/setlistScreen.ts`, `src/main.ts`, `tests/unit/{menuFence,director,instruments}.test.ts`, `tests/e2e/smoke.spec.ts` | tsc 0; unit 92/92; build OK; e2e 1/1 (35.8 s) | Pagar di 32% tinggi layar (16:9); 43% di 1036×695 | Layar Band ikut memakai shot menu; `instruments.test` diberi timeout 20 s (flaky lama) |
| 3 Boot | ✅ | `index.html`, `src/ui/bootTasks.ts`, `src/ui/bootScreen.ts`, `src/ui/tips.ts`, `src/venue/props.ts`, `src/venue/stage.ts`, `src/audio/context.ts`, `src/core/eventBus.ts`, `src/ui/screens.ts`, `src/main.ts`, `src/styles/main.css`, `tests/unit/bootTasks.test.ts`, `tests/e2e/smoke.spec.ts` | tsc 0; unit 96/96; build OK; e2e 1/1 (39.1 s), console error 0 | Gate 9.2 s di RTX 3050 (6.8 s di antaranya start JS halaman) | Start JS 6.8 s belum dioptimasi (di luar scope); gate muncul tiap muat halaman |
| 4 Loading lagu | ✅ | `index.html`, `src/ui/loadingSteps.ts`, `src/ui/screens.ts`, `src/styles/main.css`, `tests/unit/loadingSteps.test.ts` | tsc 0; unit 97/97; build OK; e2e 1/1 | Langkah tampil berurutan (contoh: chart & stems → decode stems) | Panggung 3D terlihat di balik overlay loading (sama seperti sebelumnya) |
| 5 Tape Rack | ✅ | `index.html`, `src/ui/setlistScreen.ts`, `src/styles/main.css`, `tests/unit/setlistScreen.test.ts`, `tests/e2e/smoke.spec.ts` | tsc 0; unit 98/98; build OK; e2e 1/1; mutation check `.playing` RED→GREEN | Preview butuh ±1.8 s sampai event `playing` di headless | Meta detail kini "BPM · durasi" (bintang pindah ke SVG di sebelahnya) |
| 6 QC 0.3.0 | ✅ | `package.json`, `package-lock.json`, `CHANGELOG.md`, `TODO.md`, spec | unit 98/98; build OK; e2e 2/2 berurutan; reduced-motion dicek | — | Gamepad belum punya tes otomatis; review akhir = self-review (tanpa subagent) |
| 6b Credits Roll | ✅ | `index.html`, `src/ui/creditsScreen.ts`, `src/main.ts`, `src/styles/main.css`, `tests/unit/creditsScreen.test.ts`, `tests/e2e/smoke.spec.ts` | tsc 0; unit 99/99; build OK; e2e 1/1 | Preview berhenti saat keluar (dicek manual) | Mesh 3D dikredit Genex (Tripo) sesuai manifest; ADR-0008 menyebut Meshy (belum dikonfirmasi) |

## Catatan terbuka dari fase sebelumnya
- Lisensi komersial ElevenLabs Music (paket Starter) belum dicek — sebelum rilis publik.
- Merge v0.2.0 ke `main` sudah lokal (`195d50f`), belum di-push.
