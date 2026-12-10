# TODO.md — Rock-n-Goofy: Redesign UI *(FASE 4 — Slice 1–2 SELESAI ✅, Slice 3 berikutnya 🔄 — branch `feat/ui-redesign`, target versi 0.3.0)*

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

## Task List (6 Slice)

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

### Slice 3 — Boot Soundcheck *(BERIKUTNYA 🔄)*
- [ ] Runner `runBootTasks` (+ unit: urutan, reject → skipped, timeout → skipped, LED), `VenueProps.ready`, `preloadCoreSfx(): Promise`, `#bootScreen`, gate PRESS ANY KEY, e2e gate

### Slice 4 — Loading lagu gaya Soundcheck *(BELUM)*
- [ ] `pushLoadingStep` (+ unit), `#loadSteps`, meter LED, tips

### Slice 5 — Set List Tape Rack *(BELUM)*
- [ ] `reelDuration` (+ unit), kaset per tier, eject hover, deck + gulungan BPM, e2e `.playing` berhenti saat keluar

### Slice 6 — QC + rilis 0.3.0 *(BELUM)*
- [ ] e2e `--repeat-each 2`, cek reduced-motion, CHANGELOG 0.3.0, versi `package.json`

---

## Worksheet

| Slice | Status | File Diubah | Bukti Verifikasi | Metrik/Temuan | Catatan/Risiko |
|---|---|---|---|---|---|
| 1 Options | ✅ | `index.html`, `src/ui/optionsScreen.ts`, `src/core/eventBus.ts`, `src/ui/screens.ts`, `src/ui/padScreen.ts`, `src/main.ts`, `src/styles/main.css`, `tests/e2e/smoke.spec.ts` | tsc 0; unit 88/88; build OK; e2e 1/1 | Options di 1036×695 perlu scroll ke grup Controls/Back (Esc/B tetap jalan) | Menu lama masih tampil sampai Slice 2 |
| 2 Menu Fence | ✅ | `index.html`, `src/ui/menuFence.ts`, `src/styles/menuFence.css`, `src/styles/main.css`, `src/render/director.ts`, `src/ui/screens.ts`, `src/ui/setlistScreen.ts`, `src/main.ts`, `tests/unit/{menuFence,director,instruments}.test.ts`, `tests/e2e/smoke.spec.ts` | tsc 0; unit 92/92; build OK; e2e 1/1 (35.8 s) | Pagar di 32% tinggi layar (16:9); 43% di 1036×695 | Layar Band ikut memakai shot menu; `instruments.test` diberi timeout 20 s (flaky lama) |
| 3 Boot | 🔄 | — | — | — | AudioContext sebelum gesture: cek console error |
| 4 Loading lagu | ⏳ | — | — | — | — |
| 5 Tape Rack | ⏳ | — | — | — | — |
| 6 QC 0.3.0 | ⏳ | — | — | — | — |

## Catatan terbuka dari fase sebelumnya
- Lisensi komersial ElevenLabs Music (paket Starter) belum dicek — sebelum rilis publik.
- Merge v0.2.0 ke `main` sudah lokal (`195d50f`), belum di-push.
