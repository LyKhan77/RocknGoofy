import * as THREE from 'three';
import {
  ACCESSORY_IDS,
  ART_PALETTE_TINTS,
  BODY_PROPORTIONS,
  BODY_TYPES,
  FACE_IDS,
  HAIR_STYLES,
  LEGACY_OUTFIT_IDS,
  garmentsFromLegacy,
  SKIN_PALETTE,
  type CharacterSpec,
} from '../characters/characterSpec';
import { buildCharacterRig, type CharacterRig } from '../characters/builder';
import { C_BONE, C_CRIMSON, C_STEEL, type QualityProfile } from '../core/config';
import { createRng, pick } from '../core/rng';
import type { GameState } from '../core/store';
import { QUALITY_POOL_MAX } from '../quality/qualityProfile';
import { getSparkTexture, mergeParts } from '../render/utils';

const FAR_W = (z: number): number => 81 + (z - 18) * 1.9;
const CROWD_BASE_Y = -6.4;
const MAX_TIER_A = 60;

export class CrowdSystem {
  private readonly tierAGroup = new THREE.Group();
  private readonly tierARigs: CharacterRig[] = [];
  private activeTierACount = 0;

  private readonly crowd: THREE.InstancedMesh;
  private readonly crowdHeads: THREE.InstancedMesh;
  private readonly crowdArms: THREE.InstancedMesh;
  private readonly crowdArr: Float32Array;
  private readonly crowdHeadArr: Float32Array;
  private readonly crowdArmArr: Float32Array;
  private readonly crowdX: Float32Array;
  private readonly crowdZ: Float32Array;
  private readonly crowdPhase: Float32Array;
  private readonly crowdScale: Float32Array;
  private readonly crowdYawC: Float32Array;
  private readonly crowdYawS: Float32Array;
  private readonly crowdArmUp: Uint8Array;
  private activeNearCount: number;
  private nearTick = 0;
  private updateEvery: 1 | 2 | 3 = 1;

  private readonly farCrowd: THREE.InstancedMesh;
  private readonly farHeads: THREE.InstancedMesh;
  private readonly farArr: Float32Array;
  private readonly farHeadArr: Float32Array;
  private readonly farX: Float32Array;
  private readonly farZ: Float32Array;
  private readonly farPhase: Float32Array;
  private activeFarCount = 0;
  private farTick = 0;

  private readonly phones: THREE.Points;
  private readonly phonePhase: Float32Array;
  private readonly phoneBase: Float32Array;
  private readonly phoneCol: Float32Array;
  private activePhoneCount = 0;

  private readonly totems: THREE.InstancedMesh;
  private readonly totemArr: Float32Array;
  private readonly totemX: Float32Array;
  private readonly totemY: Float32Array;
  private readonly totemZ: Float32Array;
  private readonly totemPhase: Float32Array;
  private readonly totemScale: Float32Array;

