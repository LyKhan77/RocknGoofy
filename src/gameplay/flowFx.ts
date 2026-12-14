import * as THREE from 'three';
import type { QualityTier } from '../core/config';
import { LANE_W } from '../core/config';
import { FLOW_ELEMENTS, type FlowStep } from '../core/flowElements';
import { createRng } from '../core/rng';
import { MIN_FLASH_INTERVAL_SEC } from './dial';

/** Highway-local extents: strike line at z = 0, notes spawn ~34 units up the deck. */
const NEAR_Z = 1;
const FAR_Z = -30;
const RAIL_X = LANE_W * 2.5 + 0.15;
const FLAMES_PER_RAIL = 18;
const RINGS = 5;
const CRACKS = 7;
const BOLT_SEGS = 16;
const BOLT_LINES = 4;

type Layer = 'flames' | 'seams' | 'rings' | 'bolts';

/** Which overlays each relay step shows, and which one survives on the low tier. */
const LAYERS: Record<FlowStep, { all: Layer[]; low: Layer }> = {
  1: { all: ['flames'], low: 'flames' },
  2: { all: ['seams'], low: 'seams' },
  3: { all: ['rings'], low: 'rings' },
  4: { all: ['bolts'], low: 'bolts' },
  5: { all: ['flames', 'seams', 'rings', 'bolts'], low: 'rings' },
};

/** For the Full Band Peak every layer keeps its own element colour. */
const LAYER_STEP: Record<Layer, FlowStep> = { flames: 1, seams: 2, rings: 3, bolts: 4 };

/** Flat quads (two triangles per segment) along each polyline, written into out when given. */
function ribbonPositions(points: THREE.Vector3[][], width: number, out?: Float32Array): Float32Array {
  const segs = points.reduce((n, l) => n + l.length - 1, 0);
  const pos = out ?? new Float32Array(segs * 18);
  let w = 0;
  const push = (...v: number[]) => {
    for (const x of v) pos[w++] = x;
  };
  for (const line of points) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      const dx = b.z - a.z;
      const dz = -(b.x - a.x);
      const len = Math.hypot(dx, dz) || 1;
      const ox = (dx / len) * width * 0.5;
      const oz = (dz / len) * width * 0.5;
      push(a.x - ox, a.y, a.z - oz, a.x + ox, a.y, a.z + oz, b.x + ox, b.y, b.z + oz);
      push(a.x - ox, a.y, a.z - oz, b.x + ox, b.y, b.z + oz, b.x - ox, b.y, b.z - oz);
    }
  }
  return pos;
}

function ribbon(points: THREE.Vector3[][], width: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(ribbonPositions(points, width), 3));
  return g;
}

/**
 * Adrenaline Flow overlays on the note highway: rail flames (BLAZE), lava seams (QUAKE), sweeping sound
 * rings (SIREN) and lane-divider bolts (VOLT); the Full Band Peak shows all four. Everything is built once;
 * update() only rewrites existing buffers. Four layers = at most four draw calls.
 */
export class FlowFx {
  private readonly root = new THREE.Group();
  private readonly flames: THREE.InstancedMesh;
  private readonly seams: THREE.Mesh;
  private readonly rings: THREE.InstancedMesh;
  private readonly bolts: THREE.Mesh;
  private readonly boltBase: THREE.Vector3[][] = [];
  private readonly boltLive: THREE.Vector3[][] = [];
  private readonly boltPos: Float32Array;
  private readonly mats: Record<Layer, THREE.MeshBasicMaterial>;
  private readonly rng = createRng(0x5eed);
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();
  private step: FlowStep | null = null;
  private tier: QualityTier = 'high';
  private calm = false;
  private nextJitter = 0;

