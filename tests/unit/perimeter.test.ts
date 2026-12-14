import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { insideField } from '../../src/venue/layout';
import { buildFence, buildWheelLegs, WHEEL_CLEARANCE, wheelHubY } from '../../src/venue/perimeter';
import { FESTIVAL_VENUE_SPEC } from '../../src/venue/venueSpec';

const L = FESTIVAL_VENUE_SPEC.layout;

describe('festival perimeter', () => {
  it('fences the field rectangle with an entry gap', () => {
    const fence = buildFence(L);
    expect(fence.name).toBe('Fence');
    expect(fence.count).toBeGreaterThan(100);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let i = 0; i < fence.count; i++) {
      fence.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      const onEdge =
        Math.abs(Math.abs(p.x) - L.field.halfX) < 0.5 ||
        Math.abs(p.z - L.field.zMin) < 0.5 ||
        Math.abs(p.z - L.field.zMax) < 0.5;
      expect(onEdge, `panel ${i} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
      if (Math.abs(p.z - L.field.zMax) < 0.5) expect(Math.abs(p.x)).toBeGreaterThanOrEqual(6);
    }
  });

  it('stands the wheel on the ground', () => {
    expect(WHEEL_CLEARANCE).toBe(3);
    expect(wheelHubY(L)).toBeCloseTo(L.groundY + L.wheel.radius + 3, 5);
    const box = new THREE.Box3().setFromObject(buildWheelLegs(L));
    expect(box.min.y).toBeCloseTo(L.groundY, 1);
    expect(box.max.y).toBeGreaterThanOrEqual(wheelHubY(L) - 0.5);
  });

  it('keeps masts on the field', () => {
    L.masts.forEach(([x, z]) => expect(insideField(L, x, z)).toBe(true));
  });
});
