import * as THREE from 'three';
import { LANE_COLORS } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';
import { getSparkTexture } from '../render/utils';
import { FESTIVAL_VENUE_SPEC, type VenueSpec } from './venueSpec';

export class VenueFx {
  private readonly count = 780;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly base: Float32Array;
  private readonly drag: Float32Array;
  private readonly points: THREE.Points;

  // Multi-branch 3D Overdrive Lightning (main trunk + 2 fork branches + calibrated flash light)
  private readonly boltLines: THREE.Line[] = [];
  private readonly boltMats: THREE.LineBasicMaterial[] = [];
  private readonly boltPts: Float32Array[] = [];
  private readonly boltFlashLight: THREE.PointLight;
  private boltLife = 0;
  private overdrivePyroTimer = 0;
  private emberTimer = 0;
  private alive = false;

  constructor(
    scene: THREE.Scene,
    bus: EventBus,
    private readonly spec: VenueSpec = FESTIVAL_VENUE_SPEC,
  ) {
    const N = this.count;
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.base = new Float32Array(N * 3);
    this.drag = new Float32Array(N);
    for (let i = 0; i < N; i++) this.pos[i * 3 + 1] = -9999;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        size: 0.42,
        sizeAttenuation: true,
        vertexColors: true,
        map: getSparkTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);

