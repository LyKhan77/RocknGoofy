import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FlowFx } from '../../src/gameplay/flowFx';

const drawables = (scene: THREE.Scene) => {
  let n = 0;
  scene.traverse((o) => {
    const d = (o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.LineSegments).isLineSegments;
    let vis = true;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) vis = false;
    if (d && vis) n++;
  });
  return n;
};
const geometries = (scene: THREE.Scene) => {
  const s = new Set<THREE.BufferGeometry>();
  scene.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    if (g) s.add(g);
  });
  return s.size;
};
const opacities = (scene: THREE.Scene) => {
  const out: number[] = [];
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m && 'opacity' in m) out.push(m.opacity);
  });
  return out;
};

describe('FlowFx', () => {
  it('stays within 4 draw calls even for the Full Band Peak', () => {
    const scene = new THREE.Scene();
    const fx = new FlowFx(scene);
    fx.setElement(5);
    expect(drawables(scene)).toBeGreaterThan(0);
    expect(drawables(scene)).toBeLessThanOrEqual(4);
  });

  it('hides every overlay when Flow ends', () => {
    const scene = new THREE.Scene();
    const fx = new FlowFx(scene);
    fx.setElement(1);
    fx.setElement(null);
    expect(drawables(scene)).toBe(0);
  });

  it('keeps one overlay on the low tier', () => {
    const scene = new THREE.Scene();
    const fx = new FlowFx(scene);
    fx.setQuality('low');
    fx.setElement(5);
    expect(drawables(scene)).toBe(1);
  });

  it('freezes flicker under Reduce Flashing', () => {
    const scene = new THREE.Scene();
    const fx = new FlowFx(scene);
    fx.setReduceFlashing(true);
    fx.setElement(4);
    fx.update(0.1, 0.016, 0);
    const a = opacities(scene);
    fx.update(0.43, 0.016, 0.7);
    expect(opacities(scene)).toEqual(a);
  });

  it('allocates no geometry while updating', () => {
    const scene = new THREE.Scene();
    const fx = new FlowFx(scene);
    fx.setElement(5);
    const before = geometries(scene);
    for (let i = 0; i < 120; i++) fx.update(i / 60, 1 / 60, (i % 30) / 30);
    expect(geometries(scene)).toBe(before);
  });
});
