import * as THREE from 'three';
import type { GameState } from '../core/store';

export interface ShotDef {
  n: string;
  fov: number;
  a: readonly [number, number, number, number, number, number];
  b: readonly [number, number, number, number, number, number];
  d: readonly [number, number];
}

export const SHOTS: readonly ShotDef[] = [
  { n: 'wide',    fov: 56, a: [  4.5,  6.5, 18.0, -2.2,  3.0, -30.0], b: [  2.5,  5.0, 12.5, -2.6,  2.2, -32.0], d: [5.0, 8.0] },
  { n: 'pit',     fov: 68, a: [ -6.0, -4.6,  3.5,  1.8,  1.6, -26.0], b: [ -3.5, -4.0,  1.0,  3.4,  2.2, -28.0], d: [3.0, 5.0] },
  { n: 'crowd',   fov: 64, a: [-17.0, -2.8,  9.0,  5.0, -4.4,  -1.0], b: [ 12.0, -2.2,  6.5, -6.0, -4.8,  -1.0], d: [4.0, 7.0] },
  { n: 'gtr',     fov: 40, a: [ -2.0,  0.2,-13.0, -4.3, -1.5, -27.7], b: [ -3.2,  0.7,-14.6, -4.3, -1.5, -27.7], d: [3.0, 5.0] },
  { n: 'bass',    fov: 40, a: [  2.0,  0.2,-13.0,  4.3, -1.5, -27.7], b: [  3.2,  0.7,-14.6,  4.3, -1.5, -27.7], d: [3.0, 5.0] },
  { n: 'drums',   fov: 46, a: [  5.5,  3.2,-24.0,  5.8, -0.2, -40.5], b: [  4.2,  2.6,-26.0,  5.8, -0.2, -40.5], d: [3.0, 6.0] },
  { n: 'singer',  fov: 36, a: [  4.2,  0.6,-13.5,  2.9, -0.9, -22.7], b: [  3.2,  1.0,-15.2,  2.9, -0.9, -22.7], d: [3.0, 5.0] },
  { n: 'crane',   fov: 60, a: [ -5.0, 14.5,  7.0,  2.6,  1.0, -32.0], b: [ -3.0,  6.8, 11.0,  2.4,  2.2, -30.0], d: [5.0, 8.0] },
  { n: 'back',    fov: 48, a: [ 18.0,  2.2,-11.0, -6.0,  0.0, -30.0], b: [ 13.0,  1.0, -9.0, -4.0, -0.5, -28.0], d: [4.0, 6.0] },
  { n: 'reverse', fov: 62, a: [ -3.0, -1.0,-17.5,  2.0, -3.0,  30.0], b: [  3.0, -0.4,-19.0, -2.0, -2.4,  36.0], d: [4.0, 6.5] },
  { n: 'skyline', fov: 50, a: [  0.0,  9.0,-22.0, 14.0,  2.0,  70.0], b: [  6.0, 11.0,-24.0, 22.0,  4.0,  80.0], d: [4.0, 6.0] },
];

const SHOT_FOCUS: Record<string, readonly [number, number, number]> = {
  gtr:     [-9, -1, -25],
  bass:    [ 9, -1, -25],
  singer:  [0.3, -1, -21.5],
  drums:   [0, 0.4, -37.5],
  reverse: [0, -4, 10],
};

/** Fixed menu framing (ui-redesign spec §7.2): truss, LED wall and lights in the top third, above the poster fence. */
export const MENU_SHOT: {
  fov: number;
  pos: readonly [number, number, number];
  look: readonly [number, number, number];
} = { fov: 50, pos: [0, 4.0, 70.0], look: [0, -16.0, -30.0] };

export class Director {
  private i = -1;
  private t = 0;
  private dur = 5;
  private left = 0;
  private grace = 0;
  private bag: number[] = [];
  private readonly look = new THREE.Vector3();
  private pendingRole: string | null = null;
  private pendingDur = 0;
  private locked = -1;
  readonly focus = new THREE.Vector3(0, -1, -26);

