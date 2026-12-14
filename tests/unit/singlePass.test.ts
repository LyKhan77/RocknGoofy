import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FlowFx } from '../../src/gameplay/flowFx';
import { QUALITY_PROFILES } from '../../src/quality/qualityProfile';
import { VenueLights } from '../../src/venue/lights';
import { VenueSky } from '../../src/venue/sky';

// Minimal 2D-canvas stand-in so canvas-textured builders run under node.
const ctx2d = new Proxy({} as Record<string, unknown>, {
  get: (t, k) => (k in t ? t[k as string] : () => ({ addColorStop() {} })),
  set: (t, k, v) => ((t[k as string] = v), true),
});
const fakeDocument = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
let saved: unknown;
beforeAll(() => {
  saved = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = fakeDocument;
});
afterAll(() => {
  (globalThis as { document?: unknown }).document = saved;
});

/** Transparent DoubleSide materials without forceSinglePass make three re-resolve their program twice a frame. */
const twoPass = (scene: THREE.Scene): string[] => {
  const out: string[] = [];
  scene.traverse((o) => {
    const mats = ([] as THREE.Material[]).concat((o as THREE.Mesh).material ?? []);
    for (const m of mats) if (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass) out.push(`${o.type}:${m.type}`);
  });
  return out;
};

describe('glow materials render in a single pass', () => {
  it.each([
    ['VenueLights', (s: THREE.Scene) => new VenueLights(s, QUALITY_PROFILES.ultra)],
    ['VenueSky', (s: THREE.Scene) => new VenueSky(s, QUALITY_PROFILES.ultra)],
    ['FlowFx', (s: THREE.Scene) => new FlowFx(s)],
  ])('%s has no two-pass transparent DoubleSide material', (_, build) => {
    const scene = new THREE.Scene();
    build(scene);
    expect(twoPass(scene)).toEqual([]);
  });
});
