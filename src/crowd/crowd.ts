import * as THREE from 'three';
import {
  ACCESSORY_IDS,
  ART_PALETTE_TINTS,
  BODY_TYPES,
  FACE_IDS,
  HAIR_STYLES,
  SKIN_PALETTE,
  type CharacterSpec,
} from '../characters/characterSpec';
import { buildCharacterRig, type CharacterRig } from '../characters/builder';
import { pickGarments } from '../characters/lineup';
import { C_BONE, C_CRIMSON, C_STEEL, type QualityProfile } from '../core/config';
import { createRng, pick } from '../core/rng';
import type { GameState } from '../core/store';
import { QUALITY_POOL_MAX } from '../quality/qualityProfile';
import { mergeParts } from '../render/utils';
import { crowdSlots } from '../venue/layout';
import { FESTIVAL_VENUE_SPEC, type VenueSpec } from '../venue/venueSpec';
import { buildCrowdBody, type CrowdLod } from './crowdBody';
import { createCrowdMaterial, CROWD_SCALE, type CrowdPivots } from './crowdMaterial';

const CROWD_BASE_Y = -6.4;
const MAX_TIER_A = 60;
const NEAR_SEED = 0x4e454152;
const FAR_SEED = 0x46415221;
const BOTTOMS = [0x1b2233, 0x121212, 0x2a2418, 0x1a1a24] as const;
const NO_PIVOTS: CrowdPivots = { shoulderL: [0, 0, 0], shoulderR: [0, 0, 0], neck: [0, 0, 0] };

/** Instances per body-type mesh when `n` people are active: person i goes to mesh i % 5, slot ⌊i / 5⌋. */
const countFor = (n: number, k: number, types = BODY_TYPES.length): number =>
  k < types ? Math.max(0, Math.floor((n - k + types - 1) / types)) : 0;
/** Low tier draws only the first 3 near body types (2 fewer draw calls; spec §6.10 Low budget). */
const LOW_NEAR_TYPES = 3;

export class CrowdSystem {
  private readonly tierAGroup = new THREE.Group();
  private readonly tierARigs: CharacterRig[] = [];
  private activeTierACount = 0;

  private readonly near: THREE.InstancedMesh[];
  private readonly far: THREE.InstancedMesh[];
  private nearTick = 0;
  private updateEvery: 1 | 2 | 3 = 1;

  private readonly totems: THREE.InstancedMesh;
  private readonly totemArr: Float32Array;
  private readonly totemX: Float32Array;
  private readonly totemY: Float32Array;
  private readonly totemZ: Float32Array;
  private readonly totemPhase: Float32Array;
  private readonly totemScale: Float32Array;

