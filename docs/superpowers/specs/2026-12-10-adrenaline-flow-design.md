# Adrenaline Flow, Fondasi Scoring, dan Perbaikan Rig Band

- **Tanggal:** 2026-12-10
- **Status:** disetujui user 2026-12-11; diimplementasikan (v0.4.0, branch `feat/adrenaline-flow`), menunggu review user
- **Branch:** `feat/adrenaline-flow` (dari `main` @ `97d4499`, v0.3.0)
- **Target versi:** 0.4.0
- **Mockup:** kanvas "Rock & Goofy UI Redesign Concepts", bagian *Adrenaline Flow — Band Relay*: https://claude.ai/artifact/UfF5MiaoUCPeNWJkDsbqbi
  - artboard *Flow 1/4 · BLAZE*, *Flow 2/4 · QUAKE*, *Flow 3/4 · SIREN*, *Flow 4/4 · VOLT*, *Full Band Peak*, *Status Flow*

## 1. Intent

User merasa gameplay masih kaku: tidak ada efek atau animasi spesial saat bermain bagus. Referensinya genre rhythm game gitar: kalau AMP konsisten tinggi, pemain bisa memicu momen spesial; highway dan not berubah warna; karakter melakukan atraksi puncak ("flow adrenaline"). Kalau terlalu banyak salah (5–7 not), AMP kembali normal dan bonus dari momen spesial itu hangus. User minta tiap karakter punya elemen sendiri, dan memilih model **Band Relay** (opsi B).

User juga melihat animasi band belum benar: cara memegang gitar salah dan tidak menyesuaikan postur tubuh, drummer tidak punya stik, vokalis tidak berinteraksi dengan stand mic, dan aset mic terbalik serta belum rapi.

User ingin scoring jadi fondasi, karena update berikutnya mungkin membawa leaderboard online atau multiplayer.

Kondisi sekarang (dari kode):

- **AMP** (`src/gameplay/dial.ts`): skala 0–11, mulai 5.5. Overdrive otomatis di ≥10 (`OVERDRIVE_ENTER`), keluar di <9; multiplier ×2 (maksimal ×8). AMP 0 = gagal.
- **Saat Overdrive** band memutar aksi tetap ~2.4 s (`band.ts:100`, event `fx:pyro`). Highway dan not tidak berubah.
- **Skor** dihitung langsung di `session.ts`:
  - hit `pts × mult` (Perfect 100, Great 50, OK 25);
  - hold 5 poin × mult per 50 ms;
  - combo multiplier 1–4 di combo 10/20/30.
  - Tidak ada log run. High score disimpan di `profile.bests[fileName:diff]` (`profileStore.ts:362`): kuncinya nama file, jadi bukan identitas chart.
- **Lengan karakter** memakai FK: sudut bahu dan siku tetap, dikoreksi per body type lewat `ARM_POSE_OFFSET` (`animation.ts:11`) hasil grid search. Tangan tidak dikunci ke instrumen.
  - Panjang lengan seragam 0.42 + 0.42 (`bodyFrame.ts`).
  - Instrumen dipasang di `strap` pada torso, posisinya diskalakan lebar dan tinggi badan (`builder.ts:285`).
- **Drummer:** tidak ada mesh stik. Lengan diayun sudut tetap oleh `store.snare`, `store.kick`, dan sinus hi-hat (`animation.ts:328`).
- **Mic stand** (`micBuilder.ts`) dibuat dengan asumsi vokalis berada di **+Z** stand (komentar "Boom arm tilted forward toward vocalist (+Z)"). Di `band.ts:72` stand diletakkan di z −20.95, sedangkan vokalis di z −21.5 (**−Z** dari stand). Akibatnya boom dan kapsul mengarah menjauhi vokalis, ke penonton: inilah "terbalik".
  - Tinggi kapsul tetap 2.38, tidak mengikuti tinggi mulut tiap body type.
  - Mic menyatu dengan stand (satu merge), jadi tidak bisa dipegang.
