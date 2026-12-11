# TODO.md — Rock-n-Goofy: Adrenaline Flow, Fondasi Scoring, Perbaikan Rig Band *(FASE 5 — SELESAI ✅, v0.4.0 di-merge ke `main` (`a351247`), push belum)*

> **ATURAN WAJIB OVERWRITE (EXPLICIT AGENT INSTRUCTION):**
> 1. **JANGAN** hanya menempelkan catatan tambahan atau membiarkan dokumen ini basi.
> 2. **SETIAP KALI satu Slice/Fase tugas selesai**, agent **WAJIB meng-OVERWRITE penuh file `TODO.md` ini** dengan status terbaru:
>    - Centang (`[x]`) seluruh item yang sudah selesai, beserta bukti verifikasi nyata: build, test, path screenshot, path file, angka metrik.
>    - Perbarui tabel **Worksheet** (Status, File Diubah, Bukti Verifikasi, Metrik/Temuan, Catatan/Risiko), lalu pindahkan fokus ke Slice berikutnya.
> 3. **DILARANG** melanjutkan ke Slice berikutnya sebelum seluruh gate verifikasi di Slice aktif terpenuhi: build, unit test, e2e/visual screenshot, dan overwrite `TODO.md`.
> 4. **CHANGELOG.md** diperbarui di setiap slice yang mengubah perilaku game.

**Dokumen acuan:**
- Design (disetujui user 2026-12-10): [docs/superpowers/specs/2026-12-10-adrenaline-flow-design.md](docs/superpowers/specs/2026-12-10-adrenaline-flow-design.md)
- Rencana implementasi (9 task): [docs/superpowers/plans/2026-12-11-adrenaline-flow.md](docs/superpowers/plans/2026-12-11-adrenaline-flow.md)
- Mockup: kanvas artifact "Rock & Goofy UI Redesign Concepts", bagian *Adrenaline Flow — Band Relay* (BLAZE, QUAKE, SIREN, VOLT, Full Band Peak, Status Flow)
- Eksekusi: native/inline (tanpa subagent), ledger `.superpowers/sdd/2026-12-11-adrenaline-flow/progress.md`

---

## Arah Terkunci — Fase 5

- **Rig band:** tangan dikunci IK ke socket instrumen (5 body type), stik drummer (open-handed, IK ke ujung stik), mic stand menghadap vokalis setinggi mulut, mic bisa dipegang (`micGrab`).
- **Scoring:** reducer murni `scoring.ts` (aturan 0.3.0 dipertahankan persis), run log yang bisa di-replay, `chartId` + `rulesetVersion 'rg-score-2'`, profil v4 (bests per chart, `legacyBests`).
- **Adrenaline Flow (Band Relay):** gauge 16 sel saat Overdrive → SPECIAL (Enter / pad Back) → BLAZE → QUAKE → SIREN → VOLT → FULL BAND PEAK ×3; bonus di Flow Bank, cash-out / break (easy 7, medium 6, hard 5 salah).
- Tanpa dependency, GLB, atau file audio baru. Flash ≤ 3/detik. Flow mati di Tutorial.

---

## Task List (9 Slice)

### Slice 1 — Solver IK, socket gitar/bass, strap per body *(SELESAI ✅)*
- [x] **1.1** Unit RED → GREEN: `tests/unit/ik.test.ts` (3), `tests/unit/bandRig.test.ts` (13: grip 5 body × gitar/bass, windmill, geser fret per lane, strap heavy). RED: 13 gagal (`createGripState` / `strapOffset` belum ada)
- [x] **1.2** `src/characters/ik.ts`: `solveArmIK` analitik, `reachFor` (bahu maju ≤ 0.18 kalau target > 95% jangkauan), `restShoulder`
- [x] **1.3** `src/instruments/gripSockets.ts`: `FretSocket` / `StrumSocket` + `setFretPos` (gitar & bass)
- [x] **1.4** `strapOffset(frame)` (z = dada + perut + 0.06) menggantikan `STRAP_FORWARD`
- [x] **1.5** IK di `updateGuitaristOrBassist` (windmill: lengan strum FK; flinch: FK), `ARM_POSE_OFFSET` dihapus, `GripState` dari hit pemain (`fx:burst`), tilt instrumen 0.95 / 1.0 rad
- [x] **1.6** Verifikasi: tsc 0, unit 115/115 (23 file); screenshot `t1-grip-gtr-front.png`, `t1-grip-gtr-34.png`, `t1-close.png`, `t1-grip-bass-front.png`, `t1-grip-windmill.png` (scratchpad sesi)