  constructor(scene: THREE.Scene, profile: QualityProfile, spec: VenueSpec = FESTIVAL_VENUE_SPEC) {
    this.near = this.buildPool(scene, spec, 'near', QUALITY_POOL_MAX.crowdInstanced, NEAR_SEED);
    this.far = this.buildPool(scene, spec, 'far', QUALITY_POOL_MAX.crowdFar, FAR_SEED);

    const T = new THREE.Matrix4();
    const col = new THREE.Color();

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

  /** One InstancedMesh per body type; static matrices, per-instance colours and animation phase. */
  private buildPool(scene: THREE.Scene, spec: VenueSpec, band: CrowdLod, max: number, seed: number): THREE.InstancedMesh[] {
    const { x, z } = crowdSlots(spec, max, seed, band);
    const rng = createRng(seed ^ 0x9e3779b9);
    const meshes = BODY_TYPES.map((type, k) => {
      const geo = buildCrowdBody(type, band);
      const cap = countFor(max, k);
      geo.setAttribute('aTop', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3));
      geo.setAttribute('aBottom', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3));
      geo.setAttribute('aSkin', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3));
      geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2));
      const pivots = (geo.userData.pivots as CrowdPivots | undefined) ?? NO_PIVOTS;
      const mesh = new THREE.InstancedMesh(geo, createCrowdMaterial(pivots, band), cap);
      mesh.name = `Crowd${band === 'near' ? 'Near' : 'Far'}_${type}`;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    });

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    for (let i = 0; i < max; i++) {
      const mesh = meshes[i % BODY_TYPES.length];
      const j = Math.floor(i / BODY_TYPES.length);
      q.setFromAxisAngle(up, Math.PI + (rng() - 0.5) * 0.9); // facing the stage (−z)
      s.setScalar(CROWD_SCALE * (0.92 + rng() * 0.16));
      mesh.setMatrixAt(j, m.compose(p.set(x[i], spec.layout.groundY, z[i]), q, s));
      const g = mesh.geometry;
      c.setHex(ART_PALETTE_TINTS[Math.floor(rng() * ART_PALETTE_TINTS.length)]).multiplyScalar(0.025 + rng() * 0.03); // linear: stage + IBL light is strong, neon tints must sit dim at night
      (g.getAttribute('aTop') as THREE.InstancedBufferAttribute).setXYZ(j, c.r, c.g, c.b);
      c.setHex(BOTTOMS[Math.floor(rng() * BOTTOMS.length)]).multiplyScalar(0.6);
      (g.getAttribute('aBottom') as THREE.InstancedBufferAttribute).setXYZ(j, c.r, c.g, c.b);
      c.setHex(SKIN_PALETTE[Math.floor(rng() * SKIN_PALETTE.length)]).multiplyScalar(0.12);
      (g.getAttribute('aSkin') as THREE.InstancedBufferAttribute).setXYZ(j, c.r, c.g, c.b);
      const r = rng();
      (g.getAttribute('aAnim') as THREE.InstancedBufferAttribute).setXY(j, rng() * Math.PI * 2, r < 0.66 ? 0 : r < 0.83 ? 1 : 2);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    return meshes;
  }

  private buildTierACrowd(scene: THREE.Scene): void {
    const rng = createRng(0x524f434b);
    for (let i = 0; i < MAX_TIER_A; i++) {
      const body = BODY_TYPES[i % BODY_TYPES.length];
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
        ...pickGarments(rng, 'crowd', new Set()),
        accessory: rng() < 0.35 ? pick(rng, ACCESSORY_IDS.slice(1)) : null,
      };
      const rig = buildCharacterRig(spec, { lod: 'low', garmentTier: 'toon' });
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

  applyQuality(profile: QualityProfile): void {
    this.activeTierACount = Math.min(MAX_TIER_A, profile.crowd.featured);
    for (let i = 0; i < this.tierARigs.length; i++) {
      this.tierARigs[i].root.visible = i < this.activeTierACount;
    }

    const nearN = Math.min(QUALITY_POOL_MAX.crowdInstanced, profile.crowd.instanced);
    const farN = Math.min(QUALITY_POOL_MAX.crowdFar, profile.crowd.far);
    const nearTypes = profile.tier === 'low' ? LOW_NEAR_TYPES : BODY_TYPES.length;
    this.near.forEach((mesh, k) => {
      mesh.count = countFor(nearN, k, nearTypes);
      mesh.visible = mesh.count > 0;
    });
    this.far.forEach((mesh, k) => {
      mesh.count = countFor(farN, k);
      mesh.visible = mesh.count > 0;
    });
    this.updateEvery = profile.crowd.updateEvery;
    this.nearTick = 0;
  }

  update(t: number, store: GameState): void {
    const bass = store.bassLevel;
    const mid = store.midLevel;
    const stage = store.phase === 'play' ? store.crowdStage : 3;
    const doNearStep = this.nearTick++ % this.updateEvery === 0;

    // 5-stage Crowd Energy Ladder (GDD §5.4):
    // 1 Bored -> 2 Nodding -> 3 Jumping + arms up -> 4 Crowd-Surf -> 5 Stage Invasion
    const jumpScale = stage === 1 ? 0.14 : stage === 2 ? 0.38 : stage === 3 ? 1.0 : stage === 4 ? 1.3 : 1.55;
    const bangScale = stage === 1 ? 0.2 : stage === 2 ? 0.75 : 1.1;
    const stageSurge = stage >= 5 ? -2.2 : stage === 4 ? -1.1 : -Math.min(1, store.combo / 40) * 1.0;

    // Silhouettes animate on the GPU: only uniforms change per frame
    for (const mesh of this.near) {
      const u = (mesh.material as THREE.Material).userData.uniforms;
      u.uTime.value = t;
      u.uJump.value = (0.35 + bass * 1.5) * jumpScale;
      u.uBang.value = (0.3 + mid * 0.75) * bangScale;
      u.uArmGate.value = stage >= 3 ? 1 : 0;
      u.uSurge.value = stageSurge;
    }
    for (const mesh of this.far) {
      const u = (mesh.material as THREE.Material).userData.uniforms;
      u.uTime.value = t;
      u.uJump.value = 0.25 + bass * 0.9;
    }

    if (doNearStep) {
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