- **Gem highway** punya 5 bentuk per lane (lingkaran, segitiga, kotak, berlian, bintang) demi pemain buta warna (`highway.ts:188`). Neck skin dari Gear Shop diterapkan lewat `applyNeckSkin`.
- **Input:**
  - keyboard: lane `ergo` D F J K L, `classic` A S D F Space; Escape pause, R restart;
  - gamepad: preset `frets` memakai tombol 0–4 (A B X Y LB), `bumpers` memakai 4 6 0 7 5.
  - Tombol Back/View (8) dan Enter tidak dipakai saat bermain.

## 2. Goals

1. **Perbaikan rig band (fondasi animasi):**
   - gitaris dan bassist memegang instrumen dengan benar di kelima body type;
   - drummer memegang stik yang memukul drum dan simbal;
   - vokalis memegang dan berinteraksi dengan mic;
   - stand mic menghadap vokalis dengan tinggi sesuai mulutnya.
2. **Fondasi scoring:**
   - skor dihitung oleh satu reducer murni yang dipakai saat main maupun saat replay;
   - setiap run punya log event dan identitas chart (`chartId` + `rulesetVersion`);
   - high score disimpan per identitas itu.
3. **Adrenaline Flow (Band Relay):**
   - gauge diisi dari permainan konsisten saat Overdrive;
   - pemain memicu SPECIAL; elemen member giliran mengubah highway dan not;
   - member itu melakukan atraksi puncak;
   - bonus Flow masuk bank yang dicairkan kalau selamat dan hangus kalau terlalu banyak salah;
   - relay berpindah member sampai Full Band Peak.

## 3. Non-goals

- Leaderboard online, backend, akun, atau multiplayer. Ini hanya fondasi.
- Mengubah window judgement, jumlah poin per grade, ambang combo, atau aturan Overdrive yang ada.
- Mengubah chart lagu atau auto-charter Open Mic.
- Aset 3D (GLB) atau file audio baru. Efek Flow dibuat procedural dari kode dan memakai SFX yang ada.
- Flow di mode Tutorial (v1).
- Menyimpan run log ke disk/localStorage.

## 4. Anti-goals (gagal walau "jalan")

- Efek Flow yang menutupi not atau membuat lane sulit dibaca.
- Kilatan di atas 3 per detik, atau mode Reduce Flashing yang tetap berkedip.
- IK yang merusak aksi yang sudah ada (windmill, kneelSolo, neckSwing, doubleCrash, rapidFill).
- Skor lama dan baru dibandingkan padahal aturannya berbeda. Setiap perubahan aturan wajib menaikkan `rulesetVersion`.
- Skor yang dihasilkan reducer berbeda dari perilaku sekarang untuk run tanpa Flow.
- Profil pemain hilang atau rusak saat migrasi.
- FPS turun di tier Low karena efek Flow.

## 5. Constraints

- Stack tetap: TypeScript, Vite, three r174, Vitest (node), Playwright. Tanpa dependency baru.
- `src/ui/*` tidak boleh mengimpor three (DESIGN.md). HUD Flow berupa DOM.
- Flash wajib lewat `FlashRateLimiter` (≤ 3/detik) dan menghormati `store.reduceFlashing`.
- Ikuti tier kualitas yang ada (Low–Ultra).
- Profil disimpan di localStorage `schemaVersion: 3`. Migrasi ke 4 wajib menjaga data lama.
- Lineup selalu 4 member: vokalis, gitaris, bassist, drummer.
- Tidak boleh ada nama band nyata di teks mana pun.
- `TODO.md` di-overwrite penuh per slice; `CHANGELOG.md` diperbarui per slice yang mengubah perilaku game.

## 6. Approaches yang dipertimbangkan