### Slice 2 — Stik drummer dan pukulan IK *(SELESAI ✅)*
- [x] **2.1** Unit RED → GREEN (`tests/unit/bandRig.test.ts` "drummer sticks", 3 tes; RED: 0 `StickTip`): target kit `DrumTarget_*` (8 titik), `buildDrumStickMesh` + `StickTip`, stik di tangan drummer hero
- [x] **2.2** Pukulan IK ke ujung stik: kanan = ride (pulsa ketukan), kiri = snare (`store.snare`), `doubleCrash` = crashL/R, `rapidFill` = tom1/tom2/floorTom. Pergelangan mengarahkan stik ke titik pukul
- [x] **2.3** Verifikasi: tsc 0, unit 118/118; screenshot `t2-drum-snare.png`, `t2-drum-ride.png`, `t2-drum-side.png` (scratchpad sesi)

### Slice 3 — Mic stand + `micGrab` *(SELESAI ✅)*
- [x] **3.1** Unit RED → GREEN (`tests/unit/bandRig.test.ts` "vocal mic", 3 tes; RED: `MicCapsule` tidak ada, `band.perform` bukan fungsi). `buildMicStandMesh({ capsuleY })` → `{ stand, mic, reach }`: boom ke +Z (vokalis), badan mic melebar ke grille, mic grup terpisah (`MicGrip`, `MicCapsule`), `MicClip` di ujung boom
- [x] **3.2** Stand dibangun ulang per vokalis di depan mulut (`mouthPoint`), menghadap vokalis. IK tangan ke mic (frasa ganjil), aksi `micGrab` (ambil → mulut → penonton → kembali), `BandRig.perform(role, action, sec)`. Tes instrumen dan skrip ekspor GLB disesuaikan dengan signature baru
- [x] **3.3** Verifikasi: tsc 0, unit 121/121; screenshot `t3-mic-sing.png`, `t3-mic-side.png`, `t3-micgrab-mouth.png`, `t3-micgrab-crowd.png`, `t3-mic-tall.png`, `t3-mic-short.png` (scratchpad sesi)

### Slice 4 — Reducer skor, run log, `chartId` *(SELESAI ✅)*
- [x] **4.1** Unit RED → GREEN: `tests/unit/scoring.test.ts` (7 golden 0.3.0: 11 Perfect = 1300 + Overdrive, ke-12 = 1700, miss, hold tick, hold putus, great/ok, AMP habis), `tests/unit/runLog.test.ts` (replay = live, `chartId` 16 hex stabil dan sensitif 1 ms). RED: modul belum ada. Helper bersama `tests/unit/helpers/score.ts`
- [x] **4.2** `src/gameplay/scoring.ts` (reducer murni, `RULESET_VERSION 'rg-score-2'`), `src/gameplay/runLog.ts` (FNV-1a 64, `replayRun`), `GRADE_SCORE` dipakai bersama `judgeOffset`. `session.ts`: `apply` → `syncStore` → `present`, `addDial`/`setMult` dihapus, `advance` tiap frame, `store.songId` / `bpm` / `lastRun` / `scoreBreakdown`
- [x] **4.3** Verifikasi: tsc 0, unit 130/130 (25 file), build OK, e2e 1/1 (35.4 s)

