import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildHorizon, ridgeHeights } from '../../src/venue/horizon';
import { FESTIVAL_VENUE_SPEC } from '../../src/venue/venueSpec';

const L = FESTIVAL_VENUE_SPEC.layout;

describe('horizon mountains', () => {
  it('is deterministic, bounded and taller behind the stage (−z)', () => {
    const h = ridgeHeights(7, 256, 10, 46);
    expect(h).toEqual(ridgeHeights(7, 256, 10, 46));
    for (const v of h) {
      expect(v).toBeGreaterThanOrEqual(10);
      expect(v).toBeLessThanOrEqual(46);
    }
    const mean = (a: number, b: number): number => {
      let s = 0;
      for (let i = a; i < b; i++) s += h[i % 256];
      return s / (b - a);
    };
    expect(mean(-32 + 256, 32 + 256)).toBeGreaterThan(1.3 * mean(96, 160));
  });

  it('builds unfogged silhouettes inside the sky dome, seated below the ground', () => {
    const g = buildHorizon(L);
    const p = new THREE.Vector3();
    let minY = Infinity;
    let meshes = 0;
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      meshes++;
      expect((o.material as THREE.MeshBasicMaterial).fog).toBe(false);
      const pos = o.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i);
        const r = Math.hypot(p.x, p.z);
        expect(r).toBeGreaterThanOrEqual(L.mountains.radii[0] - 1);
        expect(r).toBeLessThanOrEqual(Math.min(L.mountains.radii[1] + 1, 299));
        minY = Math.min(minY, p.y);
      }
    });
    expect(meshes).toBe(1); // both ranges merged into one draw call
    expect(minY).toBeLessThanOrEqual(L.groundY);
  });
});
