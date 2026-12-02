import * as THREE from 'three';
import { LANE_COLORS } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';
import { getSparkTexture } from '../render/utils';
import { FESTIVAL_VENUE_SPEC, type VenueSpec } from './venueSpec';

export class VenueFx {
  private readonly count = 700;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly base: Float32Array;
  private readonly drag: Float32Array;
  private readonly points: THREE.Points;
  private readonly boltLine: THREE.Line;
  private readonly boltMat: THREE.LineBasicMaterial;
  private readonly boltPts: Float32Array;
  private boltLife = 0;
  private overdrivePyroTimer = 0;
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

    // Overdrive Volt-Yellow lightning bolt from Kiki's guitar (-8.5, 0.5, -24.5) to sky
    this.boltPts = new Float32Array(12 * 3);
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(this.boltPts, 3));
    this.boltMat = new THREE.LineBasicMaterial({
      color: 0xffe600,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.boltLine = new THREE.Line(boltGeo, this.boltMat);
    this.boltLine.visible = false;
    this.boltLine.frustumCulled = false;
    scene.add(this.boltLine);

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
    // Jagged volt-yellow lightning bolt rising from Kiki's guitar up to the festival sky
    const startX = -8.5;
    const startY = 0.2;
    const startZ = -24.5;
    for (let i = 0; i < 12; i++) {
      const f = i / 11;
      const jitter = i === 0 || i === 11 ? 0 : (1 - Math.abs(f - 0.5)) * 2.2;
      this.boltPts[i * 3] = startX + (Math.random() - 0.5) * jitter;
      this.boltPts[i * 3 + 1] = startY + f * 24;
      this.boltPts[i * 3 + 2] = startZ + (Math.random() - 0.5) * jitter;
    }
    (this.boltLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.boltLife = 0.36;
    this.boltLine.visible = true;
    this.boltMat.opacity = 1;
    // Volt sparks bursting at Kiki's guitar tip
    this.spawn(45, startX, startY + 0.6, startZ, 1.4, 9.5, 0.75, 1.0, 0.90, 0.08, 1.3);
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

    if (this.boltLife > 0) {
      this.boltLife = Math.max(0, this.boltLife - dt);
      this.boltMat.opacity = Math.min(1, this.boltLife / 0.36);
      if (this.boltLife <= 0) this.boltLine.visible = false;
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
      V[o + 1] = V[o + 1] * drag - 9.0 * dt;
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