**Siapa pemilik elemen Flow**
| # | Pendekatan | Trade-off | Status |
|---|---|---|---|
| A | Lead dipilih sebelum lagu, satu elemen per lagu | Paling simpel; 3 elemen lain tidak terlihat di lagu itu | ditolak |
| B | **Band Relay:** tiap cash-out memindahkan Flow ke member berikutnya; setelah 4 cash-out beruntun datang Full Band Peak | Semua member dapat panggung; aturannya bertambah | **dipilih user** |
| C | Elemen ditentukan genre atau bagian lagu | Pemain tidak punya kendali | ditolak |

**Pegangan instrumen**
| # | Pendekatan | Trade-off | Status |
|---|---|---|---|
| 1 | Tetap FK dengan offset per body type, disetel ulang | Murah, tapi rapuh dan harus disetel ulang tiap ada aksi atau body baru | ditolak |
| 2 | **IK dua tulang ke socket di instrumen dan drum** | Pas otomatis di semua body; perlu solver dan socket | **dipilih** |

**Arsitektur skor**
| # | Pendekatan | Trade-off | Status |
|---|---|---|---|
| a | Tetap inline di `session.ts` | Tidak bisa diverifikasi ulang; Flow menambah cabang di banyak tempat | ditolak |
| b | **Reducer murni + run log + `chartId`** | Refactor `session.ts`; bisa di-replay server nanti | **dipilih** |
| c | Server-authoritative sekarang | Butuh backend yang belum ada | ditolak (non-goal) |

## 7. Desain

### 7.1 Bagian A: perbaikan rig band

**Solver IK** (`src/characters/ik.ts`, baru):
- Fungsi: `solveArmIK(arm: ArmJoint, target: THREE.Vector3, pole: THREE.Vector3, upperLen: number, handLen: number): void`.
- Analitik dua tulang:
  - siku dihitung dengan hukum kosinus;
  - bahu diorientasikan agar bidang lengan memuat target dan pole;
  - siku hanya menekuk di sumbu engselnya (x lokal `el`).
- Target di luar jangkauan: lengan lurus mengarah ke target.
- Target dan pole dalam koordinat dunia; solver mengonversinya sendiri ke ruang induk bahu.

**Gitar dan bass** (`guitarBuilder.ts`, `builder.ts`, `animation.ts`):
- Instrumen mendapat dua `Object3D` bernama:
  - `FretSocket`, yang bergerak sepanjang fretboard lewat parameter `fretPos` 0–1;
  - `StrumSocket`, di atas pickup.
- Posisi strap dihitung dari `BodyFrame`, yaitu kedalaman `chest` dan `belly`, supaya badan gitar menempel di depan dada atau perut dan tidak tenggelam (khusus `heavy`). Tingginya dari `torsoLen`.
- Tangan fret (`arms[0]`) di-IK ke `FretSocket`. Tangan strum (`arms[1]`) di-IK ke `StrumSocket` ditambah osilasi strum vertikal.
- `ARM_POSE_OFFSET` dihapus.
- **`fretPos` mengikuti gameplay:** setiap hit pemain menggeser target ke posisi lane itu (lane 0 → fret rendah, lane 4 → fret tinggi), dengan smoothing ~120 ms. Setiap hit juga memicu satu ayunan strum.
- **Aksi yang ada tetap jalan.** Tiap aksi menentukan lengan mana yang di-IK:
  - `windmill`: lengan strum FK (putaran penuh), lengan fret IK;
  - `kneelSolo`, `overdrive`, `neckSwing`, `lowGroove`: kedua lengan IK; socket ikut berputar bersama instrumen;
  - `flinch`: FK sesaat, lalu kembali ke IK.

**Drummer** (`drumKitBuilder.ts`, `builder.ts`, `animation.ts`):
- Mesh stik baru (procedural, kayu plus ujung), di-parent ke marker `Hand` tiap lengan.
- `DrumKitResult` mendapat `targets: Record<DrumTarget, THREE.Object3D>` dengan `DrumTarget = 'hihat' | 'snare' | 'tom1' | 'tom2' | 'floorTom' | 'crashL' | 'crashR' | 'ride'`, ditempatkan di permukaan masing-masing drum dan simbal.
- Pukulan memakai IK ke target:
  - tangan kanan ke hi-hat mengikuti pulsa hat;
  - tangan kiri ke snare saat `store.snare` melonjak;
  - `doubleCrash` ke `crashL` dan `crashR`;
  - `rapidFill` berurutan ke tom1, tom2, dan floorTom.
