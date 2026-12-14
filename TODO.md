# TODO.md — Rock-n-Goofy: Audit Performa *(v0.6.1 SELESAI ✅ — branch `perf/single-pass-glow-and-glb-textures`, siap deploy)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Konteks:**
- Fase 6 Festival Grounds (v0.5.0) dan Fase 6b Cinematic Shots (v0.6.0) selesai dan sudah di-merge ke `feat/festival-grounds`. Rincian keduanya ada di `TODO.md` commit `cafc5ab`.
- Audit performa diminta user sebelum deploy. User memilih "perbaiki A + B, lalu deploy".
- Acuan checklist: skill performance-optimization dan gamedev-cheatsheet.com (frame budget 16,67 ms, p95, CPU vs GPU, draw call, overdraw, pooling/GC).

---

## Worksheet

| Slice | Status | File Diubah | Bukti Verifikasi | Metrik/Temuan | Catatan/Risiko |
|---|---|---|---|---|---|
| Audit | ✅ | — | Build produksi + `vite preview`, Playwright 1280×720, RTX 3050 Laptop, lagu `voltage-overload` 30 detik per tier, CDP Performance + HeapProfiler | Tabel di bawah | Waktu GPU per frame tidak diukur (perlu hook timer query ke renderer) |
| A Glow single-pass | ✅ | `src/venue/{lights,sky}.ts`, `src/gameplay/flowFx.ts`, `src/render/ampHud3d.ts`, `tests/unit/singlePass.test.ts` | RED: 9 + 2 + 4 material dua-pass → GREEN 3/3 | High: alokasi 422,8 → 291,6 MB/10 detik; `getParameters` 74 MB → 9 KB; CPU 7,3 → 4,0 ms/frame (shot acak, indikatif) | Visual identik (semua blending additive); dicek lewat screenshot |
| B Tekstur GLB | ✅ | `public/assets/models/{amp-stack,speaker-tower,road-case,pyro-canister}.glb`, `public/assets/manifest.json`, `scripts/validate-manifest.mjs`, `tests/unit/venue.test.ts` | RED: `amp-stack 2951292 > 750000` → GREEN; validator exit 1 pada manifest lama → exit 0 | Unduhan boot 12.745 → 2.645 KB; GLB 11.177 → 1.078 KB; 0 error console | Normal map kini JPEG q92; prop sedikit kurang tajam dari jarak sangat dekat |
| Rilis 0.6.1 | ✅ | `package.json`, `package-lock.json`, `CHANGELOG.md`, `TODO.md` | tsc 0; unit 240/240 (37 file); build + manifest OK (92 aset); e2e 1/1 (26 s) | — | Deploy = merge ke `main` + push → Vercel auto-deploy |

---

## Audit — hasil ukur (sebelum perbaikan)

| Tier | FPS median / min | p95 median / maks | CPU (script) per frame | Heap JS | Draw call / tri maks |
|---|---|---|---|---|---|
| Low | 144 / 121 | 7,1 / 13,9 ms | 3,0 (2,7) ms | 171–185 MB | 508 / 220k |
| Medium | 144 / 120 | 7,1 / 13,9 ms | 3,9 (3,5) ms | 228–237 MB | 1.025 / 558k |
| High | 139 / 81 | 7,3 / 27,8 ms | 7,3 (6,8) ms | 303–327 MB | 1.358 / 886k |
| Ultra | 130 / 37 | 13,9 / 41,9 ms | 8,2 (7,7) ms | 446–451 MB | 1.789 / 1,12M |

- [x] **Frame budget:** semua tier jauh di atas 60 fps. Tidak ada frame > 33 ms setelah lagu mulai (diukur per frame lewat rAF, Ultra: frame terburuk 28 ms).
- [x] **Koreksi catatan Fase 6:** "FPS turun di 3 detik pertama lagu" adalah artefak HUD. HUD merata-ratakan 240 frame terakhir, termasuk frame selama loading lagu. Start lagu pertama dan kedua sama (68–77 fps di Ultra pada shot berat), jadi tidak ada hitch kompilasi shader.
- [x] **Alokasi:** 42 MB/detik di High. Sumbernya upload uniform matriks per draw call (bawaan three.js, sebanding jumlah draw call) dan penyusunan ulang program shader untuk material transparan dua sisi (diperbaiki di A).
- [x] **Unduhan boot:** 12,5 MB, 11,2 MB di antaranya dari 4 GLB prop panggung lama (tekstur PNG lossless 1024–2048 px). Diperbaiki di B.

## Ditunda (temuan audit, tidak diperbaiki)

- Heap JS 446 MB di Ultra dan 171 MB di Low. Kemungkinan salinan CPU dari buffer geometri yang sudah di-upload. Perlu heap snapshot sebelum diputuskan.
- Sisa alokasi ~29 MB/detik dari upload uniform per draw call. Hanya bisa turun dengan mengurangi draw call (lebih banyak instancing/batching).
- Waktu GPU per frame belum diukur.
- HUD `?debug=perf` masih menghitung frame loading dalam rata-rata FPS setelah pindah fase.