    // 3-branch Overdrive Volt-Yellow/Cyan lightning assembly rising from Kiki's guitar
    const branchSizes = [14, 7, 7];
    const branchColors = [0xffe600, 0xfff49a, 0x19e3ff];
    for (let b = 0; b < branchSizes.length; b++) {
      const pts = new Float32Array(branchSizes[b] * 3);
      const boltGeo = new THREE.BufferGeometry();
      boltGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({
        color: branchColors[b],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(boltGeo, mat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.boltPts.push(pts);
      this.boltMats.push(mat);
      this.boltLines.push(line);
    }

    this.boltFlashLight = new THREE.PointLight(0xffe600, 0, 38, 1.5);
    this.boltFlashLight.position.set(-8.5, 4.5, -24.5);
    scene.add(this.boltFlashLight);

    bus.on('fx:pyro', () => this.pyro());
    bus.on('fx:confetti', () => this.confetti());
    bus.on('fx:lightning', () => this.lightningBolt());
    bus.on('fx:ampBlown', () => this.ampBlown());
  }

  private spawn(
    count: number,
    x: number,
    y: number,
    z: number,
    spread: number,
    up: number,
    life: number,
    r: number,
    g: number,
    b: number,
    drag: number,
  ): void {
    let rem = count;
    for (let i = 0; i < this.count && rem > 0; i++) {
      if (this.life[i] > 0) continue;
      const o = i * 3;
      this.life[i] = life * (0.7 + Math.random() * 0.6);
      this.drag[i] = drag;
      this.pos[o] = x + (Math.random() - 0.5) * spread;
      this.pos[o + 1] = y;
      this.pos[o + 2] = z + (Math.random() - 0.5) * spread;
      this.vel[o] = (Math.random() - 0.5) * spread * 2.2;
      this.vel[o + 1] = up * (0.6 + Math.random() * 0.7);
      this.vel[o + 2] = (Math.random() - 0.5) * spread * 2.2;
      this.base[o] = r;
      this.base[o + 1] = g;
      this.base[o + 2] = b;
      rem--;
    }
    this.alive = true;
  }

  pyro(): void {
    const perNozzle = Math.max(24, Math.floor(140 / Math.max(1, this.spec.pyroNozzles.length)));
    for (const [x, y, z] of this.spec.pyroNozzles) {
      this.spawn(perNozzle, x, y, z, 0.55, 17, 1.05, 1.0, 0.45, 0.08, 1.1);
    }
  }

  confetti(): void {
    for (const [cx, cy, cz] of this.spec.confettiCannons) {
      for (let k = 0; k < 3; k++) {
        const c = LANE_COLORS[(k * 2) % 5];
        this.spawn(
          45,
          cx,
          cy,
          cz,
          2.6,
          16,
          3.8,
          ((c >> 16) & 255) / 255,
          ((c >> 8) & 255) / 255,
          (c & 255) / 255,
          0.42,
        );
      }
    }
    for (let k = 0; k < 4; k++) {
      const c = LANE_COLORS[k % 5];
      this.spawn(
        60,
        (Math.random() - 0.5) * 26,
        15,
        -24 + Math.random() * 10,
        6,
        3,
        4.2,
        ((c >> 16) & 255) / 255,
        ((c >> 8) & 255) / 255,
        (c & 255) / 255,
        0.35,
      );
    }
  }

  lightningBolt(): void {
    // Multi-branch 3D Volt-Yellow lightning bolt rising from Kiki's guitar up to the festival sky
    const startX = -8.5;
    const startY = 0.2;
    const startZ = -24.5;
    const trunk = this.boltPts[0];
    const trunkCount = trunk.length / 3;
    for (let i = 0; i < trunkCount; i++) {
      const f = i / (trunkCount - 1);
      const jitter = i === 0 || i === trunkCount - 1 ? 0 : (1 - Math.abs(f - 0.5)) * 2.5;
      trunk[i * 3] = startX + (Math.random() - 0.5) * jitter;
      trunk[i * 3 + 1] = startY + f * 24;
      trunk[i * 3 + 2] = startZ + (Math.random() - 0.5) * jitter;
    }

    // Two forked side branches splitting from mid-trunk
    const forkIndices = [4, 8];
    const forkDirs = [-1, 1];
    for (let b = 0; b < 2; b++) {
      const pts = this.boltPts[b + 1];
      const fi = forkIndices[b];
      const ox = trunk[fi * 3];
      const oy = trunk[fi * 3 + 1];
      const oz = trunk[fi * 3 + 2];
      const count = pts.length / 3;
      for (let k = 0; k < count; k++) {
        const f = k / (count - 1);
        pts[k * 3] = ox + forkDirs[b] * f * 5.2 + (k > 0 ? (Math.random() - 0.5) * 1.1 : 0);
        pts[k * 3 + 1] = oy + f * 7.4;
        pts[k * 3 + 2] = oz + (k > 0 ? (Math.random() - 0.5) * 1.4 : 0);
      }
    }

    for (let b = 0; b < this.boltLines.length; b++) {
      (this.boltLines[b].geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      this.boltLines[b].visible = true;
      this.boltMats[b].opacity = b === 0 ? 1 : 0.85;
    }
    this.boltLife = 0.40;
    this.boltFlashLight.intensity = 7.5;

    // Volt sparks bursting at Kiki's guitar tip
    this.spawn(52, startX, startY + 0.6, startZ, 1.6, 10.5, 0.82, 1.0, 0.90, 0.08, 1.25);
  }

  ampBlown(): void {
    // Smoke + orange fuse sparks bursting from left & right amp stacks (no full-screen flash)
    for (const sx of [-1, 1]) {
      this.spawn(60, sx * 13.5, 0.8, -32.0, 2.2, 8.5, 1.4, 1.0, 0.34, 0.08, 1.4);
      this.spawn(45, sx * 13.5, 1.2, -32.0, 2.8, 5.2, 2.1, 0.32, 0.30, 0.36, 0.7);
    }
  }

  update(dt: number, store?: GameState): void {
    // Periodic stage pyro blasts during Overdrive (respecting reduceFlashing cadence)
    if (store?.phase === 'play' && store.overdrive) {
      this.overdrivePyroTimer += dt;
      const interval = store.reduceFlashing ? 2.6 : 1.35;
      if (this.overdrivePyroTimer >= interval) {
        this.overdrivePyroTimer = 0;
        this.pyro();
      }
    } else {
      this.overdrivePyroTimer = 0;
    }

    // Subtle rising concert embers when dial is Hot (>= 7) or Overdrive
    if (store?.phase === 'play' && (store.dial >= 7 || store.overdrive)) {
      this.emberTimer += dt;
      const cadence = store.overdrive ? 0.14 : 0.28;
      if (this.emberTimer >= cadence) {
        this.emberTimer = 0;
        const ex = (Math.random() - 0.5) * 26;
        const isVolt = store.overdrive && Math.random() < 0.45;
        this.spawn(
          2,
          ex,
          -1.8,
          -20 - Math.random() * 14,
          1.4,
          6.8,
          1.9,
          1.0,
          isVolt ? 0.88 : 0.42,
          isVolt ? 0.12 : 0.08,
          0.35,
        );
      }
    }

    if (this.boltLife > 0) {
      this.boltLife = Math.max(0, this.boltLife - dt);
      const frac = Math.min(1, this.boltLife / 0.40);
      for (let b = 0; b < this.boltLines.length; b++) {
        this.boltMats[b].opacity = frac * (b === 0 ? 1 : 0.82);
        if (this.boltLife <= 0) this.boltLines[b].visible = false;
      }
      this.boltFlashLight.intensity = store?.reduceFlashing ? 0 : frac * 7.5;
    }

    if (!this.alive) return;
    let liveCount = 0;
    const P = this.pos;
    const V = this.vel;
    const C = this.col;
    const B = this.base;
    const L = this.life;
    const D = this.drag;

    for (let i = 0; i < this.count; i++) {
      if (L[i] <= 0) continue;
      const o = i * 3;
      L[i] -= dt;
      if (L[i] <= 0) {
        L[i] = 0;
        P[o + 1] = -9999;
        C[o] = C[o + 1] = C[o + 2] = 0;
        continue;
      }
      liveCount++;
      const drag = 1 - D[i] * dt;
      V[o] *= drag;
      V[o + 2] *= drag;
      // Gentle negative gravity lift for light embers (low drag), real gravity for heavy sparks/pyro
      const grav = D[i] < 0.4 ? -1.4 : 9.0;
      V[o + 1] = V[o + 1] * drag - grav * dt;
      P[o] += V[o] * dt;
      P[o + 1] += V[o + 1] * dt;
      P[o + 2] += V[o + 2] * dt;
      const f = Math.min(1, L[i] * 1.6);
      C[o] = B[o] * f;
      C[o + 1] = B[o + 1] * f;
      C[o + 2] = B[o + 2] * f;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    if (!liveCount) this.alive = false;
  }
}
