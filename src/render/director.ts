import * as THREE from 'three';
import type { QualityTier } from '../core/config';
import type { GameState } from '../core/store';
import { isTierAtLeast } from '../venue/venueSpec';

export type ShotCat = 'wide' | 'band' | 'crowd' | 'air' | 'grounds';
type Pose6 = readonly [number, number, number, number, number, number];

interface ShotBase {
  n: string;
  k: ShotCat;
  fov: number;
  /** Dolly-zoom: fov lerps from `fov` to `fovB` across the move. */
  fovB?: number;
  d: readonly [number, number];
  /** Lowest quality tier whose props make this shot worth cutting to. */
  minTier?: QualityTier;
}

export interface LineShot extends ShotBase {
  a: Pose6;
  b: Pose6;
  /** Crane: extra metres of lift at mid-move, sin(π·e) profile. */
  arc?: number;
}

export interface OrbitShot extends ShotBase {
  /** Angles in degrees from +z around `c`; `y` is absolute world height. */
  orbit: { c: readonly [number, number, number]; r: number; a: readonly [number, number]; y: readonly [number, number] };
}

export type ShotDef = LineShot | OrbitShot;

export interface ShotPose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

export const SHOTS: readonly ShotDef[] = [
  { n: 'wide',    k: 'wide',    fov: 56, a: [  4.5,  6.5, 18.0, -2.2,  3.0, -30.0], b: [  2.5,  5.0, 12.5, -2.6,  2.2, -32.0], d: [5.0, 8.0] },
  { n: 'pit',     k: 'crowd',   fov: 68, a: [ -6.0, -4.6,  3.5,  1.8,  1.6, -26.0], b: [ -3.5, -4.0,  1.0,  3.4,  2.2, -28.0], d: [3.0, 5.0] },
  { n: 'crowd',   k: 'crowd',   fov: 64, a: [-17.0, -2.8,  9.0,  5.0, -4.4,  -1.0], b: [ 12.0, -2.2,  6.5, -6.0, -4.8,  -1.0], d: [4.0, 7.0] },
  { n: 'gtr',     k: 'band',    fov: 40, a: [ -2.0,  0.2,-13.0, -4.3, -1.5, -27.7], b: [ -3.2,  0.7,-14.6, -4.3, -1.5, -27.7], d: [3.0, 5.0] },
  { n: 'bass',    k: 'band',    fov: 40, a: [  2.0,  0.2,-13.0,  4.3, -1.5, -27.7], b: [  3.2,  0.7,-14.6,  4.3, -1.5, -27.7], d: [3.0, 5.0] },
  { n: 'drums',   k: 'band',    fov: 46, a: [  5.5,  3.2,-24.0,  5.8, -0.2, -40.5], b: [  4.2,  2.6,-26.0,  5.8, -0.2, -40.5], d: [3.0, 6.0] },
  { n: 'singer',  k: 'band',    fov: 36, a: [  4.2,  0.6,-13.5,  2.9, -0.9, -22.7], b: [  3.2,  1.0,-15.2,  2.9, -0.9, -22.7], d: [3.0, 5.0] },
  { n: 'crane',   k: 'air',     fov: 60, a: [ -5.0, 14.5,  7.0,  2.6,  1.0, -32.0], b: [ -3.0,  6.8, 11.0,  2.4,  2.2, -30.0], d: [5.0, 8.0] },
  { n: 'back',    k: 'band',    fov: 48, a: [ 18.0,  2.2,-11.0, -6.0,  0.0, -30.0], b: [ 13.0,  1.0, -9.0, -4.0, -0.5, -28.0], d: [4.0, 6.0] },
  { n: 'reverse', k: 'crowd',   fov: 62, a: [ -3.0, -1.0,-17.5,  2.0, -3.0,  30.0], b: [  3.0, -0.4,-19.0, -2.0, -2.4,  36.0], d: [4.0, 6.5] },
  { n: 'skyline', k: 'grounds', fov: 50, a: [  0.0,  9.0,-22.0, 14.0,  2.0,  70.0], b: [  6.0, 11.0,-24.0, 22.0,  4.0,  80.0], d: [4.0, 6.0] },
  { n: 'drone',   k: 'air',     fov: 55, a: [  0.0, 22.0, 60.0,  0.0, -2.0, -25.0], b: [  0.0, 16.0, 30.0,  0.0, -1.0, -28.0], d: [5.0, 8.0] },
  { n: 'rise',    k: 'air',     fov: 58, a: [ -8.0, -4.4, 40.0,  0.0, -1.0, -26.0], b: [  6.0,  4.0, 34.0,  0.0,  0.0, -28.0], arc: 6, d: [5.0, 8.0] },
  { n: 'circle',  k: 'wide',    fov: 52, orbit: { c: [0, -2, -24], r: 46, a: [-28, 28], y: [9, 12] }, d: [6.0, 9.0] },
  { n: 'sweep',   k: 'crowd',   fov: 66, a: [-14.0, -3.4, 22.0,  2.0, -2.4, -24.0], b: [ 14.0, -3.4, 20.0, -2.0, -2.4, -24.0], d: [4.0, 7.0] },
  { n: 'foh',     k: 'crowd',   fov: 44, a: [ 11.0,  3.2, 41.0,  2.0, -1.5, -26.0], b: [ 10.0,  2.6, 39.0,  1.0, -1.2, -26.0], d: [4.0, 6.0] },
  { n: 'halo',    k: 'band',    fov: 38, orbit: { c: [0.3, -0.6, -21.5], r: 7, a: [-35, 35], y: [-0.2, 0.6] }, d: [4.0, 6.0] },
  { n: 'vertigo', k: 'band',    fov: 24, fovB: 48, a: [  2.4,  1.6,-18.5,  0.0,  0.4, -37.5], b: [  1.8,  1.0,-28.5,  0.0,  0.4, -37.5], d: [3.0, 5.0] },
  { n: 'wings',   k: 'band',    fov: 44, a: [ 19.5,  5.5,-31.5, -6.0, -0.8, -27.0], b: [ 18.5,  5.0,-29.5, -8.0, -0.8, -25.0], d: [4.0, 6.0] },
  { n: 'food',    k: 'grounds', fov: 48, a: [-40.5, -1.0, 40.0, 10.0, -2.5, -24.0], b: [-40.5, -0.6, 35.0, 12.0, -2.2, -26.0], minTier: 'medium', d: [4.0, 7.0] },
  { n: 'wheel',   k: 'grounds', fov: 60, a: [ 46.0, -5.0, 38.0, 72.0,  6.0,  58.0], b: [ 52.0, -3.0, 42.0, 74.0,  7.0,  58.0], arc: 3, d: [4.0, 6.0] },
];

