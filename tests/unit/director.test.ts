import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/core/store';
import { Director, MENU_SHOT, SHOTS, shotPose, type ShotDef, type ShotPose } from '../../src/render/director';

describe('director menu shot', () => {
  it('holds the fixed menu shot while the phase is menu', () => {
    const director = new Director();
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 400);
    const store = { phase: 'menu', reduceShake: false, strobe: 0, bassLevel: 0, quality: { tier: 'ultra' } } as unknown as GameState;
    director.update(0.016, cam, store);
    director.update(0.016, cam, store);
    const pos = cam.position.toArray();
    MENU_SHOT.pos.forEach((v, i) => expect(pos[i]).toBeCloseTo(v, 5));
    expect(cam.fov).toBe(MENU_SHOT.fov);
  });

  it('locks onto a named shot in any phase and never cuts away', () => {
    const director = new Director();
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 400);
    const store = { phase: 'menu', reduceShake: true, strobe: 0, bassLevel: 0, quality: { tier: 'ultra' } } as unknown as GameState;
    director.lock('crowd');
    director.update(0.016, cam, store);
    expect(cam.fov).toBe(64);
    for (let i = 0; i < 60; i++) director.update(0.5, cam, { ...store, phase: 'play' } as GameState);
    expect(cam.fov).toBe(64);
    director.lock(null);
    director.update(0.016, cam, store);
    expect(cam.fov).toBe(MENU_SHOT.fov);
  });

  it('exports the 21 shots', () => {
    const fresh = ['drone', 'rise', 'circle', 'sweep', 'foh', 'halo', 'vertigo', 'wings', 'food', 'wheel'];
    expect(SHOTS.map((s) => s.n)).toEqual(['wide', 'pit', 'crowd', 'gtr', 'bass', 'drums', 'singer', 'crane', 'back', 'reverse', 'skyline', ...fresh]);
    expect(new Set(SHOTS.map((s) => s.n)).size).toBe(SHOTS.length);
    SHOTS.forEach((s) => expect(s.n).toMatch(/^[a-z]+$/));
    const by = (n: string): ShotDef => SHOTS.find((s) => s.n === n)!;
    expect(fresh.map((n) => by(n).k)).toEqual(['air', 'air', 'wide', 'crowd', 'crowd', 'band', 'band', 'band', 'grounds', 'grounds']);
    expect(by('food').minTier).toBe('medium');
    expect('orbit' in by('circle') && 'orbit' in by('halo')).toBe(true);
    for (const n of ['rise', 'wheel']) expect((by(n) as { arc?: number }).arc ?? 0, n).toBeGreaterThan(0);
    expect(by('vertigo').fovB).toBeDefined();
  });

  it('does not leak the dolly-zoom fov', () => {
    const director = new Director();
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 400);
    const store = { phase: 'play', reduceShake: true, strobe: 0, bassLevel: 0, quality: { tier: 'ultra' } } as unknown as GameState;
    director.lock('vertigo');
    let widest = 0;
    for (let i = 0; i < 40; i++) {
      director.update(0.1, cam, store);
      widest = Math.max(widest, cam.fov);
    }
    expect(director.shotName).toBe('vertigo');
    expect(widest).toBeGreaterThan(30);
    director.lock('wide');
    director.update(0.016, cam, store);
    expect(cam.fov).toBe(56);
    director.lock(null);
    director.update(0.016, cam, { ...store, phase: 'menu' } as GameState);
    expect(cam.fov).toBe(MENU_SHOT.fov);
  });
});

const fresh = (): ShotPose => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 });
const LINE: ShotDef = { n: 'line', k: 'wide', fov: 40, a: [0, 0, 0, 0, 0, -10], b: [10, 2, 0, 0, 0, -10], d: [1, 1] };
const CRANE: ShotDef = { ...LINE, n: 'crane', arc: 4 };
const ORBIT: ShotDef = { n: 'orbit', k: 'band', fov: 40, orbit: { c: [0, 1, 0], r: 5, a: [-90, 90], y: [2, 4] }, d: [1, 1] };
const DOLLY: ShotDef = { ...LINE, n: 'dolly', fovB: 60 };