  constructor(parent: THREE.Object3D) {
    this.root.name = 'FlowFx';
    parent.add(this.root);
    const mat = (opacity: number) =>
      new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true });
    this.mats = { flames: mat(0.85), seams: mat(0.7), rings: mat(0.55), bolts: mat(0.9) };

    const flameGeo = new THREE.ConeGeometry(0.16, 1, 5);
    flameGeo.translate(0, 0.5, 0);
    this.flames = new THREE.InstancedMesh(flameGeo, this.mats.flames, FLAMES_PER_RAIL * 2);
    this.flames.frustumCulled = false;

    const rng = createRng(0xc0ffee);
    const cracks: THREE.Vector3[][] = [];
    for (let c = 0; c < CRACKS; c++) {
      let x = -RAIL_X + ((c + 0.5) / CRACKS) * RAIL_X * 2;
      const line: THREE.Vector3[] = [];
      for (let z = NEAR_Z; z >= FAR_Z; z -= 1.6 + rng() * 1.4) {
        x = Math.max(-RAIL_X + 0.2, Math.min(RAIL_X - 0.2, x + (rng() - 0.5) * 0.9));
        line.push(new THREE.Vector3(x, 0.04, z));
      }
      cracks.push(line);
    }
    this.seams = new THREE.Mesh(ribbon(cracks, 0.09), this.mats.seams);

    const ringGeo = new THREE.RingGeometry(0.92, 1, 40);
    ringGeo.rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(ringGeo, this.mats.rings, RINGS);
    this.rings.frustumCulled = false;

    for (let l = 0; l < BOLT_LINES; l++) {
      const x = -LANE_W * 1.5 + l * LANE_W;
      const line: THREE.Vector3[] = [];
      for (let i = 0; i <= BOLT_SEGS; i++) line.push(new THREE.Vector3(x, 0.06, NEAR_Z - 1 + ((FAR_Z - NEAR_Z + 1) * i) / BOLT_SEGS));
      this.boltBase.push(line);
      this.boltLive.push(line.map((p) => p.clone()));
    }
    const boltGeo = ribbon(this.boltBase, 0.07);
    this.boltPos = boltGeo.getAttribute('position').array as Float32Array;
    this.bolts = new THREE.Mesh(boltGeo, this.mats.bolts);
    this.bolts.frustumCulled = false;

    this.root.add(this.flames, this.seams, this.rings, this.bolts);
    this.jitterBolts();
    this.apply();
  }

  setElement(step: FlowStep | null): void {
    this.step = step;
    this.apply();
  }

  setQuality(tier: QualityTier): void {
    if (tier === this.tier) return;
    this.tier = tier;
    this.apply();
  }

  setReduceFlashing(on: boolean): void {
    this.calm = on;
  }

  /** t: song/clock seconds, beat: 0..1 phase inside the current beat. */
  update(t: number, _dt: number, beat: number): void {
    if (this.step === null) return;
    if (this.flames.visible) {
      for (let i = 0; i < FLAMES_PER_RAIL * 2; i++) {
        const side = i < FLAMES_PER_RAIL ? -1 : 1;
        const k = i % FLAMES_PER_RAIL;
        const z = NEAR_Z + ((FAR_Z - NEAR_Z) * k) / (FLAMES_PER_RAIL - 1);
        const h = this.calm ? 0.8 : 0.55 + 0.55 * Math.abs(Math.sin(t * 11 + i * 1.7));
        const near = 1 - k / FLAMES_PER_RAIL;
        this.v.set(side * RAIL_X, 0, z);
        this.sc.set(0.6 + near * 0.6, h * (0.6 + near * 0.8), 0.6 + near * 0.6);
        this.flames.setMatrixAt(i, this.m.compose(this.v, this.q.identity(), this.sc));
      }
      this.flames.instanceMatrix.needsUpdate = true;
    }
    if (this.seams.visible && !this.calm) this.mats.seams.opacity = 0.35 + 0.5 * (1 - beat);
    if (this.rings.visible) {
      for (let i = 0; i < RINGS; i++) {
        const phase = this.calm ? i / RINGS : (t * 0.35 + i / RINGS) % 1;
        const z = FAR_Z + (NEAR_Z - FAR_Z) * phase;
        const r = 1.2 + phase * (RAIL_X - 0.4);
        this.v.set(0, 0.05, z);
        this.sc.set(r, 1, r * 0.35);
        this.rings.setMatrixAt(i, this.m.compose(this.v, this.q.identity(), this.sc));
      }
      this.rings.instanceMatrix.needsUpdate = true;
    }
    if (this.bolts.visible && !this.calm && t >= this.nextJitter) {
      this.nextJitter = t + MIN_FLASH_INTERVAL_SEC; // bolt shape changes at most 3x per second
      this.jitterBolts();
    }
  }

  private jitterBolts(): void {
    this.boltBase.forEach((line, l) =>
      line.forEach((p, i) => this.boltLive[l][i].set(i === 0 ? p.x : p.x + (this.rng() - 0.5) * 0.45, p.y, p.z)),
    );
    ribbonPositions(this.boltLive, 0.07, this.boltPos);
    this.bolts.geometry.getAttribute('position').needsUpdate = true;
  }

  private apply(): void {
    const layers: Layer[] = this.step === null ? [] : this.tier === 'low' ? [LAYERS[this.step].low] : LAYERS[this.step].all;
    const meshes: Record<Layer, THREE.Object3D> = { flames: this.flames, seams: this.seams, rings: this.rings, bolts: this.bolts };
    for (const layer of Object.keys(meshes) as Layer[]) {
      meshes[layer].visible = layers.includes(layer);
      if (this.step !== null) this.mats[layer].color.set(FLOW_ELEMENTS[this.step === 5 ? LAYER_STEP[layer] : this.step].acc);
    }
    // Peak: only the left rail burns (the right rail belongs to the volt bolts)
    this.flames.count = this.step === 5 ? FLAMES_PER_RAIL : FLAMES_PER_RAIL * 2;
    this.root.visible = layers.length > 0;
  }
}