### Slice 5 — Profil v4 + rincian hasil *(SELESAI ✅)*
- [x] **5.1** Unit RED → GREEN (`tests/unit/profile.test.ts` +2: v3 → `legacyBests`, best tertinggi per kunci + entri v4 rusak dibuang; 2 tes lama disesuaikan ke v4). Profil v4: `bests` per `chartId@ruleset`, `legacyBests`, `bestKey`, `recordRunResult` (menggantikan `recordSongResult`, Picks tetap ditambah), `bestFor`
- [x] **5.2** `src/ui/resultRows.ts` + `tests/unit/resultRows.test.ts`; 5 baris baru di `#result` (`rNotesPts`, `rHoldPts`, `rFlowCash`, `rFlowLost`, `rPeaks`); `song:ended` membawa `chartId`, `rulesetVersion`, `breakdown`, `rankable`; tanggal lokal `YYYY-MM-DD`
- [x] **5.3** Verifikasi: tsc 0, unit 133/133 (26 file), build OK, e2e 1/1 (36.0 s; import/export profil tetap hijau)

### Slice 6 — Aturan Flow, SPECIAL, HUD *(SELESAI ✅)*
- [x] **6.1** Unit RED → GREEN: `tests/unit/flow.test.ts` (15: isi gauge hanya saat Overdrive, SPECIAL diabaikan sebelum READY / saat aktif, 32 ketukan @100 BPM = 19.2 s, tanpa BPM 16 s, bank + cash-out tepat di akhir window, hold tick setelah window, break di 7/6/5, relay 1→5→1 + Peak ×3, cash-out saat lagu selesai, bank hangus saat AMP habis, Tutorial mati, SPECIAL tidak bentrok dengan lane), `tests/unit/flowHud.test.ts` (3). `FLOW_RULES`, `FlowState`, signal Flow, `flowSnapshot` di `scoring.ts`; `src/core/flowElements.ts`
- [x] **6.2** SPECIAL: Enter (`keyboard.ts`), pad tombol 8 (`gamepad.ts`), event `input:special`; session memancarkan `flow:state` / `flow:start` / `flow:cash` / `flow:break` + callout; HUD: gauge 16 sel di panel AMP + prompt READY, banner elemen, Flow Bank, pip salah, relay (`src/ui/flowHud.ts`, `src/styles/flowHud.css`)
- [x] **6.3** e2e: Enter sebelum READY = no-op, `#flowPanel` tersembunyi dan gauge kosong setelah ganti lagu. Verifikasi: tsc 0, unit 150/150 (28 file), build OK, e2e 2/2 berturut (`--repeat-each 2`); screenshot layout `t6-hud-ready.png`, `t6-hud-blaze.png`, `t6-hud-peak.png` (scratchpad sesi)

### Slice 7 — Skin & overlay highway *(SELESAI ✅)*
- [x] **7.1** Unit RED → GREEN: `tests/unit/flowFx.test.ts` (5: Peak ≤ 4 draw call, semua hilang saat Flow selesai, tier low = 1 overlay, Reduce Flashing membekukan opasitas, tanpa alokasi geometri saat update). `src/gameplay/flowFx.ts`: api (InstancedMesh), retakan lava (ribbon), cincin suara (InstancedMesh), petir (ribbon, jitter ≤ 3×/detik ke buffer yang sama)
- [x] **7.2** `HighwayView.applyFlowSkin(step | null)`: deck / garis / gem / tail ikut elemen (Peak: per lane), ring target tetap warna lane, `null` memulihkan neck skin terakhir; subscribe `flow:start` / `flow:cash` / `flow:break` / `flow:state`; `draw()` mengirim tier, Reduce Flashing, dan fase ketukan
- [x] **7.3** Verifikasi: tsc 0, unit 155/155 (29 file), build OK, e2e 1/1 (24.2 s); screenshot `t7-hw-base.png`, `t7-hw-blaze.png`, `t7-hw-quake.png`, `t7-hw-siren.png`, `t7-hw-volt.png`, `t7-hw-peak.png`, `t7-hw-peak-low.png` (scratchpad sesi)