  constructor(scene: THREE.Scene, profile: QualityProfile) {
    const MAX_NEAR = QUALITY_POOL_MAX.crowdInstanced;
    const MAX_FAR = QUALITY_POOL_MAX.crowdFar;
    const MAX_PHONES = QUALITY_POOL_MAX.phones;
    this.activeNearCount = profile.crowd.instanced;

    // Near pit crowd pool (up to Ultra 1500)
    const T = new THREE.Matrix4();
    const bodyGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.30, 0.40, 1.25, 6, 1), matrix: T.clone().makeTranslation(0, 0.30, 0) },
    ]);
    const headGeo = mergeParts([
      { geo: new THREE.SphereGeometry(0.27, 7, 5), matrix: T.clone().makeTranslation(0, 1.16, 0) },
    ]);
    const armGeo = mergeParts([
      {
        geo: new THREE.CylinderGeometry(0.062, 0.055, 0.78, 5),
        matrix: T.clone().compose(
          new THREE.Vector3(-0.30, 1.22, 0),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.22)),
          new THREE.Vector3(1, 1, 1),
        ),
      },
      {
        geo: new THREE.CylinderGeometry(0.062, 0.055, 0.78, 5),
        matrix: T.clone().compose(
          new THREE.Vector3(0.30, 1.22, 0),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.22)),
          new THREE.Vector3(1, 1, 1),
        ),
      },
    ]);
    const skinMat = (): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.02 });
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.05 });

    this.crowd = new THREE.InstancedMesh(bodyGeo, mat, MAX_NEAR);
    this.crowdHeads = new THREE.InstancedMesh(headGeo, skinMat(), MAX_NEAR);
    this.crowdArms = new THREE.InstancedMesh(armGeo, skinMat(), MAX_NEAR);
    for (const m of [this.crowd, this.crowdHeads, this.crowdArms]) m.frustumCulled = false;
    this.crowdArr = this.crowd.instanceMatrix.array as Float32Array;
    this.crowdHeadArr = this.crowdHeads.instanceMatrix.array as Float32Array;
    this.crowdArmArr = this.crowdArms.instanceMatrix.array as Float32Array;

    const SHIRTS = [0x030407, 0x040509, 0x070605, 0x030508, 0x080405, 0x050507, 0x0d0402, 0x03080e, 0x020304, 0x080604];
    const SKINS = [0x100c08, 0x0d0906, 0x090604, 0x14100c, 0x0b0806];
    const col = new THREE.Color();

    this.crowdX = new Float32Array(MAX_NEAR);
    this.crowdZ = new Float32Array(MAX_NEAR);
    this.crowdPhase = new Float32Array(MAX_NEAR);
    this.crowdScale = new Float32Array(MAX_NEAR);
    this.crowdYawC = new Float32Array(MAX_NEAR);
    this.crowdYawS = new Float32Array(MAX_NEAR);
    this.crowdArmUp = new Uint8Array(MAX_NEAR);

    for (let i = 0; i < MAX_NEAR; i++) {
      // Interleave rows across the pool and vary scale across the 5 Art Bible body types
      const row = Math.floor((i % 1200) / 40);
      const yaw = (Math.random() - 0.5) * 0.9;
      const bodyProp = BODY_PROPORTIONS[BODY_TYPES[i % BODY_TYPES.length]];
      this.crowdX[i] = (Math.random() - 0.5) * (26 + row * 1.7);
      this.crowdZ[i] = -12 + row * 0.92 + Math.random() * 0.7;
      this.crowdPhase[i] = Math.random() * Math.PI * 2;
      this.crowdScale[i] = (0.85 + Math.random() * 0.25) * bodyProp.height;
      this.crowdYawC[i] = Math.cos(yaw);
      this.crowdYawS[i] = Math.sin(yaw);
      this.crowdArmUp[i] = Math.random() < 0.34 ? 1 : 0;
      this.crowd.setColorAt(i, col.setHex(SHIRTS[(Math.random() * SHIRTS.length) | 0]));
      const sk = col.setHex(SKINS[(Math.random() * SKINS.length) | 0]);
      this.crowdHeads.setColorAt(i, sk);
      this.crowdArms.setColorAt(i, sk);
    }
    this.crowd.instanceColor!.needsUpdate = true;
    this.crowdHeads.instanceColor!.needsUpdate = true;
    this.crowdArms.instanceColor!.needsUpdate = true;
    scene.add(this.crowd, this.crowdHeads, this.crowdArms);

    // Far crowd pool (up to Ultra 6000, toggled live via .count / .visible)
    this.farX = new Float32Array(MAX_FAR);
    this.farZ = new Float32Array(MAX_FAR);
    this.farPhase = new Float32Array(MAX_FAR);
    const farBuilt = this.buildFarCrowd(scene, MAX_FAR);
    this.farCrowd = farBuilt.farCrowd;
    this.farHeads = farBuilt.farHeads;
    this.farArr = farBuilt.farArr;
    this.farHeadArr = farBuilt.farHeadArr;

    // Phone screens pool (up to Ultra 1200, sliced live via setDrawRange)
    const pos = new Float32Array(MAX_PHONES * 3);
    const pcol = new Float32Array(MAX_PHONES * 3);
    this.phonePhase = new Float32Array(MAX_PHONES);
    this.phoneBase = new Float32Array(MAX_PHONES * 3);
    for (let i = 0; i < MAX_PHONES; i++) {
      const o = i * 3;
      if (Math.random() < 0.42) {
        const j = (Math.random() * 1200) | 0;
        pos[o] = this.crowdX[j] + (Math.random() - 0.5) * 0.5;
        pos[o + 1] = CROWD_BASE_Y + 1.75 + Math.random() * 0.5;
        pos[o + 2] = this.crowdZ[j];
      } else {
        const j = (Math.random() * MAX_FAR) | 0;
        pos[o] = this.farX[j] + (Math.random() - 0.5) * 0.5;
        pos[o + 1] = CROWD_BASE_Y + 1.75 + Math.random() * 0.5;
        pos[o + 2] = this.farZ[j];
      }
      const gain = pos[o + 2] > 17 ? 2.4 : 1.0;
      this.phoneBase[o] = (0.62 + Math.random() * 0.38) * gain;
      this.phoneBase[o + 1] = (0.70 + Math.random() * 0.30) * gain;
      this.phoneBase[o + 2] = 1.0 * gain;
      this.phonePhase[i] = Math.random() * Math.PI * 2;
      pcol[o] = pcol[o + 1] = pcol[o + 2] = 0;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
    this.phoneCol = pcol;
    this.phones = new THREE.Points(
      pg,
      new THREE.PointsMaterial({
        size: 0.26,
        sizeAttenuation: true,
        vertexColors: true,
        map: getSparkTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.phones.frustumCulled = false;
    scene.add(this.phones);

    // Festival totems & flags — framed along the outer crowd wings so the center stage sightline stays open
    const totemN = 28;
    const totemGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.045, 0.045, 3.2, 5), matrix: T.clone().makeTranslation(0, 1.6, 0) },
      { geo: new THREE.BoxGeometry(0.95, 0.68, 0.06), matrix: T.clone().makeTranslation(0, 3.45, 0) },
    ]);
    this.totems = new THREE.InstancedMesh(
      totemGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.14 }),
      totemN,
    );
    this.totems.frustumCulled = false;
    this.totemArr = this.totems.instanceMatrix.array as Float32Array;
    this.totemX = new Float32Array(totemN);
    this.totemY = new Float32Array(totemN);
    this.totemZ = new Float32Array(totemN);
    this.totemPhase = new Float32Array(totemN);
    this.totemScale = new Float32Array(totemN);

    const ACCENT = [C_CRIMSON, C_BONE, C_STEEL, 0xe5a93b, 0x00d2ff];
    for (let i = 0; i < totemN; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.totemX[i] = side * (13.5 + Math.random() * 14.5);
      this.totemZ[i] = -8 + Math.random() * 24;
      this.totemY[i] = CROWD_BASE_Y + (i % 4 === 0 ? 2.0 : 1.1);
      this.totemScale[i] = (i % 4 === 0 ? 1.05 : 0.78) + Math.random() * 0.18;
      this.totemPhase[i] = Math.random() * Math.PI * 2;
      this.totems.setColorAt(i, col.setHex(ACCENT[(Math.random() * ACCENT.length) | 0]));
    }
    this.totems.instanceColor!.needsUpdate = true;
    scene.add(this.totems);

    // Crowd Tier A (front-row featured characters built from shared CharacterSpec wardrobe)
    this.buildTierACrowd(scene);

    this.applyQuality(profile);
  }

  private buildTierACrowd(scene: THREE.Scene): void {
    const rng = createRng(0x524f434b);
    for (let i = 0; i < MAX_TIER_A; i++) {
      const body = BODY_TYPES[i % BODY_TYPES.length];
      const outfitId = LEGACY_OUTFIT_IDS[i % LEGACY_OUTFIT_IDS.length];
      const spec: CharacterSpec = {
        schemaVersion: 2,
        seed: (i + 1) * 7919,
        role: 'crowd',
        body,
        skinTone: Math.floor(rng() * SKIN_PALETTE.length),
        hair: {
          style: pick(rng, HAIR_STYLES),
          color: Math.floor(rng() * ART_PALETTE_TINTS.length),
        },
        face: pick(rng, FACE_IDS),
        ...garmentsFromLegacy(outfitId, Math.floor(rng() * ART_PALETTE_TINTS.length)),
        accessory: rng() < 0.35 ? pick(rng, ACCESSORY_IDS.slice(1)) : null,
      };
      const rig = buildCharacterRig(spec);
      // Distribute in two front rows right behind the barricade (z ~ -12.6 to -10.8)
      const row = i % 2;
      const laneFrac = ((i * 0.6180339887) % 1) - 0.5;
      rig.root.position.set(laneFrac * 34, CROWD_BASE_Y - 0.1, -12.6 + row * 1.35 + (rng() - 0.5) * 0.4);
      rig.root.rotation.y = Math.PI + (rng() - 0.5) * 0.55; // facing stage (-Z)
      rig.root.scale.setScalar(0.68);
      rig.baseY = rig.root.position.y;
      rig.phase = rng() * Math.PI * 2;
      this.tierAGroup.add(rig.root);
      this.tierARigs.push(rig);
    }
    scene.add(this.tierAGroup);
  }

  private buildFarCrowd(
    scene: THREE.Scene,
    N: number,
  ): {
    farCrowd: THREE.InstancedMesh;
    farHeads: THREE.InstancedMesh;
    farArr: Float32Array;
    farHeadArr: Float32Array;
  } {
    const T = new THREE.Matrix4();
    const bodyGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.30, 0.40, 1.25, 5, 1), matrix: T.clone().makeTranslation(0, 0.30, 0) },
    ]);
    const headGeo = mergeParts([
      { geo: new THREE.SphereGeometry(0.27, 6, 4), matrix: T.clone().makeTranslation(0, 1.16, 0) },
    ]);

    const SHIRTS = [0x0e1018, 0x11131c, 0x181310, 0x0d1119, 0x1a1012, 0x14141a, 0x24100a, 0x0e1620, 0x0c0f14, 0x1a170e];
    const SKINS = [0x2e2318, 0x261c12, 0x1c150d, 0x352a1e, 0x221a11];
    const col = new THREE.Color();

    const mat = (): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.05 });
    const farCrowd = new THREE.InstancedMesh(bodyGeo, mat(), N);
    const farHeads = new THREE.InstancedMesh(headGeo, mat(), N);
    farCrowd.frustumCulled = false;
    farHeads.frustumCulled = false;
    const farArr = farCrowd.instanceMatrix.array as Float32Array;
    const farHeadArr = farHeads.instanceMatrix.array as Float32Array;

    const M = new THREE.Matrix4();
    const E = new THREE.Euler();
    const Qt = new THREE.Quaternion();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const z = 18 + Math.pow(Math.random(), 1.35) * 54;
      const x = (Math.random() - 0.5) * FAR_W(z);
      this.farX[i] = x;
      this.farZ[i] = z;
      this.farPhase[i] = Math.random() * Math.PI * 2;
      const s = 0.85 + Math.random() * 0.35;
      P.set(x, CROWD_BASE_Y, z);
      E.set(0, (Math.random() - 0.5) * 0.9, 0);
      Qt.setFromEuler(E);
      S.set(s, s, s);
      M.compose(P, Qt, S);
      M.toArray(farArr, i * 16);
      M.toArray(farHeadArr, i * 16);
      farCrowd.setColorAt(i, col.setHex(SHIRTS[(Math.random() * SHIRTS.length) | 0]));
      farHeads.setColorAt(i, col.setHex(SKINS[(Math.random() * SKINS.length) | 0]));
    }
    farCrowd.instanceColor!.needsUpdate = true;
    farHeads.instanceColor!.needsUpdate = true;
    farCrowd.instanceMatrix.needsUpdate = true;
    farHeads.instanceMatrix.needsUpdate = true;
    scene.add(farCrowd, farHeads);
    return { farCrowd, farHeads, farArr, farHeadArr };
  }

  applyQuality(profile: QualityProfile): void {
    this.activeTierACount = Math.min(MAX_TIER_A, profile.crowd.featured);
    for (let i = 0; i < this.tierARigs.length; i++) {
      this.tierARigs[i].root.visible = i < this.activeTierACount;
    }

    this.activeNearCount = Math.min(QUALITY_POOL_MAX.crowdInstanced, profile.crowd.instanced);
    this.crowd.count = this.activeNearCount;
    this.crowdHeads.count = this.activeNearCount;
    this.crowdArms.count = this.activeNearCount;
    this.updateEvery = profile.crowd.updateEvery;
    this.nearTick = 0;

    this.activeFarCount = Math.min(QUALITY_POOL_MAX.crowdFar, profile.crowd.far);
    this.farCrowd.count = this.activeFarCount;
    this.farHeads.count = this.activeFarCount;
    this.farCrowd.visible = this.activeFarCount > 0;
    this.farHeads.visible = this.activeFarCount > 0;

    // Slice 1 feedback fix: disable floating white round phone-sea dots that cluttered the stage mood
    this.activePhoneCount = 0;
    this.phones.visible = false;
    this.phones.geometry.setDrawRange(0, 0);
  }

  selfCheck(): boolean {
    for (let i = 0; i < this.activeFarCount; i++) {
      const z = this.farZ[i];
      const x = this.farX[i];
      if (z < 18 || z > 72) throw new Error(`i=${i} z=${z} outside [18,72]`);
      const halfW = FAR_W(z) * 0.5;
      if (Math.abs(x) > halfW + 1e-6) throw new Error(`i=${i} x=${x} outside wedge ±${halfW}`);
    }
    return true;
  }

  update(t: number, store: GameState): void {
    const bass = store.bassLevel;
    const mid = store.midLevel;
    const stage = store.phase === 'play' ? store.crowdStage : 3;
    const doNearStep = this.nearTick++ % this.updateEvery === 0;

    // 5-stage Crowd Energy Ladder (GDD §5.4):
    // 1 Bored -> 2 Nodding -> 3 Jumping + Phones -> 4 Crowd-Surf -> 5 Stage Invasion
    const jumpScale = stage === 1 ? 0.14 : stage === 2 ? 0.38 : stage === 3 ? 1.0 : stage === 4 ? 1.3 : 1.55;
    const bangScale = stage === 1 ? 0.2 : stage === 2 ? 0.75 : 1.1;
    const phoneBright = stage <= 1 ? 0.12 : stage === 2 ? 0.35 : stage === 3 ? 0.9 : 1.15;
    const stageSurge = stage >= 5 ? -2.2 : stage === 4 ? -1.1 : -Math.min(1, store.combo / 40) * 1.0;

    // Phone screens twinkle (throttled with tier update cadence)
    if (doNearStep) {
      const PC = this.phoneCol;
      const PB = this.phoneBase;
      for (let i = 0; i < this.activePhoneCount; i++) {
        const o = i * 3;
        const f = (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.9 + this.phonePhase[i]))) * phoneBright;
        PC[o] = PB[o] * f;
        PC[o + 1] = PB[o + 1] * f;
        PC[o + 2] = PB[o + 2] * f;
      }
      (this.phones.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

      // Near crowd matrices
      const A = this.crowdArr;
      const H = this.crowdHeadArr;
      const R = this.crowdArmArr;
      const jumpAmp = (0.35 + bass * 1.5) * jumpScale;
      const surge = stageSurge;
      const bangAmp = (0.30 + mid * 0.75) * bangScale;
      for (let i = 0; i < this.activeNearCount; i++) {
        const ph = this.crowdPhase[i];
        const jump = Math.max(0, Math.sin(t * 6.2 + ph * 0.7)) * jumpAmp;
        const bang = Math.sin(t * 9.4 + ph) * bangAmp * 0.45;
        const s = this.crowdScale[i];
        const cy = this.crowdYawC[i];
        const sy = this.crowdYawS[i];
        const cb = Math.cos(bang);
        const sb = Math.sin(bang);
        const o = i * 16;
        A[o] = cy * s;
        A[o + 1] = 0;
        A[o + 2] = -sy * s;
        A[o + 3] = 0;
        A[o + 4] = sy * sb * s;
        A[o + 5] = cb * s;
        A[o + 6] = cy * sb * s;
        A[o + 7] = 0;
        A[o + 8] = sy * cb * s;
        A[o + 9] = -sb * s;
        A[o + 10] = cy * cb * s;
        A[o + 11] = 0;
        A[o + 12] = this.crowdX[i];
        A[o + 13] = CROWD_BASE_Y + jump;
        A[o + 14] = this.crowdZ[i] + surge;
        A[o + 15] = 1;
        const up = stage >= 3 && this.crowdArmUp[i];
        for (let k = 0; k < 16; k++) {
          const val = A[o + k];
          H[o + k] = val;
          R[o + k] = up ? val : k === 15 ? 1 : 0;
        }
      }
      this.crowd.instanceMatrix.needsUpdate = true;
      this.crowdHeads.instanceMatrix.needsUpdate = true;
      this.crowdArms.instanceMatrix.needsUpdate = true;

      // Animate featured front-row Crowd Tier A individually (with Stage 4+ crowd-surfing!)
      for (let i = 0; i < this.activeTierACount; i++) {
        const rig = this.tierARigs[i];
        const ph = rig.phase;
        const isSurfer = stage >= 4 && i % 7 === 0;
        if (isSurfer) {
          // Lifted horizontally above the pit and drifting across the barricade
          rig.root.position.y = rig.baseY + 2.35 + Math.sin(t * 4.5 + ph) * 0.25;
          rig.root.rotation.z = Math.PI * 0.46 + Math.sin(t * 3.1 + ph) * 0.14;
          rig.head.rotation.x = 0.2;
          rig.arms[0].sh.rotation.x = -2.6;
          rig.arms[1].sh.rotation.x = -2.6;
        } else {
          rig.root.rotation.z = 0;
          const jump = Math.max(0, Math.sin(t * 6.2 + ph * 0.7)) * (0.28 + bass * 1.1) * jumpScale;
          rig.root.position.y = rig.baseY + jump;
          rig.head.rotation.x = Math.sin(t * 9.0 + ph) * (0.18 + mid * 0.45) * bangScale;
          const cheer = stage <= 1 ? -0.35 : -2.2 - Math.abs(Math.sin(t * 5.2 + ph)) * 0.45;
          rig.arms[0].sh.rotation.x = cheer;
          rig.arms[1].sh.rotation.x = cheer;
        }
      }
    }

    // Far crowd (throttled every 3rd frame)
    if (this.activeFarCount > 0 && ++this.farTick % 3 === 0) {
      const F = this.farArr;
      const FH = this.farHeadArr;
      const amp = 0.25 + bass * 0.9;
      for (let i = 0; i < this.activeFarCount; i++) {
        const y = CROWD_BASE_Y + Math.max(0, Math.sin(t * 6.2 + this.farPhase[i] * 0.7)) * amp;
        F[i * 16 + 13] = y;
        FH[i * 16 + 13] = y;
      }
      this.farCrowd.instanceMatrix.needsUpdate = true;
      this.farHeads.instanceMatrix.needsUpdate = true;
    }

    // Totems sway
    const TA = this.totemArr;
    const sway = 0.06 + mid * 0.14;
    for (let i = 0; i < this.totemX.length; i++) {
      const o = i * 16;
      const a = Math.sin(t * 1.6 + this.totemPhase[i]) * sway;
      const s = this.totemScale[i];
      const ca = Math.cos(a) * s;
      const sa = Math.sin(a) * s;
      TA[o] = ca;
      TA[o + 1] = sa;
      TA[o + 2] = 0;
      TA[o + 3] = 0;
      TA[o + 4] = -sa;
      TA[o + 5] = ca;
      TA[o + 6] = 0;
      TA[o + 7] = 0;
      TA[o + 8] = 0;
      TA[o + 9] = 0;
      TA[o + 10] = s;
      TA[o + 11] = 0;
      TA[o + 12] = this.totemX[i];
      TA[o + 13] = this.totemY[i];
      TA[o + 14] = this.totemZ[i];
      TA[o + 15] = 1;
    }
    this.totems.instanceMatrix.needsUpdate = true;
  }
}
