# TODO.md — Rock-n-Goofy: Festival Grounds *(FASE 6 — Slice 1 SELESAI ✅, Slice 2 BERIKUTNYA — branch `feat/festival-grounds`, target versi 0.5.0)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Dokumen acuan:**
- Design (disetujui user 2026-12-14): [docs/superpowers/specs/2026-12-14-festival-grounds-design.md](docs/superpowers/specs/2026-12-14-festival-grounds-design.md)
- Rencana implementasi (10 task): [docs/superpowers/plans/2026-12-14-festival-grounds.md](docs/superpowers/plans/2026-12-14-festival-grounds.md)
- Eksekusi: native/inline (tanpa subagent), ledger `.superpowers/sdd/2026-12-14-festival-grounds/progress.md`

---

## Arah Terkunci — Fase 6

- Suasana festival gurun ala Coachella **tanpa** nama, logo, atau karya seni festival nyata.
- Malam dengan sisa senja magenta-jingga di horizon (art bible tetap).
- Cara bangun **hybrid**: layout, tanah, gunung, perimeter, crowd procedural di kode; 6 prop hero GLB dari skrip `bpy`.
- Crowd: siluet manusia dari `BODY_FRAMES`, 2 LOD, animasi GPU. Tier A tetap.
- Indoor (Garage/Bar/Club) = fase berikutnya.

---

## Worksheet

| Slice | Status | File Diubah | Bukti Verifikasi | Metrik/Temuan | Catatan/Risiko |
|---|---|---|---|---|---|
| 1 Kunci shot + baseline | ✅ | `src/render/director.ts`, `src/render/renderer.ts`, `tests/unit/director.test.ts` | `director.test.ts` 3/3; build OK; 24 screenshot baseline | Lihat tabel baseline di bawah | Budget tri scene sudah ketat: Ultra wide 916k dari 1.2M |
| 2 VenueSpec v2 + layout | ⏳ | | | | |
| 3 Tanah | ⏳ | | | | |
| 4 Gunung + langit | ⏳ | | | | |
| 5 Perimeter, palm, bianglala | ⏳ | | | | |
| 6 Prop zona procedural | ⏳ | | | | |
| 7 Geometri siluet crowd | ⏳ | | | | |
| 8 Sistem crowd siluet | ⏳ | | | | |
| 9 Prop hero GLB (Blender) | ⏳ | | | | |
| 10 Verifikasi + rilis 0.5.0 | ⏳ | | | | |

---

## Slice 1 — Kunci shot + baseline *(SELESAI ✅)*

- [x] **1.1** `Director.lock(name)` + export `SHOTS`/`ShotDef`; param URL `?shot=<nama>` di `renderer.ts`. Test `director.test.ts` RED (`director.lock is not a function`) → GREEN 3/3.
- [x] **1.2** Baseline perf (`npm run build`, `vite preview --port 5182`, Playwright 1280×720, fase menu dengan shot terkunci, `?debug=perf`):

| Tier | Shot | FPS | p95 | Draw calls | Tri |
|---|---|---|---|---|---|
| Low | wide | 144.0 | 7.1 ms | 493 | 168,323 |
| Low | crowd | 144.0 | 7.1 ms | 388 | 134,356 |
| Low | reverse | 144.0 | 7.1 ms | 119 | 56,100 |
| Medium | wide | 143.4 | 7.1 ms | 1,020 | 451,004 |
| Medium | crowd | 144.0 | 7.1 ms | 826 | 403,624 |
| Medium | reverse | 144.0 | 7.1 ms | 308 | 291,454 |
| High | wide | 142.2 | 7.1 ms | 1,339 | 719,364 |
| High | crowd | 144.0 | 7.1 ms | 1,095 | 655,704 |
| High | reverse | 144.0 | 7.1 ms | 386 | 513,616 |
| Ultra | wide | 123.9 | 13.9 ms | 1,770 | 916,380 |
| Ultra | crowd | 142.2 | 7.0 ms | 1,448 | 844,602 |
| Ultra | reverse | 144.0 | 7.1 ms | 419 | 666,949 |

- [x] **1.3** Waktu boot sampai "PRESS ANY KEY": navigasi pertama setelah build 3.3 s (High) / 1.9 s (Low); navigasi berikutnya (cache) 0.6–0.95 s.
- [x] **1.4** Screenshot baseline (24): `C:\Users\Lee\AppData\Local\Temp\claude\s\237545634311\scratchpad\fg-baseline\{high,low}-{wide,pit,crowd,gtr,bass,drums,singer,crane,back,reverse,skyline,menu}.png`. Temuan: lantai baja datar, crowd tabung hitam rata, bianglala dan palm siluet di horizon tanpa tanah di bawahnya.

## Slice 2 — VenueSpec v2 + helper layout *(BERIKUTNYA)*
- [ ] `layout.ts` + `FESTIVAL_VENUE_SPEC` v2; test `venueLayout.test.ts` (data, sightline 12 kamera, objek terang × 3 aspect, slot crowd/palm).

## Slice 3–10
- [ ] 3 Tanah (tekstur CC0 ≤ 3 MB, fallback warna)
- [ ] 4 Gunung + band senja
- [ ] 5 Pagar, palm, tiang, bianglala di tanah, glow jauh
- [ ] 6 Prop zona procedural + placeholder hero
- [ ] 7 Geometri siluet crowd
- [ ] 8 Sistem crowd siluet (GPU)
- [ ] 9 6 prop hero GLB (Blender `bpy`)
- [ ] 10 Verifikasi perf/screenshot + rilis 0.5.0