describe('shotPose', () => {
  it('lerps a line shot', () => {
    const p = shotPose(LINE, 0.5, false, fresh());
    expect(p.pos.toArray()).toEqual([5, 1, 0]);
    expect(p.look.toArray()).toEqual([0, 0, -10]);
    expect(p.fov).toBe(40);
  });

  it('lifts a crane shot by arc at mid-move only', () => {
    expect(shotPose(CRANE, 0.5, false, fresh()).pos.y).toBeCloseTo(5, 6);
    expect(shotPose(CRANE, 0, false, fresh()).pos.y).toBeCloseTo(0, 6);
    expect(shotPose(CRANE, 1, false, fresh()).pos.y).toBeCloseTo(2, 6);
  });

  it('keeps an orbit shot on its radius, looking at the centre', () => {
    for (const e of [0, 0.3, 1]) {
      const p = shotPose(ORBIT, e, false, fresh());
      expect(Math.hypot(p.pos.x, p.pos.z)).toBeCloseTo(5, 6);
      expect(p.look.toArray()).toEqual([0, 1, 0]);
    }
    expect(shotPose(ORBIT, 0.5, false, fresh()).pos.y).toBeCloseTo(3, 6);
    const start = shotPose(ORBIT, 0, false, fresh()).pos;
    expect(start.x).toBeCloseTo(-5, 6);
    expect(start.y).toBeCloseTo(2, 6);
    expect(start.z).toBeCloseTo(0, 6);
  });

  it('lerps fov to fovB for a dolly-zoom', () => {
    expect(shotPose(DOLLY, 0.25, false, fresh()).fov).toBeCloseTo(45, 6);
  });

  it('plays reversed as e -> 1 - e', () => {
    for (const s of [LINE, CRANE, ORBIT, DOLLY]) {
      const r = shotPose(s, 0.2, true, fresh());
      const f = shotPose(s, 0.8, false, fresh());
      expect(r.pos.distanceTo(f.pos)).toBeCloseTo(0, 6);
      expect(r.look.distanceTo(f.look)).toBeCloseTo(0, 6);
      expect(r.fov).toBeCloseTo(f.fov, 6);
    }
  });

  it('matches the old a -> b lerp for every line shot', () => {
    for (const s of SHOTS) {
      if (!('a' in s) || s.arc) continue;
      const p = shotPose(s, 0.37, false, fresh());
      const lerp = (i: number): number => s.a[i] + (s.b[i] - s.a[i]) * 0.37;
      p.pos.toArray().forEach((v, i) => expect(v, s.n).toBeCloseTo(lerp(i), 9));
      p.look.toArray().forEach((v, i) => expect(v, s.n).toBeCloseTo(lerp(i + 3), 9));
    }
  });

  it('replays a locked shot from its start', () => {
    const director = new Director();
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 400);
    const store = { phase: 'play', reduceShake: true, strobe: 0, bassLevel: 0, quality: { tier: 'ultra' } } as unknown as GameState;
    director.lock('crane');
    director.update(0.1, cam, store);
    const start = director.pose.pos.clone();
    let far = 0;
    let back = Infinity;
    for (let i = 1; i < 200; i++) {
      director.update(0.1, cam, store);
      const d = director.pose.pos.distanceTo(start);
      far = Math.max(far, d);
      if (i * 0.1 > 8.5) back = Math.min(back, d);
    }
    expect(far).toBeGreaterThan(2);
    expect(back).toBeLessThan(0.5);
  });
});

describe('director variety', () => {
  const cam = (): THREE.PerspectiveCamera => new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 400);
  const play = (tier: string, reduceShake = false): GameState =>
    ({ phase: 'play', reduceShake, strobe: 0, bassLevel: 0, quality: { tier } }) as unknown as GameState;
  const cat = (n: string | null): string | undefined => SHOTS.find((s) => s.n === n)?.k;
  const cuts = (tier: string, n: number): { names: string[]; revs: boolean[]; bagMax: number } => {
    const director = new Director();
    const c = cam();
    director.update(0.016, c, play(tier));
    const names: string[] = [];
    const revs: boolean[] = [];
    let bagMax = 0;
    for (let i = 0; i < n; i++) {
      director.next(c);
      names.push(director.shotName ?? '');
      revs.push(director.reversed);
      bagMax = Math.max(bagMax, (director as unknown as { bag: number[] }).bag.length);
    }
    return { names, revs, bagMax };
  };

  it('never cuts to the same category twice, shows every shot and reverses about half', () => {
    const { names, revs } = cuts('ultra', 1000);
    for (let i = 1; i < names.length; i++) expect(cat(names[i]), `${names[i - 1]} -> ${names[i]}`).not.toBe(cat(names[i - 1]));
    for (const s of SHOTS) expect(names.filter((n) => n === s.n).length, s.n).toBeGreaterThanOrEqual(20);
    expect(revs.filter(Boolean).length).toBeGreaterThanOrEqual(300);
    expect(revs.filter((r) => !r).length).toBeGreaterThanOrEqual(300);
  });

  it('skips shots above the current tier and keeps the bag bounded', () => {
    const { names, bagMax } = cuts('low', 1000);
    const gated = SHOTS.filter((s) => s.minTier && s.minTier !== 'low').map((s) => s.n);
    expect(names.some((n) => gated.includes(n))).toBe(false);
    expect(bagMax).toBeLessThanOrEqual(2 * SHOTS.length);
  });

  it('never reverses spotlight or locked shots', () => {
    const director = new Director();
    const c = cam();
    director.update(0.016, c, play('ultra'));
    for (let i = 0; i < 40; i++) {
      director.spotlightRole('gtr');
      director.update(0.016, c, play('ultra'));
      expect(director.shotName).toBe('gtr');
      expect(director.reversed).toBe(false);
    }
    director.lock('pit');
    for (let i = 0; i < 40; i++) {
      director.update(0.5, c, play('ultra'));
      expect(director.reversed).toBe(false);
    }
  });

  const sway = (name: string, reduceShake: boolean): number => {
    const director = new Director();
    const c = cam();
    director.lock(name);
    let dev = 0;
    for (let i = 0; i < 120; i++) {
      director.update(0.05, c, play('ultra', reduceShake));
      dev = Math.max(dev, c.position.distanceTo(director.pose.pos));
    }
    return dev;
  };

  it('sways crowd shots like a handheld camera and air/wide shots like a drone', () => {
    expect(sway('crowd', false)).toBeGreaterThan(2 * sway('wide', false));
    expect(sway('crowd', true)).toBeLessThan(0.1);
  });
});
