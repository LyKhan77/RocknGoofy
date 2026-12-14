import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GROUNDS_KINDS } from '../../src/venue/layout';
import { buildProceduralProp } from '../../src/venue/props';
import { FESTIVAL_VENUE_SPEC as S, isTierAtLeast } from '../../src/venue/venueSpec';

const grounds = S.props.filter((p) => GROUNDS_KINDS.has(p.kind));

describe('festival zone props', () => {
  it.each(grounds.map((p) => [p.id, p] as const))('%s matches its footprint and height', (_id, p) => {
    const size = new THREE.Box3()
      .setFromObject(buildProceduralProp(p.kind, p.targetHeight, p.footprint))
      .getSize(new THREE.Vector3());
    expect(size.y).toBeCloseTo(p.targetHeight, 1);
    expect(Math.abs(size.x - p.footprint![0]) / p.footprint![0]).toBeLessThan(0.1);
    expect(Math.abs(size.z - p.footprint![1]) / p.footprint![1]).toBeLessThan(0.1);
  });

  it('adds no lights and gives every bright prop an emissive surface', () => {
    for (const p of grounds) {
      const g = buildProceduralProp(p.kind, p.targetHeight, p.footprint);
      let lights = 0;
      let glow = false;
      g.traverse((o) => {
        if (o instanceof THREE.Light) lights++;
        if (o instanceof THREE.Mesh) {
          const m = o.material as THREE.MeshStandardMaterial;
          if (m.emissiveIntensity > 0 && m.emissive?.getHex()) glow = true;
        }
      });
      expect(lights, p.id).toBe(0);
      if (p.bright) expect(glow, p.id).toBe(true);
    }
  });

  it('keeps the Low-tier essentials ungated', () => {
    for (const p of S.props) {
      if (['scaffold', 'delay-tower', 'foh-tower'].includes(p.kind)) expect(p.minTier, p.id).toBe('low');
    }
    expect(grounds.filter((p) => isTierAtLeast('low', p.minTier)).length).toBe(5);
  });
});
