# Adrenaline Flow, Fondasi Scoring, dan Perbaikan Rig Band — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Band memegang instrumen dengan benar lewat IK. Skor dihitung reducer murni yang bisa di-replay. Adrenaline Flow (Band Relay) menambah momen spesial dengan bonus yang dipertaruhkan.

**Architecture:**
- **Rig:** solver IK analitik dua tulang menempatkan tangan pada socket instrumen, ujung stik, dan mic.
- **Skor:** `scoring.ts` adalah satu-satunya tempat angka skor, AMP, dan Flow dihitung. `session.ts` hanya membuat event, memanggil reducer, menyalin state ke `store`, lalu menerjemahkan signal ke bus, audio, dan HUD.
- **Flow:** aturannya di reducer. Tampilan memakai HUD DOM (`src/ui`, tanpa three), overlay three di `playScene`, dan atraksi member di `BandRig`.

**Tech Stack:** TypeScript, Vite, three r174, Vitest (node), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-adrenaline-flow-design.md`

## Global Constraints

- Tanpa dependency baru. Tanpa file GLB atau audio baru.
- `src/ui/*` tidak boleh mengimpor three.
- Flash wajib lewat `FlashRateLimiter` (≤ 3/detik) dan menghormati `store.reduceFlashing`.
- Ikuti tier kualitas; tier `low` = tint + 1 overlay.
- Aturan 0.3.0 dipertahankan persis:
  - poin 100/50/25;
  - `multiplierForCombo` (combo 10/20/30);
  - Overdrive ×2 lewat `stepDial`;
  - hold 5 × mult per tick 50 ms;
  - AMP: hit `+meter`, miss `−6 × drain`, hold putus `−1 × drain`;
  - AMP 0 = gagal.
- `rulesetVersion = 'rg-score-2'`. Setiap perubahan aturan skor wajib menaikkan versi ini.
- Migrasi profil 3 → 4 tidak boleh menghilangkan data: `bests` v3 pindah utuh ke `legacyBests`.
- Lineup selalu 4 member. Tidak ada nama band nyata di teks mana pun.
- Flow mati di Tutorial.
- Skor chart `auto-generated` (Open Mic) dan Tutorial: `rankable = false`.
- `TODO.md` di-overwrite penuh tiap task selesai (status, bukti, metrik). `CHANGELOG.md` `[Unreleased]` diperbarui tiap task yang mengubah perilaku game. Versi akhir `0.4.0`.
- Pesan commit diakhiri `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Pause/resume saat Flow aktif:** Flow tidak boleh langsung cash-out atau break ketika game dilanjutkan. Waktu diukur dalam waktu lagu. → Task 6: tes `advance` tepat sebelum dan pada `endsAt`.
2. **Restart atau kembali ke menu di tengah Flow:** highway, HUD, dan atraksi harus kembali normal (tidak ada highway biru yang tertinggal). → Task 6: `session.play()` dan `toMenu()` memancarkan `flow:state` charging; e2e cek panel Flow tersembunyi setelah restart. Task 7: tes `FlowFx.setElement(null)`.
3. **Lagu tanpa BPM (Open Mic):** durasi Flow 16 s. → Task 6: tes `bpm: null`.
4. **Enter ditekan berulang** saat belum READY atau saat sudah aktif: tidak ada aktivasi ganda. → Task 6: tes SPECIAL diabaikan.
5. **Not hold yang melewati akhir Flow:** tick setelah `endsAt` tidak masuk bank. → Task 6: tes hold tick setelah window.

Catatan dari spec yang diputuskan di rencana ini (sudah dicatat sebagai ruling di Task 2 dan 8):
- **Drummer open-handed:** tangan kiri (`arms[1]`, sisi +X dunia) ke hi-hat dan crashL; tangan kanan (`arms[0]`) ke snare, tom, floor tom, ride, dan crashR. Spec menulis kanan ke hi-hat, tapi probe menunjukkan hi-hat ada di x +1.04, yaitu sisi kiri drummer. Lengan menyilang akan menembus badan.
- **IK drummer menargetkan ujung stik**, bukan telapak tangan. Probe: snare di y 0.52, tangan di y ~1.1; jangkauan lengan 0.84 saja tidak sampai.
- **Full Band Peak tidak memanggil spotlight.** Director tetap di shot lebar biasa, karena tidak ada API shot lebar.

---

### Task 1: Solver IK, socket gitar/bass, strap per body

**Files:**
- Create: `src/characters/ik.ts`, `tests/unit/ik.test.ts`, `tests/unit/bandRig.test.ts`
- Modify: `src/instruments/guitarBuilder.ts`, `src/instruments/bassBuilder.ts`, `src/characters/builder.ts` (strap ~line 285, `STRAP_FORWARD`), `src/characters/animation.ts` (hapus `ARM_POSE_OFFSET` line 11, `updateGuitaristOrBassist` line 113), `src/characters/band.ts`

**Interfaces:**
- Produces:
  - `solveArmIK(arm: ArmJoint, target: THREE.Vector3, pole: THREE.Vector3, upperLen: number, handLen: number): void`. Target dan pole dalam koordinat dunia. Menulis `arm.sh.quaternion` dan `arm.el.rotation` (hanya x).
  - Descendant instrumen bernama `FretSocket` dan `StrumSocket`.
  - `setFretPos(instrument: THREE.Object3D, u: number): void`: `u` 0 = dekat nut, 1 = sambungan neck–badan; berlaku untuk gitar dan bass lewat `FretSocket.userData.range: [yNut, yBody]`.
  - `strapOffset(frame: BodyFrame): THREE.Vector3` di `builder.ts`, dengan z = `frame.chest[1] + frame.belly + 0.06`.
  - `interface GripState { fretPos: number; fretTarget: number; strumKick: number }`, `createGripState(): GripState`, `onPlayerHit(grip: GripState, lane: number): void` (`fretTarget = 0.15 + lane * 0.15`, `strumKick = 1`).
  - `updateGuitaristOrBassist(rig, t, dt, store, anim?, bassAnim?, grip?: GripState)`.

- [ ] **Step 1: Tulis `tests/unit/ik.test.ts`**

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { solveArmIK } from '../../src/characters/ik';
import { createRng } from '../../src/core/rng';

function makeArm() {
  const torso = new THREE.Group();
  torso.position.set(0.3, 1.5, -0.2);
  torso.rotation.set(0.2, 0.4, -0.1);
  const sh = new THREE.Group(); sh.position.set(-0.3, 0.6, 0); torso.add(sh);
  const el = new THREE.Group(); el.position.set(0, -0.42, 0); sh.add(el);
  const hand = new THREE.Object3D(); hand.position.set(0, -0.42, 0); el.add(hand);
  torso.updateMatrixWorld(true);
  return { arm: { sh, el }, hand };
}
const wp = (o: THREE.Object3D) => { o.updateWorldMatrix(true, false); return o.getWorldPosition(new THREE.Vector3()); };

describe('solveArmIK', () => {
  it('puts the hand on any reachable target', () => {
    const rng = createRng(7);
    for (let i = 0; i < 50; i++) {
      const { arm, hand } = makeArm();
      const s = wp(arm.sh);
      const dir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
      const target = s.clone().addScaledVector(dir, 0.2 + rng() * 0.6);
      solveArmIK(arm, target, s.clone().add(new THREE.Vector3(0, -1, -1)), 0.42, 0.42);
      expect(wp(hand).distanceTo(target)).toBeLessThan(1e-3);
    }
  });
  it('points a straight arm at an unreachable target', () => {
    const { arm, hand } = makeArm();
    const s = wp(arm.sh);
    solveArmIK(arm, s.clone().add(new THREE.Vector3(2, 0, 0)), s.clone().add(new THREE.Vector3(0, -1, 0)), 0.42, 0.42);
    const h = wp(hand);
    expect(h.distanceTo(s)).toBeCloseTo(0.84, 3);
    expect(h.clone().sub(s).normalize().x).toBeGreaterThan(0.999);
  });
  it('bends the elbow toward the pole', () => {
    const { arm, hand } = makeArm();
    const s = wp(arm.sh);
    const target = s.clone().add(new THREE.Vector3(0.5, 0, 0));
    solveArmIK(arm, target, s.clone().add(new THREE.Vector3(0.25, 0, 1)), 0.42, 0.42);
    expect(wp(arm.el).z - s.z).toBeGreaterThan(0.1);
    expect(wp(hand).distanceTo(target)).toBeLessThan(1e-3);
  });
});
```

- [ ] **Step 2: Tulis `tests/unit/bandRig.test.ts` (bagian grip)**

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildCharacterRig, strapOffset, type CharacterRig } from '../../src/characters/builder';
import { BODY_TYPES, cloneCharacterSpec, DEFAULT_KIKI_SPEC, type BodyType } from '../../src/characters/characterSpec';
import { BODY_FRAMES } from '../../src/characters/body/bodyFrame';
import {
  createGripState, createGuitaristAnimState, createMemberActionState, onPlayerHit,
  triggerGuitaristAction, updateGuitaristOrBassist, type BassistAction, type GripState, type GuitaristAnimState,
} from '../../src/characters/animation';
import { createStore } from '../../src/core/store';
import { QUALITY_PROFILES } from '../../src/quality/qualityProfile';

const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
const store = () => { const s = createStore('high', QUALITY_PROFILES.high); s.phase = 'play'; return s; };

function grip(role: 'guitarist' | 'bassist', body: BodyType, prep?: (a: GuitaristAnimState | undefined, g: GripState) => void, frames = 1) {
  const rig: CharacterRig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), role, body }, { attachInstrument: true });
  const s = store();
  const anim = role === 'guitarist' ? createGuitaristAnimState(rig) : undefined;
  const bass = role === 'bassist' ? createMemberActionState<BassistAction>('groove') : undefined;
  const g = createGripState();
  prep?.(anim, g);
  for (let i = 0; i < frames; i++) updateGuitaristOrBassist(rig, 1 + i * 0.016, 0.016, s, anim, bass, g);
  rig.root.updateMatrixWorld(true);
  const hand = (i: 0 | 1) => rig.arms[i].el.getObjectByName('Hand')!;
  const fretSock = rig.instrument!.getObjectByName('FretSocket')!;
  return {
    fret: wp(hand(0)).distanceTo(wp(fretSock)),
    strum: wp(hand(1)).distanceTo(wp(rig.instrument!.getObjectByName('StrumSocket')!)),
    fretY: fretSock.position.y,
  };
}

describe('instrument grip (IK)', () => {
  for (const role of ['guitarist', 'bassist'] as const) {
    for (const body of BODY_TYPES) {
      it(`${role} ${body}: hands sit on the fret and strum sockets`, () => {
        const d = grip(role, body);
        expect(d.fret).toBeLessThan(0.03);
        expect(d.strum).toBeLessThan(0.08);
      });
    }
  }
  it('keeps the fret hand on the neck during a windmill', () => {
    expect(grip('guitarist', 'regular', (a) => triggerGuitaristAction(a!, 'windmill', 2)).fret).toBeLessThan(0.03);
  });
  it('slides the fret hand toward the body for higher lanes', () => {
    const low = grip('guitarist', 'regular', (_, g) => onPlayerHit(g, 0), 30).fretY;
    const high = grip('guitarist', 'regular', (_, g) => onPlayerHit(g, 4), 30).fretY;
    expect(low - high).toBeGreaterThan(0.2);
  });
  it('mounts the strap further forward on a heavy belly', () => {
    expect(strapOffset(BODY_FRAMES.heavy).z - strapOffset(BODY_FRAMES.regular).z).toBeGreaterThan(0.09);
  });
});
```

- [ ] **Step 3: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/ik.test.ts tests/unit/bandRig.test.ts`
Expected: FAIL. `Failed to resolve import "../../src/characters/ik"` dan `strapOffset`/`createGripState` tidak diekspor.

- [ ] **Step 4: Implementasi `solveArmIK` di `src/characters/ik.ts`**

Langkah algoritma:
1. Bawa target dan pole ke ruang induk `arm.sh` (`parent.worldToLocal`).
2. Hitung panjang `d = clamp(|target − shoulder|, 1e-4, upper + hand − 1e-6)`.
3. Sudut siku `π − acos((u² + h² − d²) / 2uh)` dipasang di `el.rotation.x` dengan tanda negatif, sesuai pose lama yang menekuk dengan x negatif.
4. Kuaternion bahu adalah rotasi yang memetakan basis rest (−Y = lengan, siku menekuk ke arah +Z lokal) ke basis target. Basis target: sumbu ke target, dan komponen pole yang tegak lurus sumbu itu. Tambahkan sudut bahu hukum kosinus di bidang tersebut.
5. Kalau pole hampir segaris dengan arah target, pakai fallback `(0, 0, 1)`.

- [ ] **Step 5: Socket dan `setFretPos`**

- `guitarBuilder.ts`: di `buildStandaloneGuitarMesh`, tambahkan `FretSocket` dan `StrumSocket` sebagai anak root.
  - `FretSocket`: range y `[neckEndY − 0.06, neckStartY + 0.10]`, z di belakang fretboard (sekitar telapak).
  - `StrumSocket`: di atas pickup tengah, z depan badan.
- `bassBuilder.ts`: sama, dengan `neckLen` 1.24 / `neckStartY` 0.24.
- Ekspor `setFretPos` dari `guitarBuilder.ts`.

- [ ] **Step 6: Strap per body**

Ganti `STRAP_FORWARD` dan perhitungan strap di `builder.ts:285` dengan `strapOffset(frame)`:
- x, y mengikuti mount lama (`instrument.position` × proporsi);
- z = `chest[1] + belly + 0.06`.

Ekspor `strapOffset`.

- [ ] **Step 7: IK di `updateGuitaristOrBassist`**

- Hapus `ARM_POSE_OFFSET`.
- `grip.fretPos` mendekati `fretTarget` dengan smoothing `1 − exp(−dt / 0.12)`, lalu `setFretPos(rig.instrument, grip.fretPos)`.
- `grip.strumKick` meluruh `exp(−dt / 0.08)`.
- Lengan fret (`arms[0]`) di-IK ke `FretSocket`.
- Lengan strum (`arms[1]`) di-IK ke `StrumSocket`, digeser vertikal `±0.05 × (strumKick + mid groove)`.
- Pole siku: ke bawah-belakang badan.
- `windmill`: `arms[1]` tetap FK lama. `flinch`: FK selama aksi.
- Tanpa `grip` (pemanggil lama): pakai `GripState` default internal.

- [ ] **Step 8: Wiring band**

`BandRig` membuat `GripState` untuk gitaris dan bassist. Di constructor: `bus.on('fx:burst', ({ lane }) => onPlayerHit(this.gtrGrip, lane))`. Teruskan grip ke `updateGuitaristOrBassist`.

- [ ] **Step 9: Jalankan tes task**

Run: `npx vitest run tests/unit/ik.test.ts tests/unit/bandRig.test.ts tests/unit/characters.test.ts tests/unit/body.test.ts tests/unit/garments.test.ts`
Expected: PASS semua.

- [ ] **Step 10: Suite penuh, typecheck, review visual**

Run: `npm run typecheck && npm test`
Expected: 0 error TS, semua tes PASS.

Ambil screenshot gitaris dan bassist untuk kelima body type (pakai `vite preview` + Playwright ke scratchpad) dan catat path-nya di `TODO.md`.

- [ ] **Step 11: Commit**

```bash
git add src/characters/ik.ts src/characters/animation.ts src/characters/builder.ts src/characters/band.ts src/instruments/guitarBuilder.ts src/instruments/bassBuilder.ts tests/unit/ik.test.ts tests/unit/bandRig.test.ts TODO.md CHANGELOG.md
git commit -m "feat(rig): IK guitar/bass grip on instrument sockets, strap per body"
```

---

### Task 2: Stik drummer dan pukulan IK

**Files:**
- Modify: `src/instruments/drumKitBuilder.ts` (`DrumKitResult` line 100), `src/characters/builder.ts`, `src/characters/animation.ts` (`updateDrummer` line 310), `src/characters/band.ts`
- Test: `tests/unit/bandRig.test.ts`

**Interfaces:**
- Produces:
  - `type DrumTarget = 'hihat' | 'snare' | 'tom1' | 'tom2' | 'floorTom' | 'crashL' | 'crashR' | 'ride'`.
  - `DrumKitResult.targets: Record<DrumTarget, THREE.Object3D>`, masing-masing bernama `DrumTarget_<id>`, di permukaan pukul.
  - `buildDrumStickMesh(): THREE.Group` dengan child `StickTip` di ujung (panjang 0.42).
  - Drummer hero mendapat stik di tiap `Hand`.
  - `updateDrummer(rig, t, store, dt, actionState?, targets?: Record<DrumTarget, THREE.Object3D>)`.
- Ruling (catat di ledger):
  - open-handed: `arms[1]` (kiri) ke `hihat` dan `crashL`; `arms[0]` (kanan) ke `snare`, `tom1`, `tom2`, `floorTom`, `ride`, `crashR`;
  - IK menargetkan ujung stik: target tangan = titik drum − arah stik × 0.42.

- [ ] **Step 1: Tambah tes ke `tests/unit/bandRig.test.ts`**

```ts
import { BandRig } from '../../src/characters/band';
import { generateBandLineup } from '../../src/characters/lineup';
import { DEFAULT_GUITAR_SPEC } from '../../src/instruments/guitarSpec';
import { EventBus } from '../../src/core/eventBus';

function stage() {
  const scene = new THREE.Scene();
  const bus = new EventBus();
  const band = new BandRig(scene, generateBandLineup(DEFAULT_KIKI_SPEC, { vocalist: 1, bassist: 2, drummer: 3 }), DEFAULT_GUITAR_SPEC, bus);
  return { scene, bus, band, s: store() };
}
const named = (root: THREE.Object3D, name: string) => { const out: THREE.Object3D[] = []; root.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
const member = (scene: THREE.Scene, role: string) => { let r: THREE.Object3D | undefined; scene.traverse((o) => { if (o.name.startsWith(`char_${role}_`)) r = o; }); return r!; };

describe('drummer sticks', () => {
  it('gives the drummer a stick in each hand', () => {
    const { scene } = stage();
    expect(named(member(scene, 'drummer'), 'StickTip')).toHaveLength(2);
  });
  it('lands the right stick on the snare at a snare hit', () => {
    const { scene, band, s } = stage();
    s.snare = 1;
    band.update(1, 0.016, new THREE.Vector3(), s);
    scene.updateMatrixWorld(true);
    const [right] = named(member(scene, 'drummer'), 'StickTip');
    expect(wp(right).distanceTo(wp(scene.getObjectByName('DrumTarget_snare')!))).toBeLessThan(0.05);
  });
  it('lands the left stick on the hi-hat at a hat pulse', () => {
    const { scene, band, s } = stage();
    band.update(Math.PI / 19, 0.016, new THREE.Vector3(), s); // sin(t * 9.5) = 1
    scene.updateMatrixWorld(true);
    const [, left] = named(member(scene, 'drummer'), 'StickTip');
    expect(wp(left).distanceTo(wp(scene.getObjectByName('DrumTarget_hihat')!))).toBeLessThan(0.05);
  });
});
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/bandRig.test.ts -t "drummer sticks"`
Expected: FAIL, panjang `StickTip` 0.

- [ ] **Step 3: Target kit dan mesh stik**

`drumKitBuilder.ts`:
- tambahkan `targets` (Object3D anak `group`) di permukaan atas snare/tom/floor tom, dan di 2/3 radius simbal ke arah drummer;
- ekspor `buildDrumStickMesh`.

`builder.ts`: untuk `spec.role === 'drummer'` dan `isHero`, pasang stik di tiap `Hand` (sumbu stik ke depan-bawah tangan).

- [ ] **Step 4: Pukulan IK di `updateDrummer`**

Envelope pukulan:
- kiri ke `hihat` = `max(0, sin(t * 9.5))`;
- kanan ke `snare` = `store.snare`;
- `doubleCrash` ke `crashL`/`crashR` dengan envelope `sin(progress·π)`;
- `rapidFill` bergiliran `tom1` → `tom2` → `floorTom` tiap 1/12 durasi.

Titik siap = target + (0, 0.25, 0). Tangan = lerp(siap, target, envelope), lalu dikurangi arah stik × 0.42. Kaki dan torso tetap seperti sekarang.

`BandRig` meneruskan `kit.targets`.

- [ ] **Step 5: Jalankan tes**

Run: `npx vitest run tests/unit/bandRig.test.ts tests/unit/instruments.test.ts`
Expected: PASS.

- [ ] **Step 6: Suite penuh dan screenshot**

Run: `npm run typecheck && npm test`
Expected: PASS. Screenshot drummer (pukulan snare dan hi-hat), path dicatat di `TODO.md`.

- [ ] **Step 7: Commit**

```bash
git add src/instruments/drumKitBuilder.ts src/characters/builder.ts src/characters/animation.ts src/characters/band.ts tests/unit/bandRig.test.ts TODO.md CHANGELOG.md
git commit -m "feat(rig): drummer sticks with IK strikes on kit targets"
```

---

### Task 3: Mic stand menghadap vokalis, mic bisa dipegang, `micGrab`

**Files:**
- Modify: `src/instruments/micBuilder.ts`, `src/characters/band.ts` (line 71–73, `setLineup`), `src/characters/animation.ts` (`VocalistAction` line 20, `updateVocalist` line 241), `src/characters/builder.ts`
- Test: `tests/unit/bandRig.test.ts`

**Interfaces:**
- Produces:
  - `buildMicStandMesh(opts: { capsuleY: number }): { stand: THREE.Group; mic: THREE.Group }`.
    - `stand` (nama `MicStand`) memuat `MicClip`.
    - `mic` (nama `Mic`) memuat `MicCapsule` dan `MicGrip`.
    - Boom dan kapsul menghadap +Z lokal.
  - `mouthHeight(rig: CharacterRig): number` di `builder.ts`: tinggi mulut di atas `rig.root`.
  - `VocalistAction` tambah `'micGrab'`.
  - `updateVocalist(rig, t, store, dt, actionState?, mic?: { mic: THREE.Group; clip: THREE.Object3D })`.
  - `BandRig.perform(role: BandSpotlightRole, action: string, durationSec: number): void`, memicu aksi member mana pun. Dipakai Task 8.

- [ ] **Step 1: Tambah tes ke `tests/unit/bandRig.test.ts`**

```ts
const isUnder = (o: THREE.Object3D, root: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true; return false; };
const flat = (v: THREE.Vector3) => new THREE.Vector2(v.x, v.z);

describe('vocal mic', () => {
  it('puts the capsule in front of the singer face', () => {
    const { scene, band, s } = stage();
    band.update(1, 0.016, new THREE.Vector3(), s);
    scene.updateMatrixWorld(true);
    const head = wp(named(member(scene, 'vocalist'), 'Head')[0]);
    const cap = wp(scene.getObjectByName('MicCapsule')!);
    const base = wp(scene.getObjectByName('MicStand')!);
    expect(cap.distanceTo(head)).toBeLessThan(0.35);
    expect(flat(cap).distanceTo(flat(head))).toBeLessThan(flat(base).distanceTo(flat(head)) - 0.2);
  });
  it('raises the capsule for a tall singer', () => {
    const capY = (body: BodyType) => {
      const { scene, band, s } = stage();
      const lineup = generateBandLineup(DEFAULT_KIKI_SPEC, { vocalist: 1, bassist: 2, drummer: 3 });
      band.setLineup({ ...lineup, vocalist: { ...lineup.vocalist, body } }, DEFAULT_GUITAR_SPEC);
      band.update(1, 0.016, new THREE.Vector3(), s);
      scene.updateMatrixWorld(true);
      return wp(scene.getObjectByName('MicCapsule')!).y;
    };
    expect(capY('tall') - capY('short')).toBeGreaterThan(0.1);
  });
  it('hands the mic to the singer during micGrab and returns it', () => {
    const { scene, band, s } = stage();
    band.perform('singer', 'micGrab', 2.4);
    for (let i = 0; i < 60; i++) band.update(1 + i * 0.016, 0.016, new THREE.Vector3(), s);
    expect(isUnder(scene.getObjectByName('Mic')!, member(scene, 'vocalist'))).toBe(true);
    for (let i = 0; i < 160; i++) band.update(2 + i * 0.016, 0.016, new THREE.Vector3(), s);
    expect(isUnder(scene.getObjectByName('Mic')!, scene.getObjectByName('MicStand')!)).toBe(true);
  });
});
```

Catatan untuk implementer: `buildCharacterRig` memberi nama `Head` pada grup kepala setiap rig (gitaris diganti `gtr_head` oleh `createGuitaristAnimState`, vokalis tidak).

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/bandRig.test.ts -t "vocal mic"`
Expected: FAIL. `MicCapsule` tidak ditemukan dan `band.perform` bukan fungsi.

- [ ] **Step 3: Mic builder baru**

Pisahkan bagian badan mic, grille, ring, dan XLR menjadi grup `Mic` (origin = `MicGrip`). Rapikan boom, klip, dan kapsul agar menghadap +Z lokal. Tinggi shaft dan boom mengikuti `capsuleY`.

- [ ] **Step 4: Penempatan di `BandRig.setLineup`**

- `capsuleY = mouthHeight(singer)`.
- Stand ditempatkan 0.45 di depan vokalis (arah hadap vokalis), lalu diputar `rotation.y` agar +Z lokal stand menghadap vokalis.
- Stand dibangun ulang tiap `setLineup`, dan yang lama di-dispose.

- [ ] **Step 5: Vokalis dan mic**

- **`sing`:** `arms[1]` di-IK ke `MicGrip` saat frasa ganjil (`floor(t / 4) % 2`); sisanya gestur lama.
- **`micGrab`:**
  - progress < 0.15: tangan ke `MicGrip` (IK);
  - 0.15–0.85: `Mic` di-reparent ke `Hand` (`attach`, menjaga transform dunia), diarahkan ke mulut lalu ke penonton;
  - > 0.85: kembali dan di-reparent ke `MicClip` dengan transform lokal semula.
- Ekspor `perform` di `BandRig`, yang memetakan role ke state aksi masing-masing.

- [ ] **Step 6: Jalankan tes**

Run: `npx vitest run tests/unit/bandRig.test.ts tests/unit/instruments.test.ts tests/unit/garments.test.ts`
Expected: PASS.

- [ ] **Step 7: Suite penuh dan screenshot**

Run: `npm run typecheck && npm test`
Expected: PASS. Screenshot vokalis dengan mic di stand dan saat `micGrab`; path dicatat di `TODO.md`.

- [ ] **Step 8: Commit**

```bash
git add src/instruments/micBuilder.ts src/characters/band.ts src/characters/animation.ts src/characters/builder.ts tests/unit/bandRig.test.ts TODO.md CHANGELOG.md
git commit -m "fix(rig): mic stand faces the singer at mouth height, singer grabs the mic"
```

---

### Task 4: Reducer skor, run log, `chartId`

**Files:**
- Create: `src/gameplay/scoring.ts`, `src/gameplay/runLog.ts`, `tests/unit/scoring.test.ts`, `tests/unit/runLog.test.ts`
- Modify: `src/gameplay/session.ts` (`onPress` 415, `onRelease` 465, `tickPlay` 511, `addDial` 363, `setMult` 356, `play` 265, start paths 96/149/172/201, `fail` 596, `finish` 636), `src/core/store.ts`

**Interfaces:**
- Produces (`scoring.ts`):

```ts
export type ScoreEvent =
  | { k: 'hit'; t: number; note: number; lane: number; offsetMs: number; grade: 'perfect' | 'great' | 'ok' }
  | { k: 'miss'; t: number; note: number }
  | { k: 'holdTicks'; t: number; note: number; ticks: number }
  | { k: 'holdBreak'; t: number; note: number }
  | { k: 'special'; t: number }
  | { k: 'end'; t: number };
export interface ScoreContext { diff: DifficultyName; bpm: number | null; flowEnabled: boolean }
export interface ScoreBreakdown { score: number; notes: number; holds: number; flowCashed: number; flowLost: number; peaks: number; maxCombo: number; counts: JudgeCounts; judged: number }
export interface ScoreState { score: number; combo: number; maxCombo: number; mult: number; counts: JudgeCounts; judged: number; dial: number; overdrive: boolean; crowdStage: CrowdStage; blown: boolean; holdTicks: Record<number, number>; breakdown: Omit<ScoreBreakdown, 'score' | 'maxCombo' | 'counts' | 'judged'> }
export type ScoreSignal = { k: 'overdriveOn' } | { k: 'overdriveOff' } | { k: 'blown' };
export const RULESET_VERSION = 'rg-score-2';
export function initScoreState(ctx: ScoreContext): ScoreState;
export function advance(s: ScoreState, t: number, ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] };
export function applyScoreEvent(s: ScoreState, e: ScoreEvent, ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] };
export function breakdownOf(s: ScoreState): ScoreBreakdown;
```

- Produces (`runLog.ts`):
  - `interface RunLog { schema: 1; rulesetVersion: string; chartId: string; songId: string; diff: DifficultyName; bpm: number | null; flowEnabled: boolean; rankable: boolean; events: ScoreEvent[]; final: ScoreBreakdown }`;
  - `chartId(songId: string, diff: DifficultyName, chart: readonly Pick<ChartNote, 'time' | 'lane' | 'duration'>[]): string` (16 hex, FNV-1a 64);
  - `replayRun(log: RunLog): ScoreBreakdown`.
- `store` tambah `songId: string`, `bpm: number | null`, `lastRun: RunLog | null`, `scoreBreakdown: ScoreBreakdown | null`.
- Urutan per hit dipertahankan seperti 0.3.0: combo++ → mult dihitung → poin `pts × mult` → AMP berubah (Overdrive bisa menyala setelah poin) → mult dihitung ulang.

- [ ] **Step 1: Tulis helper `tests/unit/helpers/score.ts` dan `tests/unit/scoring.test.ts` (golden 0.3.0)**

```ts
// tests/unit/helpers/score.ts — shared by scoring, runLog and flow tests (never import a test file from another)
import { applyScoreEvent, initScoreState, type ScoreContext, type ScoreEvent, type ScoreSignal, type ScoreState } from '../../../src/gameplay/scoring';
export function run(events: ScoreEvent[], c: ScoreContext, from?: ScoreState) {
  let s = from ?? initScoreState(c);
  const sig: ScoreSignal[] = [];
  for (const e of events) { const r = applyScoreEvent(s, e, c); s = r.state; sig.push(...r.signals); }
  return { s, sig };
}
```

```ts
// tests/unit/scoring.test.ts
import { describe, expect, it } from 'vitest';
import type { ScoreContext, ScoreEvent } from '../../src/gameplay/scoring';
import { run as runWith } from './helpers/score';

const ctx: ScoreContext = { diff: 'medium', bpm: 120, flowEnabled: false };
const run = (events: ScoreEvent[], c: ScoreContext = ctx) => runWith(events, c);
const hit = (n: number, grade: 'perfect' | 'great' | 'ok' = 'perfect'): ScoreEvent => ({ k: 'hit', t: n * 0.5, note: n, lane: n % 5, offsetMs: 0, grade });
const perfects = (n: number) => Array.from({ length: n }, (_, i) => hit(i));

describe('score reducer keeps the 0.3.0 rules', () => {
  it('scores 11 perfects as 1300 and enters Overdrive on the 11th', () => {
    const { s, sig } = run(perfects(11));
    expect(s.score).toBe(1300);
    expect(s.overdrive).toBe(true);
    expect(s.mult).toBe(4);
    expect(s.dial).toBeCloseTo(5.5 + 11 * 0.44, 6);
    expect(sig.filter((x) => x.k === 'overdriveOn')).toHaveLength(1);
  });
  it('pays the 12th perfect at x4 under Overdrive', () => {
    expect(run(perfects(12)).s.score).toBe(1700);
  });
  it('resets combo and drains the AMP on a miss', () => {
    const { s } = run([hit(0), hit(1), { k: 'miss', t: 2, note: 2 }]);
    expect(s.combo).toBe(0);
    expect(s.mult).toBe(1);
    expect(s.score).toBe(200);
    expect(s.dial).toBeCloseTo(5.5 + 0.88 - 0.396, 6);
    expect(s.counts.miss).toBe(1);
    expect(s.judged).toBe(3);
  });
  it('pays hold ticks at 5 x mult once per tick', () => {
    const { s } = run([hit(0), { k: 'holdTicks', t: 0.1, note: 0, ticks: 2 }, { k: 'holdTicks', t: 0.15, note: 0, ticks: 2 }, { k: 'holdTicks', t: 0.2, note: 0, ticks: 4 }]);
    expect(s.score).toBe(120);
    expect(s.breakdown.holds).toBe(20);
  });
  it('breaks a hold: combo 0 and -1 x drain on the AMP', () => {
    const { s } = run([hit(0), { k: 'holdBreak', t: 0.3, note: 0 }]);
    expect(s.combo).toBe(0);
    expect(s.dial).toBeCloseTo(5.5 + 0.44 - 0.066, 6);
  });
  it('scores great and ok at 50 and 25', () => {
    expect(run([hit(0, 'great'), hit(1, 'ok')]).s.score).toBe(75);
  });
  it('signals blown when the AMP reaches 0', () => {
    const misses: ScoreEvent[] = Array.from({ length: 11 }, (_, i) => ({ k: 'miss', t: i, note: i }));
    const { s, sig } = run(misses, { ...ctx, diff: 'hard' });
    expect(s.blown).toBe(true);
    expect(sig.some((x) => x.k === 'blown')).toBe(true);
  });
});
```

- [ ] **Step 2: Tulis `tests/unit/runLog.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { breakdownOf, RULESET_VERSION, type ScoreEvent } from '../../src/gameplay/scoring';
import { chartId, replayRun, type RunLog } from '../../src/gameplay/runLog';
import { run } from './helpers/score';

const chart = [{ time: 1, lane: 0, duration: 0 }, { time: 1.5, lane: 2, duration: 0.4 }, { time: 2, lane: 4, duration: 0 }];

describe('run log', () => {
  it('replays a run to the same breakdown as live play', () => {
    const events: ScoreEvent[] = [
      { k: 'hit', t: 1, note: 0, lane: 0, offsetMs: 12, grade: 'perfect' },
      { k: 'hit', t: 1.5, note: 1, lane: 2, offsetMs: -20, grade: 'great' },
      { k: 'holdTicks', t: 1.7, note: 1, ticks: 4 },
      { k: 'miss', t: 2.2, note: 2 },
      { k: 'end', t: 3 },
    ];
    const ctx = { diff: 'medium' as const, bpm: 120, flowEnabled: true };
    const live = breakdownOf(run(events, ctx).s);
    const log: RunLog = { schema: 1, rulesetVersion: RULESET_VERSION, chartId: chartId('voltage-overload', 'medium', chart), songId: 'voltage-overload', diff: 'medium', bpm: 120, flowEnabled: true, rankable: true, events, final: live };
    expect(replayRun(log)).toEqual(live);
  });
  it('gives a stable 16-hex chartId that changes when a note moves 1 ms', () => {
    const a = chartId('voltage-overload', 'medium', chart);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(chartId('voltage-overload', 'medium', chart)).toBe(a);
    expect(chartId('voltage-overload', 'medium', [{ ...chart[0], time: 1.001 }, chart[1], chart[2]])).not.toBe(a);
    expect(chartId('voltage-overload', 'hard', chart)).not.toBe(a);
  });
});
```

- [ ] **Step 3: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/scoring.test.ts tests/unit/runLog.test.ts`
Expected: FAIL. `Failed to resolve import "../../src/gameplay/scoring"`.

- [ ] **Step 4: Implementasi `scoring.ts` dan `runLog.ts`**

- Pakai `judgeOffset`/`multiplierForCombo`/`stepDial`/`effectiveMultiplier`/`DIFF` yang ada. Poin per grade diambil dari tabel yang sama dengan `judgeOffset` (Perfect 100, Great 50, OK 25, meter 4/2/1).
- `advance` (tanpa Flow di task ini) mengembalikan state apa adanya.
- `chartId`: FNV-1a 64 (BigInt) atas `` `${songId}|${diff}|` `` + `` `${Math.round(time * 1000)}:${lane}:${Math.round(duration * 1000)};` `` per not, ditulis sebagai hex 16 karakter.
- `replayRun` = `initScoreState` + `applyScoreEvent` atas `events` + `breakdownOf`.

- [ ] **Step 5: Jalankan tes**

Run: `npx vitest run tests/unit/scoring.test.ts tests/unit/runLog.test.ts tests/unit/dial.test.ts tests/unit/judgement.test.ts`
Expected: PASS.

- [ ] **Step 6: Refactor `session.ts` ke reducer**

- `play()` membuat `this.score = initScoreState(ctx)` dengan `flowEnabled: false` di task ini, plus `this.runEvents = []`.
- `onPress`, `tickPlay` (miss dan loop hold), dan `onRelease` membuat event, lalu `this.apply(e)`:
  1. `applyScoreEvent`;
  2. push ke `runEvents`;
  3. `syncStore()` menyalin `score`/`combo`/`best = maxCombo`/`mult`/`counts`/`judged`/`dial`/`meter = dial / 11 × 100`/`overdrive`/`crowdStage`/`peakCrowdStage`;
  4. signal diterjemahkan: `overdriveOn` → blok emit lama di `addDial` (lightning, pyro, voice); `blown` → `fail()`.
- `update` memanggil `advance(this.score, now, ctx)` setiap frame saat `play`.
- Efek presentasi tetap di session: SFX miss, burst, judge, voice streak, surf, strobe.
- `addDial`/`setMult` lama dihapus.
- Start path mengisi `store.songId` (`meta.id` / `'demo'` / `` `file:${fileName}` `` / `'tutorial'`) dan `store.bpm` (`meta.bpm` atau `null`).
- `finish()`/`fail()` mengisi `store.lastRun` (RunLog, `rankable = chartSource === 'hand-authored' && songId !== 'tutorial'`) dan `store.scoreBreakdown`.

- [ ] **Step 7: Suite penuh, build, e2e**

Run: `npm run typecheck && npm test && npm run build && npx playwright test`
Expected: semua PASS. E2E smoke tetap hijau (`#dialVal` 5.5, pause, dua lagu), `errors` `[]`.

- [ ] **Step 8: Commit**

```bash
git add src/gameplay/scoring.ts src/gameplay/runLog.ts src/gameplay/session.ts src/core/store.ts tests/unit/helpers/score.ts tests/unit/scoring.test.ts tests/unit/runLog.test.ts TODO.md
git commit -m "refactor(score): pure score reducer, replayable run log, chartId"
```

---

### Task 5: Profil v4 dan rincian layar hasil

**Files:**
- Modify: `src/profile/profileStore.ts` (`PROFILE_SCHEMA_VERSION` line 34, `Profile` 57, `migrateProfile` 164, `recordSongResult` 362), `src/core/eventBus.ts` (`'song:ended'` line 86), `src/main.ts` (line 312, 358), `src/gameplay/session.ts` (`finish`), `src/ui/screens.ts` (line ~101), `index.html` (`#result`)
- Create: `src/ui/resultRows.ts`, `tests/unit/resultRows.test.ts`
- Test: `tests/unit/profile.test.ts`

**Interfaces:**
- Produces:
  - `PROFILE_SCHEMA_VERSION = 4`.
  - `interface ProfileBestV4 { score: number; grade: string; accuracy: number; maxCombo: number; fullCombo: boolean; flowCashed: number; rankable: boolean; at: string }`.
  - `Profile.bests: Record<string, ProfileBestV4>`; `Profile.legacyBests: Record<string, ProfileBest>`.
  - `bestKey(chartId: string, rulesetVersion: string): string` → `` `${chartId}@${rulesetVersion}` ``.
  - `recordRunResult(profile: Profile, key: string, rec: ProfileBestV4): void`: simpan kalau skor lebih tinggi.
  - `bestFor(profile: Profile, key: string, legacyKey: string): { score: number; grade: string } | null`.
  - `'song:ended'` payload tambah `chartId: string; rulesetVersion: string; breakdown: ScoreBreakdown; rankable: boolean`.
  - `resultRows(b: ScoreBreakdown): [label: string, value: string][]` dengan label `Notes`, `Holds`, `Flow Cashed`, `Flow Lost`, `Peaks`. Angka memakai `toLocaleString('en-US')`.
  - `at` = tanggal lokal `YYYY-MM-DD`, bukan `toISOString`.
  - `recordSongResult` lama dihapus dan pemanggilnya diganti.

- [ ] **Step 1: Tambah tes ke `tests/unit/profile.test.ts`**

```ts
it('moves v3 bests to legacyBests on migration to v4', () => {
  const v3 = { ...JSON.parse(exportProfileJson(createDefaultProfile())), schemaVersion: 3, bests: { 'Voltage Overload:medium': { grade: 'A', score: 12345 } } };
  delete v3.legacyBests;
  const r = migrateProfile(v3);
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.profile.schemaVersion).toBe(4);
  expect(r.profile.bests).toEqual({});
  expect(r.profile.legacyBests['Voltage Overload:medium']).toEqual({ grade: 'A', score: 12345 });
  expect(bestFor(r.profile, bestKey('abc', 'rg-score-2'), 'Voltage Overload:medium')).toEqual({ grade: 'A', score: 12345 });
});
it('keeps only the higher run per chart key and drops invalid v4 bests on import', () => {
  const p = createDefaultProfile();
  const rec = { score: 900, grade: 'B', accuracy: 0.8, maxCombo: 40, fullCombo: false, flowCashed: 0, rankable: true, at: '2026-12-11' };
  recordRunResult(p, 'k@rg-score-2', rec);
  recordRunResult(p, 'k@rg-score-2', { ...rec, score: 500 });
  expect(p.bests['k@rg-score-2'].score).toBe(900);
  const bad = { ...JSON.parse(exportProfileJson(p)), bests: { x: { score: -1 }, y: 'nope' } };
  const r = migrateProfile(bad);
  expect(r.ok && Object.keys(r.profile.bests)).toEqual([]);
});
```

(Sesuaikan nama field hasil `migrateProfile` dengan `MigrationResult` yang ada, misalnya `r.profile`.)

- [ ] **Step 2: Tulis `tests/unit/resultRows.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { resultRows } from '../../src/ui/resultRows';

describe('resultRows', () => {
  it('lists the score breakdown with grouped numbers', () => {
    const rows = resultRows({ score: 150200, notes: 98000, holds: 4200, flowCashed: 48000, flowLost: 31600, peaks: 1, maxCombo: 212, counts: { perfect: 300, great: 40, ok: 5, miss: 9 }, judged: 354 });
    expect(rows).toEqual([['Notes', '98,000'], ['Holds', '4,200'], ['Flow Cashed', '48,000'], ['Flow Lost', '31,600'], ['Peaks', '1']]);
  });
});
```

- [ ] **Step 3: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/profile.test.ts tests/unit/resultRows.test.ts`
Expected: FAIL. `bestFor`/`resultRows` tidak ada, `schemaVersion` 3.

- [ ] **Step 4: Implementasi**

- Migrasi: `ver <= 3` → `legacyBests` = bests lama yang valid, `bests = {}`; `ver === 4` → validasi keduanya. Entri v4 valid kalau `score` finite ≥ 0, `grade` string, `accuracy` 0–1, `maxCombo` ≥ 0, `rankable` boolean, `at` string; yang lain dibuang.
- `main.ts:358` memakai `recordRunResult(profile, bestKey(chartId, rulesetVersion), …)`.
- `main.ts:312` `bestCount` = jumlah `bests` + `legacyBests`.
- `session.finish()` mengirim field baru dari `store.lastRun`.
- `index.html` `#result`: 5 baris baru `rNotesPts`, `rHoldPts`, `rFlowCash`, `rFlowLost`, `rPeaks`. `screens.ts` mengisinya dari `resultRows(store.scoreBreakdown)`.

- [ ] **Step 5: Jalankan tes, suite, build, e2e**

Run: `npm run typecheck && npm test && npm run build && npx playwright test`
Expected: PASS. E2E import/export profil tetap hijau.

- [ ] **Step 6: Commit**

```bash
git add src/profile/profileStore.ts src/core/eventBus.ts src/main.ts src/gameplay/session.ts src/ui/screens.ts src/ui/resultRows.ts index.html tests/unit/profile.test.ts tests/unit/resultRows.test.ts TODO.md CHANGELOG.md
git commit -m "feat(score): profile v4 bests per chartId, result breakdown"
```

---

### Task 6: Aturan Flow, input SPECIAL, HUD Flow

**Files:**
- Create: `src/core/flowElements.ts`, `src/ui/flowHud.ts`, `tests/unit/flow.test.ts`, `tests/unit/flowHud.test.ts`
- Modify: `src/gameplay/scoring.ts` (`RULESET_VERSION` tetap `'rg-score-2'`; Flow adalah bagian dari ruleset 2 sejak awal), `src/core/config.ts`, `src/core/eventBus.ts`, `src/input/keyboard.ts`, `src/input/gamepad.ts`, `src/gameplay/session.ts`, `src/ui/hud.ts`, `index.html` (`#hud`), CSS HUD di `src/styles/main.css`, `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: reducer Task 4.
- Produces:
  - `type FlowStep = 1 | 2 | 3 | 4 | 5`.
  - `FLOW_ELEMENTS: Record<FlowStep, { name: string; role: string; short: string; spotlight: 'gtr' | 'singer' | 'bass' | 'drums' | null; sfx: SfxId; acc: string; core: string; hot: string; deck: string }>` (spotlight ditulis sebagai union literal agar `src/core` tidak mengimpor `characters/band`; `SfxId` cukup `import type`). Nilai:
    - 1 BLAZE / DRUMMER / DRUM / `'drums'` / `'pyro-blast'` / #3ad7ff #effcff #1f5fff #071a2e;
    - 2 QUAKE / BASSIST / BASS / `'bass'` / `'amp-blown'` / #ff5212 #ffd08a #9b1c00 #1b100c;
    - 3 SIREN / VOCALIST / VOX / `'singer'` / `'crowd-cheer'` / #ff2e93 #ffd1ea #19e3ff #1b0826;
    - 4 VOLT / GUITARIST / GTR / `'gtr'` / `'overdrive-lightning'` / #ffe600 #fffbe0 #8f7bff #0e0c2c;
    - 5 FULL BAND PEAK / ALL FOUR / PEAK / `null` / `'pyro-blast'` / #ffe600 #fffbe0 #ff2e93 #130a1c.
  - `FLOW_RULES = { cells: 16, beats: 32, fallbackSec: 16, mult: { relay: 2, peak: 3 }, budget: { easy: 7, medium: 6, hard: 5 }, breakDial: 5.5 }` di `scoring.ts`.
  - `interface FlowState { phase: 'charging' | 'ready' | 'active'; cells: number; step: FlowStep; bank: number; errors: number; endsAt: number; startedAt: number }`. `ScoreState.flow: FlowState`.
  - `ScoreSignal` tambah `{ k: 'flowReady' } | { k: 'flowStart'; step: FlowStep } | { k: 'flowCash'; amount: number; next: FlowStep } | { k: 'flowBreak'; lost: number }`.
  - `interface FlowSnapshot { phase: FlowState['phase']; cells: number; step: FlowStep; bank: number; errors: number; budget: number; progress: number }` dan `flowSnapshot(s: ScoreState, t: number, ctx: ScoreContext): FlowSnapshot`.
  - Event bus: `'input:special': {}`, `'flow:state': FlowSnapshot`, `'flow:start': { step: FlowStep }`, `'flow:cash': { amount: number; next: FlowStep }`, `'flow:break': { lost: number }`.
  - `SPECIAL_KEY = 'Enter'`, `SPECIAL_PAD_BUTTON = 8` di `config.ts`.
  - `flowHudModel(f: FlowSnapshot): { visible: boolean; ready: boolean; cellsLit: number; title: string; sub: string; barsLit: number; bank: string; pipsLeft: number; pipsTotal: number; relay: { short: string; state: 'done' | 'current' | 'next' }[] }`.

- [ ] **Step 1: Tulis `tests/unit/flow.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { KEY_PRESETS, PAD_PRESETS, SPECIAL_KEY, SPECIAL_PAD_BUTTON } from '../../src/core/config';
import { advance, FLOW_RULES, initScoreState, type ScoreContext, type ScoreEvent, type ScoreState } from '../../src/gameplay/scoring';
import { run } from './helpers/score';

const c: ScoreContext = { diff: 'medium', bpm: 120, flowEnabled: true };
const hot = (ctx = c): ScoreState => ({ ...initScoreState(ctx), dial: 10.5, overdrive: true, combo: 30, mult: 8 });
const ready = (s: ScoreState): ScoreState => ({ ...s, flow: { ...s.flow, phase: 'ready', cells: 16 } });
const p = (note: number, t = note * 0.25, grade: 'perfect' | 'great' | 'ok' = 'perfect'): ScoreEvent => ({ k: 'hit', t, note, lane: note % 5, offsetMs: 0, grade });
const miss = (note: number, t: number): ScoreEvent => ({ k: 'miss', t, note });
const start = (ctx = c, t = 10) => run([{ k: 'special', t }], ctx, ready(hot(ctx)));

describe('Adrenaline Flow rules', () => {
  it('fills one cell per Perfect/Great only while in Overdrive', () => {
    const cold = run(Array.from({ length: 10 }, (_, i) => p(i)), c);
    expect(cold.s.flow.cells).toBe(0);
    const warm = run([...Array.from({ length: 15 }, (_, i) => p(i)), p(15, 4, 'ok')], c, hot());
    expect(warm.s.flow.cells).toBe(15);
    const full = run([p(16, 5, 'great')], c, warm.s);
    expect(full.s.flow.phase).toBe('ready');
    expect(full.sig.filter((x) => x.k === 'flowReady')).toHaveLength(1);
  });
  it('ignores SPECIAL before READY and while active', () => {
    expect(run([{ k: 'special', t: 1 }], c, hot()).s.flow.phase).toBe('charging');
    const active = start().s;
    const again = run([{ k: 'special', t: 11 }], c, active);
    expect(again.s.flow.endsAt).toBe(active.flow.endsAt);
    expect(again.sig.some((x) => x.k === 'flowStart')).toBe(false);
  });
  it('starts BLAZE for 32 beats at the song BPM', () => {
    const { s, sig } = start({ ...c, bpm: 100 }); // 32 x 0.6 s = 19.2 s
    expect(s.flow.phase).toBe('active');
    expect(s.flow.step).toBe(1);
    expect(s.flow.endsAt).toBeCloseTo(29.2, 6);
    expect(sig).toContainEqual({ k: 'flowStart', step: 1 });
  });
  it('uses 16 s when the BPM is unknown', () => {
    expect(start({ ...c, bpm: null }).s.flow.endsAt).toBeCloseTo(26, 6);
  });
  it('banks the bonus and cashes out exactly at the end of the window', () => {
    const a = run([p(1, 11)], c, start().s).s;
    expect(a.score - start().s.score).toBe(800);
    expect(a.flow.bank).toBe(800);
    expect(advance(a, 25.999, c).signals.some((x) => x.k === 'flowCash')).toBe(false);
    const done = advance(a, 26, c);
    expect(done.signals).toContainEqual({ k: 'flowCash', amount: 800, next: 2 });
    expect(done.state.score).toBe(a.score + 800);
    expect(done.state.flow).toMatchObject({ phase: 'charging', cells: 0, step: 2, bank: 0 });
    expect(done.state.breakdown.flowCashed).toBe(800);
  });
  it('adds nothing to the bank for hold ticks after the window', () => {
    const a = run([p(1, 11)], c, start().s).s;
    const after = run([{ k: 'holdTicks', t: 26.5, note: 1, ticks: 10 }], c, a).s;
    expect(after.breakdown.flowCashed).toBe(800);
    expect(after.flow.bank).toBe(0);
  });
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    it(`breaks on the ${FLOW_RULES.budget[diff]}th error on ${diff}`, () => {
      const ctx = { ...c, diff };
      const banked = run([p(1, 11)], ctx, start(ctx).s).s;
      const n = FLOW_RULES.budget[diff];
      const before = run(Array.from({ length: n - 1 }, (_, i) => miss(2 + i, 12 + i * 0.1)), ctx, banked);
      expect(before.s.flow.phase).toBe('active');
      const { s, sig } = run([miss(50, 14)], ctx, before.s);
      expect(sig).toContainEqual({ k: 'flowBreak', lost: 800 });
      expect(s.dial).toBe(5.5);
      expect(s.overdrive).toBe(false);
      expect(s.flow).toMatchObject({ phase: 'charging', cells: 0, step: 1, bank: 0 });
      expect(s.breakdown.flowLost).toBe(800);
    });
  }
  it('relays BLAZE, QUAKE, SIREN, VOLT, then a x3 Full Band Peak, then back to BLAZE', () => {
    let s = hot();
    const steps: number[] = [];
    for (let i = 0; i < 6; i++) {
      const t0 = 100 * i;
      s = run([{ k: 'special', t: t0 }], c, ready(s)).s;
      steps.push(s.flow.step);
      const before = s.score;
      s = run([p(1000 + i, t0 + 1)], c, s).s;
      if (s.flow.step === 5) expect(s.flow.bank).toBe(2 * (s.score - before));
      s = advance(s, t0 + 50, c).state;
    }
    expect(steps).toEqual([1, 2, 3, 4, 5, 1]);
    expect(s.breakdown.peaks).toBe(1);
  });
  it('cashes out automatically when the song ends mid-Flow', () => {
    const a = run([p(1, 11)], c, start().s).s;
    expect(run([{ k: 'end', t: 15 }], c, a).sig).toContainEqual({ k: 'flowCash', amount: 800, next: 2 });
  });
  it('loses the bank when the AMP blows mid-Flow', () => {
    const a = { ...run([p(1, 11)], c, start().s).s, dial: 0.2, overdrive: false };
    const { s, sig } = run([miss(2, 12)], c, a);
    expect(sig.some((x) => x.k === 'blown')).toBe(true);
    expect(sig).toContainEqual({ k: 'flowBreak', lost: 800 });
    expect(s.breakdown.flowLost).toBe(800);
  });
  it('never charges or starts when Flow is disabled (tutorial)', () => {
    const off = { ...c, flowEnabled: false };
    const s = run([...Array.from({ length: 20 }, (_, i) => p(i)), { k: 'special', t: 9 }], off, hot(off)).s;
    expect(s.flow).toMatchObject({ phase: 'charging', cells: 0 });
  });
  it('keeps SPECIAL off every lane binding', () => {
    for (const keys of Object.values(KEY_PRESETS)) expect(keys).not.toContain(SPECIAL_KEY);
    for (const pads of Object.values(PAD_PRESETS)) expect(pads).not.toContain(SPECIAL_PAD_BUTTON);
  });
});
```

Catatan angka: di `hot()` combo 30, jadi multiplier dasar 4, ×2 Overdrive = 8. Satu Perfect saat Flow = 800 ke score dan 800 ke bank. Di Full Band Peak bank bertambah `p × 2`.

- [ ] **Step 2: Tulis `tests/unit/flowHud.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { flowHudModel } from '../../src/ui/flowHud';

const base = { phase: 'active' as const, cells: 0, step: 3 as const, bank: 31600, errors: 2, budget: 6, progress: 0.6 };
describe('flowHudModel', () => {
  it('describes an active SIREN relay', () => {
    const m = flowHudModel(base);
    expect(m).toMatchObject({ visible: true, title: 'SIREN', sub: 'VOCALIST TAKES THE FLOW · RELAY 3/4', barsLit: 5, bank: '31,600', pipsLeft: 4, pipsTotal: 6 });
    expect(m.relay.map((r) => r.state)).toEqual(['done', 'done', 'current', 'next']);
    expect(m.relay.map((r) => r.short)).toEqual(['DRUM', 'BASS', 'VOX', 'GTR']);
  });
  it('shows the full band peak with every member done', () => {
    const m = flowHudModel({ ...base, step: 5 });
    expect(m.title).toBe('FULL BAND PEAK');
    expect(m.sub).toBe('RELAY COMPLETE · EVERY ELEMENT AT ONCE');
    expect(m.relay.every((r) => r.state === 'done')).toBe(true);
  });
  it('shows only the gauge while charging, and flags READY', () => {
    expect(flowHudModel({ ...base, phase: 'charging', cells: 9 })).toMatchObject({ visible: false, ready: false, cellsLit: 9 });
    expect(flowHudModel({ ...base, phase: 'ready', cells: 16 })).toMatchObject({ visible: false, ready: true, cellsLit: 16 });
  });
});
```

- [ ] **Step 3: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/flow.test.ts tests/unit/flowHud.test.ts`
Expected: FAIL. `FLOW_RULES`/`SPECIAL_KEY` tidak diekspor, `src/ui/flowHud` tidak ada.

- [ ] **Step 4: Aturan Flow di reducer**

Ikuti tabel spec §7.3 dan `FLOW_RULES`:
- Cell ditambah kalau `state.overdrive` true **sebelum** delta AMP hit itu, gradenya perfect/great, `flowEnabled` aktif, dan phase `charging`.
- Durasi = `FLOW_RULES.beats × 60 / bpm`, atau `fallbackSec`.
- Error = `miss` + `holdBreak` saat active.
- Bonus `p × (mult − 1)` untuk hit dan hold tick dengan `t < endsAt`.
- `advance` dan event `end` melakukan cash-out. `blown` saat active → `flowBreak` (bank hangus, tanpa reset dial ke 5.5 karena run gagal).
- BREAK: `dial = 5.5`, `overdrive = false`, `mult` dihitung ulang, cells 0, step 1.
- Cash dari step 5 → `breakdown.peaks++` dan `next = 1`.

- [ ] **Step 5: Input, session, HUD**

- **Keyboard:** di `keyboard.ts`, `e.code === SPECIAL_KEY` saat `store.phase === 'play'` → `bus.emit('input:special', {})` dan `preventDefault`.
- **Gamepad:** di `gamepad.ts`, edge tombol `SPECIAL_PAD_BUTTON` saat `play` → event yang sama.
- **Session:**
  - `on('input:special')` → `this.apply({ k: 'special', t: now })`;
  - `flowEnabled = songId !== 'tutorial'`;
  - signal `flowStart`/`flowCash`/`flowBreak` → event bus yang sama namanya, plus `hud:judge` (`CASH-OUT +n` / `AMP SHORTED`);
  - `flow:state` dipancarkan saat snapshot berubah (paling sering tiap frame saat active), dan sekali di `play()` dan `toMenu()`.
- **HUD:**
  - `index.html` tambah `#flowGauge` (16 `<i>`) di bawah `#ampDialWrap`, dan `#flowPanel`: `#flowTitle`, `#flowSub`, `#flowBars` (8 `<i>`), `#flowBank`, `#flowPips`, `#flowRelay`;
  - `hud.ts` merender `flowHudModel` dari `flow:state` (sel gauge dan bar yang menyala diberi class `on`; `#flowPanel` disembunyikan dengan class `hidden` saat `visible` false);
  - CSS memakai token DESIGN.md, mengikuti mockup;
  - `store.reduceFlashing` → tanpa animasi denyut.

- [ ] **Step 6: E2E**

Tambah ke `tests/e2e/smoke.spec.ts` setelah lagu pertama mulai:

```ts
  await expect(page.locator('#flowGauge i')).toHaveCount(16);
  await page.keyboard.press('Enter'); // SPECIAL before READY: no-op
  await expect(page.locator('#flowPanel')).toBeHidden();
```

Setelah lagu kedua dimulai (blok "A second setlist song" yang ada), tambahkan:

```ts
  await expect(page.locator('#flowPanel')).toBeHidden();
  await expect(page.locator('#flowGauge i.on')).toHaveCount(0); // gauge reset for the new song
```

- [ ] **Step 7: Jalankan semua**

Run: `npm run typecheck && npm test && npm run build && npx playwright test`
Expected: PASS, `errors` `[]`.

- [ ] **Step 8: Commit**

```bash
git add src/core/flowElements.ts src/core/config.ts src/core/eventBus.ts src/gameplay/scoring.ts src/gameplay/session.ts src/input/keyboard.ts src/input/gamepad.ts src/ui/flowHud.ts src/ui/hud.ts src/styles/main.css index.html tests/unit/flow.test.ts tests/unit/flowHud.test.ts tests/e2e/smoke.spec.ts TODO.md CHANGELOG.md
git commit -m "feat(flow): Adrenaline Flow band relay rules, SPECIAL input, Flow HUD"
```

---

### Task 7: Skin dan overlay highway per elemen

**Files:**
- Create: `src/gameplay/flowFx.ts`, `tests/unit/flowFx.test.ts`
- Modify: `src/gameplay/highway.ts` (`applyNeckSkin` line 260, constructor), wiring di `src/main.ts` atau `src/render/renderer.ts` (tempat `HighwayView` dibuat)

**Interfaces:**
- Consumes: `FLOW_ELEMENTS`, `FlowStep`, event `flow:start`/`flow:cash`/`flow:break`/`flow:state`.
- Produces:
  - `class FlowFx { constructor(scene: THREE.Scene); setElement(step: FlowStep | null): void; setQuality(tier: QualityTier): void; setReduceFlashing(on: boolean): void; update(t: number, dt: number, beat: number): void }`.
    - Geometri dan material dibuat sekali di constructor.
    - Hanya `Mesh`/`Points`/`LineSegments` dengan material dasar atau shader, tanpa tekstur canvas, supaya bisa diuji di node.
  - `HighwayView.applyFlowSkin(step: FlowStep | null): void`: tint deck, garis lane, glow target, dan gem dari `FLOW_ELEMENTS`. Bentuk gem tidak berubah. `null` menerapkan ulang neck skin terakhir (`applyNeckSkin` menyimpan `this.lastSkin`).

- [ ] **Step 1: Tulis `tests/unit/flowFx.test.ts`**

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FlowFx } from '../../src/gameplay/flowFx';

const drawables = (scene: THREE.Scene, visibleOnly = true) => {
  let n = 0;
  scene.traverse((o) => {
    const d = (o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.LineSegments).isLineSegments;
    let vis = true;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) vis = false;
    if (d && (!visibleOnly || vis)) n++;
  });
  return n;
};
const geometries = (scene: THREE.Scene) => { const s = new Set<THREE.BufferGeometry>(); scene.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) s.add(g); }); return s.size; };

describe('FlowFx', () => {
  it('stays within 4 draw calls even for the Full Band Peak', () => {
    const scene = new THREE.Scene(); const fx = new FlowFx(scene);
    fx.setElement(5);
    expect(drawables(scene)).toBeGreaterThan(0);
    expect(drawables(scene)).toBeLessThanOrEqual(4);
  });
  it('hides every overlay when Flow ends', () => {
    const scene = new THREE.Scene(); const fx = new FlowFx(scene);
    fx.setElement(1); fx.setElement(null);
    expect(drawables(scene)).toBe(0);
  });
  it('keeps one overlay on the low tier', () => {
    const scene = new THREE.Scene(); const fx = new FlowFx(scene);
    fx.setQuality('low'); fx.setElement(5);
    expect(drawables(scene)).toBe(1);
  });
  it('freezes flicker under Reduce Flashing', () => {
    const scene = new THREE.Scene(); const fx = new FlowFx(scene);
    fx.setReduceFlashing(true); fx.setElement(4);
    const ops = () => { const out: number[] = []; scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && 'opacity' in m) out.push(m.opacity); }); return out; };
    fx.update(0.1, 0.016, 0); const a = ops();
    fx.update(0.43, 0.016, 0.7); expect(ops()).toEqual(a);
  });
  it('allocates no geometry while updating', () => {
    const scene = new THREE.Scene(); const fx = new FlowFx(scene);
    fx.setElement(5); const before = geometries(scene);
    for (let i = 0; i < 120; i++) fx.update(i / 60, 1 / 60, (i % 30) / 30);
    expect(geometries(scene)).toBe(before);
  });
});
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/flowFx.test.ts`
Expected: FAIL. `Failed to resolve import "../../src/gameplay/flowFx"`.

- [ ] **Step 3: Implementasi `FlowFx`**

Empat lapis, masing-masing satu drawable:
1. **Rail** (flame quad instanced atau `Points` di kedua rel) untuk BLAZE, PEAK kiri.
2. **Deck seams** (`LineSegments` retakan, opasitas berdenyut mengikuti `beat`) untuk QUAKE, PEAK.
3. **Rings** (`Mesh` ring yang di-scale menyapu turun) untuk SIREN, PEAK.
4. **Bolts** (`LineSegments` zig-zag; posisi vertex di-jitter ulang ≤ 3×/detik lewat `FlashRateLimiter`, buffer yang sama) untuk VOLT, PEAK kanan.

Aturan:
- Tier `low`: hanya lapis elemen utama (PEAK = rings).
- Reduce Flashing: tanpa jitter dan denyut; opasitas tetap.
- Koordinat diselaraskan dengan geometri highway (`highway.ts`) di `playScene`.

- [ ] **Step 4: Skin highway dan wiring**

- `applyNeckSkin` menyimpan `lastSkin`.
- `applyFlowSkin(step)` mengubah warna `deckMat`, garis, glow target, dan material gem per lane ke `acc`/`core`/`deck` elemen (PEAK: tint gem bergiliran elemen 1–4 per lane). Ring target tetap memakai warna lane asli.
- Pemilik `HighwayView` berlangganan:
  - `flow:start` → `applyFlowSkin(step)` + `fx.setElement(step)`;
  - `flow:cash`/`flow:break`, atau `flow:state` dengan phase ≠ `active` → `null`.
- Panggil `fx.update` di loop render play dengan `beat` = fase ketukan dari `store.bpm` (tanpa BPM: `store.bassLevel`).
- Panggil `setQuality` dari perubahan tier dan `setReduceFlashing` dari setting aksesibilitas.

- [ ] **Step 5: Jalankan semua dan screenshot**

Run: `npm run typecheck && npm test && npm run build && npx playwright test`
Expected: PASS.

Screenshot tiap elemen di tier Low dan High (paksa lewat dev console `bus.emit('flow:start', { step })` di `vite preview`); path dicatat di `TODO.md`.

- [ ] **Step 6: Commit**

```bash
git add src/gameplay/flowFx.ts src/gameplay/highway.ts src/main.ts src/render/renderer.ts tests/unit/flowFx.test.ts TODO.md CHANGELOG.md
git commit -m "feat(flow): element highway skins and overlays within budget"
```

---

### Task 8: Atraksi member, kamera, audio, Full Band Peak

**Files:**
- Modify: `src/characters/animation.ts` (`DrummerAction`, `BassistAction`, `GuitaristAction`, `VocalistAction`), `src/characters/band.ts`, `src/gameplay/session.ts`
- Test: `tests/unit/bandRig.test.ts`

**Interfaces:**
- Consumes:
  - `BandRig.perform` (Task 3);
  - event `flow:start`/`flow:cash`/`flow:break`/`flow:state` (Task 6);
  - `FLOW_ELEMENTS` (spotlight, sfx).
- Produces:
  - aksi baru: `DrummerAction` `'stickTwirl'` (1.6 s, berdiri dari throne), `BassistAction` `'groundStomp'` (1.4 s, satu kaki terangkat lalu menghentak), dan `'bandLeap'` (1.2 s) untuk keempat tipe aksi;
  - `BandRig` berlangganan event Flow sendiri lewat `bus` di constructor.
- Ruling: step 5 tidak memanggil `onSpotlight`.

- [ ] **Step 1: Tambah tes ke `tests/unit/bandRig.test.ts`**

```ts
const pelvisY = (scene: THREE.Scene, role: string) => {
  let y = 0;
  member(scene, role).traverse((o) => { if (o.name === 'Pelvis') y = wp(o).y; });
  return y;
};
const tick = (band: BandRig, s: ReturnType<typeof store>, from: number, sec: number) => { for (let t = 0; t < sec; t += 0.016) band.update(from + t, 0.016, new THREE.Vector3(), s); };

describe('Flow attractions', () => {
  it('spotlights the drummer when BLAZE starts, and nobody for the Full Band Peak', () => {
    const { bus, band } = stage();
    const calls: string[] = [];
    band.setSpotlightListener((role) => calls.push(role));
    bus.emit('flow:start', { step: 1 });
    bus.emit('flow:start', { step: 5 });
    expect(calls).toEqual(['drums']);
  });
  it('stands the drummer up for the BLAZE attraction', () => {
    const { scene, bus, band, s } = stage();
    s.phase = 'menu'; // no choreo timer interference
    tick(band, s, 0, 0.1); scene.updateMatrixWorld(true);
    const seated = pelvisY(scene, 'drummer');
    bus.emit('flow:start', { step: 1 });
    tick(band, s, 0.1, 0.8); scene.updateMatrixWorld(true);
    expect(pelvisY(scene, 'drummer') - seated).toBeGreaterThan(0.2);
  });
  it('lifts all four members for the Full Band Peak leap, and stops when Flow ends', () => {
    const { scene, bus, band, s } = stage();
    s.phase = 'menu';
    tick(band, s, 0, 0.1); scene.updateMatrixWorld(true);
    const roles = ['vocalist', 'guitarist', 'bassist', 'drummer'];
    const base = roles.map((r) => pelvisY(scene, r));
    bus.emit('flow:start', { step: 5 });
    tick(band, s, 0.1, 0.6); scene.updateMatrixWorld(true);
    roles.forEach((r, i) => expect(pelvisY(scene, r) - base[i]).toBeGreaterThan(0.15));
    bus.emit('flow:break', { lost: 100 });
    tick(band, s, 0.7, 4.5); scene.updateMatrixWorld(true);
    roles.forEach((r, i) => expect(Math.abs(pelvisY(scene, r) - base[i])).toBeLessThan(0.1));
  });
});
```

Catatan untuk implementer: `buildCharacterRig` memberi nama `Pelvis` pada grup pelvis setiap rig.

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `npx vitest run tests/unit/bandRig.test.ts -t "Flow attractions"`
Expected: FAIL, karena spotlight tidak dipanggil dan pelvis tidak bergerak.

- [ ] **Step 3: Aksi baru**

Tulis pose `stickTwirl`, `groundStomp`, dan `bandLeap` di fungsi update masing-masing, memakai envelope `sin(progress·π)` seperti aksi lama. Selama aksi, tangan tetap di-IK ke socket/stik/mic sesuai Task 1–3 (kecuali bagian putar stik).

- [ ] **Step 4: Wiring `BandRig`**

- `flow:start` → `this.flowStep = step`, `perform` atraksi member giliran:
  - drummer `stickTwirl`;
  - bassist `groundStomp`;
  - vokalis `micGrab`;
  - gitaris `kneelSolo`;
  - step 5: `bandLeap` keempatnya.
- Panggil `onSpotlight(FLOW_ELEMENTS[step].spotlight, 3)` kalau tidak null.
- Selama `flowStep` aktif, ulangi atraksi tiap 4 s, dan matikan pemicu choreo `triggerChoreoBeat` agar tidak menimpa.
- `flow:cash`/`flow:break`/`flow:state` non-active → `flowStep = null`.
- `flow:break` → gitaris `flinch`.

- [ ] **Step 5: Audio di session**

Pada signal:
- `flowStart` → `playSfx(FLOW_ELEMENTS[step].sfx)` + voice `overdrive-1`/`overdrive-2` bergantian;
- `flowCash` → `fx:pyro` + `pyro-blast`;
- `flowBreak` → `amp-blown` + `fx:lightning` lewat jalur flash yang dibatasi.

- [ ] **Step 6: Jalankan semua dan review visual**

Run: `npm run typecheck && npm test && npm run build && npx playwright test`
Expected: PASS.

Screenshot atraksi tiap member dan Full Band Peak; path dicatat di `TODO.md`.

- [ ] **Step 7: Commit**

```bash
git add src/characters/animation.ts src/characters/band.ts src/characters/builder.ts src/gameplay/session.ts tests/unit/bandRig.test.ts TODO.md CHANGELOG.md
git commit -m "feat(flow): member peak attractions, spotlight and audio per element"
```

---

### Task 9: Rilis 0.4.0

**Files:**
- Modify: `CHANGELOG.md`, `package.json`, `package-lock.json`, `TODO.md`, spec status

- [ ] **Step 1: Versi dan changelog**

- `npm version 0.4.0 --no-git-tag-version`.
- `CHANGELOG.md`: pindahkan `[Unreleased]` ke `## [0.4.0] - <tanggal lokal hari ini>`, dengan:
  - **Added:** Adrenaline Flow, fondasi scoring, profil v4;
  - **Changed:** grip IK, stik, mic;
  - **Fixed:** mic terbalik.
- Status spec diubah menjadi "diimplementasikan (v0.4.0)".

- [ ] **Step 2: Verifikasi penuh**

Run: `npm run typecheck && npm test && npm run build && npx playwright test`
Expected: 0 error TS; semua unit PASS; build OK; e2e 1/1 PASS dengan `errors` `[]`.

- [ ] **Step 3: TODO dan daftar review user**

Overwrite `TODO.md`:
- Fase 5 Slice 1–8 selesai, dengan bukti (perintah, jumlah tes, path screenshot);
- Slice 9 = review user (main lagu, cek Flow, cek grip di Band Lineup untuk tiap body type);
- daftar minor yang ditunda.

- [ ] **Step 4: Commit**

```bash
git add CHANGELOG.md package.json package-lock.json TODO.md docs/superpowers/specs/2026-12-10-adrenaline-flow-design.md
git commit -m "chore(release): 0.4.0 adrenaline flow"
```