- Tangan bergerak dari titik siap (±0.25 di atas target) ke target mengikuti envelope pukulan. Kaki tetap seperti sekarang.

**Vokalis dan mic** (`micBuilder.ts`, `band.ts`, `animation.ts`):
- Signature baru: `buildMicStandMesh(opts: { capsuleY: number }): { stand: THREE.Group; mic: THREE.Group }`.
  - Mic (badan, grille, ring) menjadi grup terpisah dari stand supaya bisa dipegang.
  - Geometri diperbaiki: boom, klip, dan kapsul rapi menghadap +Z lokal.
- `band.ts` menempatkan stand ~0.45 di depan vokalis dan memutarnya **menghadap vokalis**. `capsuleY` dihitung dari tinggi mulut vokalis (`BodyFrame`: `hipY + torsoLen + bagian kepala`).
- **Saat `sing`:** satu tangan di-IK ke badan mic di stand (bergantian dengan gestur bebas, sesuai frasa).
- **Aksi baru `micGrab`:**
  1. mic dilepas dari klip dan di-parent ke tangan;
  2. dibawa ke depan mulut atau diarahkan ke penonton;
  3. dikembalikan ke klip saat aksi selesai.

### 7.2 Bagian B: fondasi scoring

**Reducer** (`src/gameplay/scoring.ts`, baru): satu-satunya tempat angka skor, combo, AMP, dan Flow dihitung.

```ts
type ScoreEvent =
  | { k: 'hit'; t: number; note: number; lane: number; offsetMs: number; grade: 'perfect' | 'great' | 'ok' }
  | { k: 'miss'; t: number; note: number }
  | { k: 'holdTicks'; t: number; note: number; ticks: number } // kumulatif untuk not itu
  | { k: 'holdBreak'; t: number; note: number }
  | { k: 'special'; t: number }
  | { k: 'end'; t: number };

interface ScoreContext { diff: DifficultyName; bpm: number | null; flowEnabled: boolean }
function initScoreState(ctx: ScoreContext): ScoreState;
function advance(s: ScoreState, t: number, ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] };
function applyScoreEvent(s: ScoreState, e: ScoreEvent, ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] };
```

- `ScoreState` memuat:
  - score, combo, maxCombo, counts, judged;
  - `dial`, `overdrive`;
  - `flow` (lihat 7.3);
  - `breakdown`: notes, holds, flowCashed, flowLost, peaks.
- `advance` menyelesaikan kejadian yang ditentukan waktu, yaitu Flow habis (cash-out). Fungsi ini dipanggil session setiap frame dan juga di awal `applyScoreEvent`, jadi replay menghasilkan angka yang sama tanpa event tick.
- `ScoreSignal` memberi tahu session apa yang harus ditampilkan: `overdriveOn`, `overdriveOff`, `flowReady`, `flowStart{step}`, `flowCash{amount,next}`, `flowBreak{lost}`, `blown`.
- `session.ts` tidak lagi menghitung angka. Session membuat event, memanggil reducer, menyalin hasil ke `store`, lalu menerjemahkan signal menjadi efek bus, audio, dan HUD.
- **Aturan lama dipertahankan persis:**
  - poin per grade 100/50/25;
  - `multiplierForCombo`;
  - Overdrive ×2 lewat `stepDial`;
  - hold 5 poin × mult per tick 50 ms;
  - delta AMP: hit `+meter`, miss `−6 × drain`, hold putus `−1 × drain`;
  - AMP 0 = gagal.