const DEG = Math.PI / 180;

/** Handheld sway/shake multiplier: crowd shots feel hand-held, air/wide/grounds glide like a drone. */
const SWAY: Record<ShotCat, number> = { crowd: 1.6, band: 1, wide: 0.4, air: 0.4, grounds: 0.4 };

/** Pure camera pose of shot `s` at eased progress `e` (reverse plays b → a). */
export function shotPose(s: ShotDef, e: number, reverse: boolean, out: ShotPose): ShotPose {
  const t = reverse ? 1 - e : e;
  out.fov = s.fov + ((s.fovB ?? s.fov) - s.fov) * t;
  if ('orbit' in s) {
    const o = s.orbit;
    const th = (o.a[0] + (o.a[1] - o.a[0]) * t) * DEG;
    out.pos.set(o.c[0] + o.r * Math.sin(th), o.y[0] + (o.y[1] - o.y[0]) * t, o.c[2] + o.r * Math.cos(th));
    out.look.set(o.c[0], o.c[1], o.c[2]);
    return out;
  }
  const { a, b } = s;
  out.pos.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (s.arc ?? 0) * Math.sin(Math.PI * t), a[2] + (b[2] - a[2]) * t);
  out.look.set(a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t, a[5] + (b[5] - a[5]) * t);
  return out;
}

const SHOT_FOCUS: Record<string, readonly [number, number, number]> = {
  gtr:     [-9, -1, -25],
  bass:    [ 9, -1, -25],
  singer:  [0.3, -1, -21.5],
  drums:   [0, 0.4, -37.5],
  reverse: [0, -4, 10],
  halo:    [0.3, -1, -21.5],
  vertigo: [0, 0.4, -37.5],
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
  private rev = false;
  private tier: QualityTier = 'low';
  private readonly look = new THREE.Vector3();
  private pendingRole: string | null = null;
  private pendingDur = 0;
  private locked = -1;
  readonly focus = new THREE.Vector3(0, -1, -26);
  /** Pure shot pose of the last frame, before sway and shake. */
  readonly pose: ShotPose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 };

  get shotName(): string | null {
    return this.i >= 0 ? SHOTS[this.i].n : null;
  }

  get reversed(): boolean {
    return this.rev;
  }

  /** Queue a synced hero camera cut for a band member performing an explosive signature move. */
  spotlightRole(role: 'gtr' | 'singer' | 'bass' | 'drums', durationSec = 2.8): void {
    this.pendingRole = role;
    this.pendingDur = durationSec;
  }

  /** Pin the camera on one named shot in every phase, replaying its move (verification aid for `?shot=`); null releases it. */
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
      const ok = (x: number): boolean => isTierAtLeast(this.tier, SHOTS[x].minTier ?? 'low');
      const prev = this.i >= 0 ? SHOTS[this.i].k : null;
      const fresh = (x: number): boolean => SHOTS[x].k !== prev;
      this.bag = this.bag.filter(ok);
      let j = this.bag.findIndex(fresh);
      if (j < 0) {
        // only same-category shots left: queue a new shuffled round behind them
        const round = SHOTS.map((_, k) => k).filter(ok);
        for (let k = round.length - 1; k > 0; k--) {
          const r = (Math.random() * (k + 1)) | 0;
          [round[k], round[r]] = [round[r], round[k]];
        }
        this.bag.push(...round);
        j = this.bag.findIndex(fresh);
      }
      this.i = this.bag.splice(Math.max(0, j), 1)[0];
    }
    this.rev = force === undefined && Math.random() < 0.5;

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
    this.tier = store.quality.tier;
    if (this.locked >= 0) {
      if (this.i !== this.locked || this.left <= 0) this.next(camera, this.locked);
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
    if (this.locked < 0 && this.left <= 0) {
      if (store.strobe > 0.5 || this.grace <= 0) this.next(camera);
      else this.grace -= dt;
    }

    const k = Math.min(1, this.t / this.dur);
    const p = shotPose(SHOTS[this.i], k * k * (3 - 2 * k), this.rev, this.pose);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    const hand = SWAY[SHOTS[this.i].k];
    const sh = store.reduceShake ? 0 : (store.phase === 'play' ? store.bassLevel : 0.18) * 0.14 * hand;
    const swayAmt = store.reduceShake ? 0.03 : hand;
    camera.position.set(
      p.pos.x + Math.sin(this.t * 1.7) * 0.14 * swayAmt + Math.sin(this.t * 12.3) * sh,
      p.pos.y + Math.cos(this.t * 1.3) * 0.10 * swayAmt + Math.cos(this.t * 10.7) * sh,
      p.pos.z,
    );
    this.look.set(p.look.x, p.look.y + Math.sin(this.t * 0.9) * 0.12, p.look.z);
    camera.lookAt(this.look);
  }
}
