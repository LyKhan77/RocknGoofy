import * as THREE from 'three';
import { LANE_COLORS } from '../core/config';
import type { EventBus } from '../core/eventBus';
import { getSparkTexture } from '../render/utils';

export class VenueFx {
  private readonly count = 700;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly base: Float32Array;
  private readonly drag: Float32Array;
  private readonly points: THREE.Points;
  private alive = false;

  constructor(scene: THREE.Scene, bus: EventBus) {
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

    bus.on('fx:pyro', () => this.pyro());
    bus.on('fx:confetti', () => this.confetti());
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
    for (const sx of [-1, 1]) {
      this.spawn(70, sx * 9.5, -2.2, -18.5, 0.5, 17, 1.0, 1.0, 0.42, 0.08, 1.1);
    }
  }

  confetti(): void {
    for (let k = 0; k < 6; k++) {
      const c = LANE_COLORS[k % 5];
      this.spawn(
        90,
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

  update(dt: number): void {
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