**Run log** (`src/gameplay/runLog.ts`, baru):
- Bentuk: `{ schema: 1, rulesetVersion: 'rg-score-2', chartId, songId, diff, rankable, events: ScoreEvent[], final: ScoreBreakdown }`.
- `replayRun(log): ScoreBreakdown` menjalankan ulang reducer. Hasilnya harus sama persis dengan `final`.
- Log hanya disimpan di memori (`store.lastRun`) untuk upload di masa depan.

**Identitas chart:**
- `chartId(songId, diff, chart)` = FNV-1a 64-bit (hex) atas `songId|diff|` diikuti tiap not `round(time·1000):lane:round(duration·1000)`.
- Deterministik di browser dan server. Ini identitas, bukan keamanan.
- `rulesetVersion = 'rg-score-2'`: aturan 0.3.0 dianggap `rg-score-1`, ditambah Flow.

**High score** (`profileStore.ts`, migrasi `schemaVersion` 3 → 4):
- `bests` dikunci `${chartId}@${rulesetVersion}`, berisi `{ score, grade, accuracy, maxCombo, fullCombo, flowCashed, rankable, at }`.
- `bests` lama dipindah utuh ke `legacyBests` dan tetap bisa dibaca. Helper `bestFor(chartId)` mencari kunci baru dulu, baru legacy.
- `rankable = false` untuk chart `auto-generated` (Open Mic) dan Tutorial. Skornya tetap tersimpan lokal.

**Layar hasil:** tambah rincian Notes, Holds, Flow Cashed, Flow Lost, Peaks, dan Max Combo di samping grade dan Picks yang sudah ada.

### 7.3 Bagian C: Adrenaline Flow (Band Relay)

**Konstanta** (`FLOW_RULES` di `scoring.ts`, satu tempat untuk tuning):

| Aturan | Nilai |
|---|---|
| Isi gauge | +1 sel per Perfect/Great **saat Overdrive**; 16 sel = READY |
| Gauge di luar Flow | tidak berkurang karena miss; direset hanya saat BREAK dan lagu baru |
| Gauge saat Flow aktif | tidak terisi |
| Aktivasi | event `special` saat READY dan phase `play`; tanpa efek kalau belum READY |
| Durasi | 32 ketukan (8 bar 4/4) dari BPM lagu; tanpa BPM (Open Mic) 16 s; diukur dalam waktu lagu, jadi pause ikut berhenti |
| Multiplier Flow | ×2 untuk relay 1–4; **Full Band Peak ×3** |
| Bonus | untuk setiap hit dan hold tick saat Flow, `p` = poin yang masuk score (sudah termasuk combo dan Overdrive); bank bertambah `p × (flowMult − 1)`. Skor dasar `p` tetap masuk score seperti biasa |
| Batas salah | miss + hold putus selama Flow: easy 7, medium 6, hard 5 |
| CASH-OUT | Flow habis tanpa melewati batas → bank masuk score, relay maju |
| BREAK | batas tercapai → bank hangus, AMP diset 5.5 (Overdrive mati), gauge 0, relay kembali ke drummer |
| Lagu selesai saat Flow aktif | otomatis cash-out |
| Gagal (AMP 0) saat Flow aktif | bank hangus |

**Urutan relay:** 1 BLAZE (drummer) → 2 QUAKE (bassist) → 3 SIREN (vokalis) → 4 VOLT (gitaris) → 5 FULL BAND PEAK (setelah 4 cash-out beruntun) → kembali ke 1.

**Input SPECIAL:**
- keyboard `Enter`, tetap (rebind ditunda; UI rebind sekarang hanya untuk lane);
- gamepad tombol 8 (Back/View), bebas di kedua preset;
- event bus baru `input:special`.

**HUD** (DOM, `src/ui/hud.ts` + CSS):
- **Gauge Flow:** 16 sel di dekat AMP. Saat READY berdenyut dan menampilkan prompt tombol.
- **Saat aktif:**
  - nama elemen besar di atas highway dengan sub "<ROLE> TAKES THE FLOW · RELAY n/4";
  - progres 8 bar;
  - **Flow Bank** yang bertambah;
  - pip sisa salah;
  - jalur relay 4 badge (DRUM, BASS, VOX, GTR) dengan ikon elemen.