  /** Queue a synced hero camera cut for a band member performing an explosive signature move. */
  spotlightRole(role: 'gtr' | 'singer' | 'bass' | 'drums', durationSec = 2.8): void {
    this.pendingRole = role;
    this.pendingDur = durationSec;
  }

  /** Pin the camera on one named shot in every phase (verification aid for `?shot=`); null releases it. */
  lock(name: string | null): void {
    if (name === null) {
      this.locked = -1;
      this.i = -1;
      return;
    }
    const idx = SHOTS.findIndex((s) => s.n === name);
    if (idx >= 0) this.locked = idx;
  }

  next(camera: THREE.PerspectiveCamera, force?: number, customDur?: number): void {
    if (force !== undefined) {
      this.i = force;
    } else {
      if (!this.bag.length) {
        this.bag = SHOTS.map((_, k) => k);
        for (let k = this.bag.length - 1; k > 0; k--) {
          const j = (Math.random() * (k + 1)) | 0;
          const tmp = this.bag[k];
          this.bag[k] = this.bag[j];
          this.bag[j] = tmp;
        }
        if (this.bag[0] === this.i) {
          const first = this.bag.shift();
          if (first !== undefined) this.bag.push(first);
        }
      }
      this.i = this.bag.shift() ?? 0;
    }

    const s = SHOTS[this.i];
    this.dur = customDur ?? s.d[0] + Math.random() * (s.d[1] - s.d[0]);
    this.left = this.dur;
    this.grace = 1.5;
    this.t = 0;
    camera.fov = s.fov;
    camera.updateProjectionMatrix();
    const f = SHOT_FOCUS[s.n];
    this.focus.set(f ? f[0] : 0, f ? f[1] : -1, f ? f[2] : -26);
  }

  update(dt: number, camera: THREE.PerspectiveCamera, store: GameState): void {
    if (this.locked >= 0) {
      if (this.i !== this.locked) this.next(camera, this.locked, Infinity);
    } else if (store.phase === 'menu') {
      if (camera.fov !== MENU_SHOT.fov) {
        camera.fov = MENU_SHOT.fov;
        camera.updateProjectionMatrix();
      }
      camera.position.set(...MENU_SHOT.pos);
      camera.lookAt(...MENU_SHOT.look);
      this.i = -1; // leaving the menu cuts straight to a fresh shot (restores its fov)
      return;
    }
    if (this.pendingRole && store.phase === 'play' && this.locked < 0) {
      const idx = SHOTS.findIndex((s) => s.n === this.pendingRole);
      const dur = this.pendingDur;
      this.pendingRole = null;
      if (idx >= 0) this.next(camera, idx, dur);
    }
    if (this.i < 0) this.next(camera);
    this.t += dt;
    this.left -= dt;
    if (this.left <= 0) {
      if (store.strobe > 0.5 || this.grace <= 0) this.next(camera);
      else this.grace -= dt;
    }

    const s = SHOTS[this.i];
    const a = s.a;
    const b = s.b;
    const k = Math.min(1, this.t / this.dur);
    const e = k * k * (3 - 2 * k);
    const sh = store.reduceShake ? 0 : (store.phase === 'play' ? store.bassLevel : 0.18) * 0.14;
    const swayAmt = store.reduceShake ? 0.03 : 1;
    camera.position.set(
      a[0] + (b[0] - a[0]) * e + Math.sin(this.t * 1.7) * 0.14 * swayAmt + Math.sin(this.t * 12.3) * sh,
      a[1] + (b[1] - a[1]) * e + Math.cos(this.t * 1.3) * 0.10 * swayAmt + Math.cos(this.t * 10.7) * sh,
      a[2] + (b[2] - a[2]) * e,
    );
    this.look.set(
      a[3] + (b[3] - a[3]) * e,
      a[4] + (b[4] - a[4]) * e + Math.sin(this.t * 0.9) * 0.12,
      a[5] + (b[5] - a[5]) * e,
    );
    camera.lookAt(this.look);
  }
}