### Slice 8 — Atraksi member, kamera, audio *(SELESAI ✅)*
- [x] **8.1** Unit RED → GREEN (`tests/unit/bandRig.test.ts` "Flow attractions", 3 tes): `stickTwirl` (drummer berdiri, stik berputar, double crash), `groundStomp` (bassist), `bandLeap` (keempat member); atraksi diulang tiap 4 s selama Flow, choreo biasa dijeda
- [x] **8.2** Spotlight per elemen (Peak tanpa spotlight), SFX per elemen + voice saat mulai, pyro saat cash-out, `amp-blown` + flash terbatas saat break, gitaris `flinch` saat break
- [x] **8.3** Verifikasi: tsc 0, unit 158/158 (29 file), build OK, e2e 1/1 (23.8 s); screenshot `t8-blaze-drummer.png`, `t8-quake-bass.png`, `t8-peak-wide.png` (scratchpad sesi, belum direview)

### Slice 9 — Rilis 0.4.0 + review user *(SELESAI ✅)*
- [x] **9.1** Versi `package.json` / `package-lock.json` 0.4.0; CHANGELOG `[0.4.0] - 2026-12-11`; status spec → diimplementasikan
- [x] **9.2** Verifikasi penuh: tsc 0, unit 158/158 (29 file), build OK, e2e `--repeat-each 2 --workers 1` → 2/2 (44.7 s); screenshot atraksi `t8-*.png` sudah dicek (Peak: keempat member melompat; BLAZE: drummer berdiri, stik terangkat)
- [x] **9.3** Review akhir whole-branch (self-review, tanpa subagent): tidak ada temuan Critical/Important; 3 minor dicatat di bawah
- [x] **9.4** Play-test user 2026-12-11: OKE (Flow, grip gitar 5 body type, drummer, mic, layar hasil)
- [x] **9.5** Merge `feat/adrenaline-flow` → `main` lokal 2026-12-11 (`a351247`, --no-ff); unit 158/158 + build OK di hasil merge; branch dihapus. Push ke origin belum (menunggu user)

---

## Worksheet