- **Status CASH-OUT dan BREAK** tampil singkat (~1.2 s) di area judge, mengikuti mockup *Status Flow*.
- Mode Reduce Flashing: tanpa animasi denyut, hanya perubahan warna.

**Highway** (`src/gameplay/highway.ts` + `src/gameplay/flowFx.ts` baru, three di `playScene`):
- Skin elemen per step: warna deck, garis lane, glow target, dan tint gem.
- **Bentuk gem per lane tetap.** Ini sengaja berbeda dari mockup, yang memakai satu bentuk per elemen, demi pemain buta warna. Ring target tetap berwarna lane asli.
- Overlay per elemen:
  - **BLAZE:** api biru di kedua rel, bara naik.
  - **QUAKE:** retakan lava di deck berdenyut per ketukan, gelombang kejut di strike line.
  - **SIREN:** gelombang suara menyapu turun, bar equalizer di tepi rel.
  - **VOLT:** petir di pembatas lane, berkedip lambat (≤ 3/detik lewat `FlashRateLimiter`).
  - **PEAK:** api di rel kiri, petir di rel kanan, retakan lava, dan gelombang suara; tint gem berganti elemen per lane.
- Setelah Flow selesai, neck skin pemain dipulihkan lewat `applyNeckSkin`.
- **Anggaran performa:**
  - maksimal +4 draw call;
  - tanpa alokasi per frame (pool dibuat sekali);
  - tier Low: tint dan 1 overlay saja;
  - Reduce Flashing: petir dan denyut menjadi glow statis.

**Band dan kamera** (`band.ts`, `animation.ts`, `director.ts`):
- Saat aktivasi, Director spotlight ke member giliran ~3 s (pakai `setSpotlightListener` yang ada). Full Band Peak memakai shot lebar.
- Atraksi puncak, diulang tiap ~4 s selama Flow:
  - **drummer `stickTwirl`** (baru): putar stik, berdiri, pukul crash;
  - **bassist `groundStomp`** (baru): hentakan kaki dan ayunan neck;
  - **vokalis `micGrab`** (baru, 7.1): mic diangkat dari stand, diarahkan ke penonton;
  - **gitaris `kneelSolo`** (ada) ditambah petir dari headstock;
  - **Full Band Peak `bandLeap`** (baru, semua member): lompat bersama.
- CASH-OUT memakai `fx:pyro` yang sudah ada. BREAK memakai aksi `flinch` dan SFX `amp-blown`.

**Audio:** memakai SFX dan voice yang ada (`overdrive-lightning`, `pyro-blast`, `amp-blown`, voice overdrive). Tanpa file baru.

## 8. Testing

**Unit (Vitest, node):**
- `ik.test.ts`:
  - untuk target acak dalam jangkauan, posisi dunia marker `Hand` berjarak < 1 mm dari target;
  - target di luar jangkauan: lengan lurus mengarah ke target.
- `bandRig.test.ts`: untuk kelima body type, setelah satu update gitaris/bassist, `Hand` fret dan strum berjarak < 0.03 dari socket masing-masing. Juga drummer ke `snare`/`hihat` saat pukulan, dan vokalis ke mic saat `sing`.
- `micStand.test.ts`: kapsul menghadap vokalis (dot product arah boom ke vokalis > 0.9), dan `capsuleY` mengikuti body type.
- `scoring.test.ts`:
  - urutan event tanpa Flow menghasilkan skor, combo, dan AMP yang sama dengan aturan 0.3.0 (golden, dihitung manual);
  - Flow: isi gauge hanya saat Overdrive, aktivasi, bank, cash-out, break di batas tiap difficulty, relay 1→5→1, cash-out saat `end`, bank hangus saat AMP 0.
