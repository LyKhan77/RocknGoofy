import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/core/store';
import { CrowdSystem } from '../../src/crowd/crowd';
import { createCrowdMaterial } from '../../src/crowd/crowdMaterial';
import { QUALITY_PROFILES } from '../../src/quality/qualityProfile';
import { insideCrowdArea } from '../../src/venue/layout';
import { FESTIVAL_VENUE_SPEC as S } from '../../src/venue/venueSpec';

const sum = (scene: THREE.Scene, prefix: string): number => {
  let n = 0;
  scene.traverse((o) => {
    if (o instanceof THREE.InstancedMesh && o.name.startsWith(prefix) && o.visible) n += o.count;
  });
  return n;
};

describe('crowd silhouettes', () => {
  it('follows the tier at runtime', () => {
    const scene = new THREE.Scene();
    const sys = new CrowdSystem(scene, QUALITY_PROFILES.ultra, S);
    expect([sum(scene, 'CrowdNear_'), sum(scene, 'CrowdFar_')]).toEqual([1500, 6000]);
    sys.applyQuality(QUALITY_PROFILES.low);
    expect([sum(scene, 'CrowdNear_'), sum(scene, 'CrowdFar_')]).toEqual([300, 0]);
    sys.applyQuality(QUALITY_PROFILES.high);
    expect([sum(scene, 'CrowdNear_'), sum(scene, 'CrowdFar_')]).toEqual([1200, 4000]);
  });

  it('draws only 3 near body types on Low to stay inside its draw-call budget', () => {
    const scene = new THREE.Scene();
    new CrowdSystem(scene, QUALITY_PROFILES.low, S);
    const visible: THREE.InstancedMesh[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && o.name.startsWith('CrowdNear_') && o.visible && o.count > 0) visible.push(o);
    });
    expect(visible.length).toBe(3);
    expect(visible.reduce((n, m) => n + m.count, 0)).toBe(300);
  });

  it('uses 10 silhouette meshes and seats every instance inside the crowd area', () => {
    const scene = new THREE.Scene();
    new CrowdSystem(scene, QUALITY_PROFILES.ultra, S);
    const meshes: THREE.InstancedMesh[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && /^Crowd(Near|Far)_/.test(o.name)) meshes.push(o);
    });
    expect(meshes.length).toBe(10);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (const mesh of meshes) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        const inCluster = S.layout.crowdClusters.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) <= r + 1e-4);
        expect(insideCrowdArea(S.layout, p.x, p.z) || inCluster, `${mesh.name} ${i}`).toBe(true);
        expect(p.y).toBeCloseTo(S.layout.groundY, 3);
      }
    }
  });

  it('drives the shader from crowd stage', () => {
    const scene = new THREE.Scene();
    const sys = new CrowdSystem(scene, QUALITY_PROFILES.high, S);
    const near = (scene.getObjectByName('CrowdNear_regular') as THREE.InstancedMesh).material as THREE.Material;
    const u = near.userData.uniforms;
    sys.update(1, { phase: 'play', crowdStage: 5, bassLevel: 1, midLevel: 0.5, combo: 0 } as unknown as GameState);
    expect(u.uSurge.value).toBeCloseTo(-2.2, 5);
    expect(u.uArmGate.value).toBe(1);
    sys.update(2, { phase: 'play', crowdStage: 1, bassLevel: 0, midLevel: 0, combo: 0 } as unknown as GameState);
    expect(u.uArmGate.value).toBe(0);
  });

  it('exposes the animation uniforms on the material', () => {
    const mat = createCrowdMaterial({ shoulderL: [0.4, 1.6, 0], shoulderR: [-0.4, 1.6, 0], neck: [0, 1.8, 0] }, 'near');
    for (const k of ['uTime', 'uJump', 'uBang', 'uArmGate', 'uSurge', 'uHair']) expect(mat.userData.uniforms[k], k).toBeDefined();
    expect(mat.customProgramCacheKey()).not.toBe(
      createCrowdMaterial({ shoulderL: [0, 0, 0], shoulderR: [0, 0, 0], neck: [0, 0, 0] }, 'far').customProgramCacheKey(),
    );
  });
});