| Slice | Status | File Diubah | Bukti Verifikasi | Metrik/Temuan | Catatan/Risiko |
|---|---|---|---|---|---|
| 1 IK grip | ✅ | `src/characters/{ik,animation,band,builder}.ts`, `src/instruments/{gripSockets,guitarBuilder,bassBuilder}.ts`, `tests/unit/{ik,bandRig}.test.ts`, `CHANGELOG.md` | tsc 0; unit 115/115; 5 screenshot | Sebelum: bahu → socket di heavy 0.94–1.03 m (jangkauan 0.84) → bahu boleh maju; neck lama hampir tegak → tangan fret di depan wajah → tilt dinaikkan | Tampilan semua pose gitar berubah (perlu review user); sambungan bahu bisa tampak bergeser di heavy |
| 2 Stik | ✅ | `src/instruments/drumKitBuilder.ts`, `src/characters/{animation,band,builder}.ts`, `tests/unit/bandRig.test.ts`, `CHANGELOG.md` | tsc 0; unit 118/118; 3 screenshot | Jarak bahu → target 1.0–1.5 m > lengan + stik 1.26 m → drummer digeser 0.45 m ke kit; pola ride/snare (tanpa lengan menyilang) | Target hi-hat belum dipakai; drummer tampak lebih rapat ke kit |
| 3 Mic | ✅ | `src/instruments/micBuilder.ts`, `src/characters/{animation,band,builder}.ts`, `tests/unit/{bandRig,instruments}.test.ts`, `scripts/glbExportClient.ts`, `CHANGELOG.md` | tsc 0; unit 121/121; 6 screenshot | Penyebab "terbalik": boom miring ke −Z (menjauhi vokalis) dan taper badan mic terbalik terhadap grille | Saat `micGrab`, tangan baru setinggi kepala (belum menjulur jauh ke penonton); perlu review user |
| 4 Reducer | ✅ | `src/gameplay/{scoring,runLog,judgement,session}.ts`, `src/core/store.ts`, `tests/unit/{scoring,runLog}.test.ts`, `tests/unit/helpers/score.ts` | tsc 0; unit 130/130; build OK; e2e 1/1 | Perilaku skor tidak berubah (golden). `hud:rage` kini hanya dipancarkan saat nilainya berubah | Reducer menyalin state tiap event (aman untuk replay; biaya kecil per hit) |
| 5 Profil v4 | ✅ | `src/profile/profileStore.ts`, `src/ui/{resultRows,screens}.ts`, `src/core/eventBus.ts`, `src/gameplay/session.ts`, `src/main.ts`, `index.html`, `tests/unit/{profile,resultRows}.test.ts`, `CHANGELOG.md` | tsc 0; unit 133/133; build OK; e2e 1/1 | Migrasi v3 → v4 lossless (tes); kunci lama `nama file:diff` tetap terbaca lewat `bestFor` | Rincian layar hasil belum dilihat langsung (e2e tidak sampai layar hasil) — dicek saat review |
| 6 Flow | ✅ | `src/gameplay/{scoring,session}.ts`, `src/core/{flowElements,config,eventBus}.ts`, `src/input/{keyboard,gamepad}.ts`, `src/ui/{flowHud,hud}.ts`, `src/styles/{flowHud,main}.css`, `index.html`, `tests/unit/{flow,flowHud}.test.ts`, `tests/e2e/smoke.spec.ts`, `CHANGELOG.md` | tsc 0; unit 150/150; build OK; e2e 2/2 | Satu run e2e sempat gagal (lagu kedua > 25 s saat CPU sibuk), lalu lulus 2/2 berurutan | Angka keseimbangan belum diuji main; callout Flow masih teks Inggris (belum i18n); screenshot HUD memakai emulasi DOM (logika diuji unit) |
| 7 Highway FX | ✅ | `src/gameplay/{flowFx,highway}.ts`, `tests/unit/flowFx.test.ts`, `CHANGELOG.md` | tsc 0; unit 155/155; build OK; e2e 1/1; 7 screenshot | Maks 4 draw call (Peak), 1 di tier low | Api berbentuk paku kristal (stilisasi), perlu review user; FPS di GPU lemah belum diukur |
| 8 Atraksi | ✅ | `src/characters/{animation,band}.ts`, `src/gameplay/session.ts`, `tests/unit/bandRig.test.ts`, `CHANGELOG.md` | tsc 0; unit 158/158; build OK; e2e 1/1 | Drummer naik 0.45 dari throne saat BLAZE; semua member melompat > 0.15 saat Peak | Screenshot atraksi belum dilihat; kaki drummer tetap ditekuk saat berdiri (hanya pelvis yang naik) |
| 9 Rilis | 🔄 | `package.json`, `package-lock.json`, `CHANGELOG.md`, spec, `TODO.md` | tsc 0; unit 158/158; build OK; e2e 2/2 berurutan | — | Menunggu review akhir dan play-test user |

## Minor ditunda (review akhir Fase 5)
- AMP habis di tengah Flow: callout "AMP SHORTED" menimpa "AMP BLOWN" dan SFX `amp-blown` terdengar dua kali.
- Callout Flow (FLOW READY, CASH-OUT, AMP SHORTED, nama elemen) masih teks Inggris, belum i18n.
- Lookup `getObjectByName` per frame (Hand, FretSocket, DrumStick) dan string kunci snapshot Flow per frame; bisa di-cache.
- Overlay api highway berbentuk paku kristal (stilisasi); kaki drummer tetap ditekuk saat berdiri.
- Satu run e2e sempat timeout (lagu kedua > 25 s saat CPU sibuk); ulangan 2/2 lulus.

## Catatan terbuka dari fase sebelumnya
- Lisensi komersial ElevenLabs Music (paket Starter) belum dicek — sebelum rilis publik.
- Sumber mesh 3D: manifest menyebut Genex (Tripo), ADR-0008 menyebut Meshy — belum dikonfirmasi user.
- v0.3.0 sudah di-push dan live di Vercel (`97d4499`).