- `runLog.test.ts`: `replayRun(log)` sama dengan `final`; `chartId` stabil dan berubah kalau satu not digeser 1 ms.
- `profileMigration.test.ts`: profil v3 menjadi v4 tanpa kehilangan `bests` (pindah ke `legacyBests`), lalu `bestFor` membaca keduanya.

**E2E (Playwright, smoke):**
- main demo, tekan Enter tanpa gauge penuh, tidak ada error;
- HUD gauge Flow ada;
- layar hasil menampilkan rincian.

**Review visual (manual):** screenshot gitaris dan bassist di kelima body type, drummer, vokalis dengan mic, serta tiap elemen Flow di tier Low dan High, untuk direview user.

## 9. Urutan slice (usulan untuk rencana)

1. **A1:** solver IK, socket gitar/bass, strap per body, hapus `ARM_POSE_OFFSET`, `fretPos` dari lane.
2. **A2:** stik drummer, target kit, pukulan IK.
3. **A3:** mic stand baru (menghadap vokalis, tinggi per body, mic terpisah), IK tangan ke mic, aksi `micGrab`.
4. **B1:** reducer `scoring.ts` (refactor yang menjaga perilaku), `runLog.ts`, `chartId`.
5. **B2:** profil v4, `bestFor`, rincian di layar hasil.
6. **C1:** aturan Flow di reducer, input SPECIAL, HUD Flow.
7. **C2:** skin dan overlay highway per elemen, aturan kualitas dan aksesibilitas.
8. **C3:** atraksi member, kamera, audio, Full Band Peak.
9. **Rilis 0.4.0:** CHANGELOG, versi, TODO, review user.

## 10. Keputusan saya (mohon dicek)

- BLAZE memakai **api biru** agar tidak bentrok dengan lava QUAKE.
- **Hanya bonus Flow yang dipertaruhkan.** Skor dasar dari not selama Flow tidak pernah hilang.
- Tombol SPECIAL: **Enter** (keyboard, belum bisa di-rebind) dan **Back/View** (gamepad).
- Durasi Flow 32 ketukan (8 bar); 16 s kalau BPM tidak diketahui.
- Gauge tidak terisi saat Flow aktif, dan tidak berkurang karena miss di luar Flow.
- Lagu habis saat Flow aktif = cash-out otomatis.
- Bentuk gem per lane tetap selama Flow (berbeda dari mockup).
- Tangan fret gitaris mengikuti lane yang terakhir dipukul pemain.
- Flow dimatikan di Tutorial (v1).
- Skor Open Mic tidak rankable (lokal saja).
- Run log tidak disimpan ke localStorage.
- Tanpa file audio atau model 3D baru.

## 11. Diserahkan ke builder

- Bentuk dan shader overlay per elemen, selama memenuhi anggaran performa dan aksesibilitas.
- Kurva envelope pukulan drummer dan ayunan strum.
- Posisi pasti socket di gitar dan bass, titik pole siku.
- Pilihan SFX yang ada untuk tiap elemen.
- Tata letak HUD detail, mengikuti mockup dan token DESIGN.md (`--ink`, `--volt`, `--magenta`, `--cyan`, Anton/Barlow, border 3px hitam, hard shadow).

## 12. Risiko

- **IK dan garment:** lengan baju mengikuti pivot, tapi pose ekstrem bisa memperlihatkan sambungan. Mitigasi: batasi sudut siku, review visual per body.
- **Twist bahu** pada solver analitik bisa terlihat aneh di aksi besar. Mitigasi: pole per aksi, FK untuk windmill.
- **Refactor skor** menyentuh jalur inti permainan. Mitigasi: tes golden ditulis sebelum refactor.
- **Migrasi profil:** data lama hilang kalau salah. Mitigasi: salinan v3 utuh di `legacyBests`, tes migrasi.
- **Keseimbangan angka** (16 sel, ×2/×3, batas salah) belum diuji main. Semuanya berada di `FLOW_RULES` untuk tuning.
- **Performa** efek overlay di GPU lemah. Mitigasi: anggaran draw call dan pengaturan tier Low.
