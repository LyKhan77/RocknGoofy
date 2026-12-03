import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BODY_FRAMES } from '../../src/characters/body/bodyFrame';
import { loftGeometry, offsetRings, ringAt, type LoftRing } from '../../src/characters/body/loft';
import { BODY_TYPES } from '../../src/characters/characterSpec';

const RINGS: LoftRing[] = [
  { y: 0, rx: 0.2, rz: 0.1 },
  { y: -0.3, rx: 0.15, rz: 0.12, cx: 0.01 },
  { y: -0.6, rx: 0.1, rz: 0.08 },
];

describe('BodyFrame per body type', () => {
  it('keeps arm length identical across all body types', () => {
    for (const b of BODY_TYPES) {
      expect(BODY_FRAMES[b].upperArmLen).toBe(BODY_FRAMES.regular.upperArmLen);
      expect(BODY_FRAMES[b].foreArmLen).toBe(BODY_FRAMES.regular.foreArmLen);
    }
  });

  it('orders hip height tall > regular > short', () => {
    expect(BODY_FRAMES.tall.hipY).toBeGreaterThan(BODY_FRAMES.regular.hipY);
    expect(BODY_FRAMES.regular.hipY).toBeGreaterThan(BODY_FRAMES.short.hipY);
  });

  it('orders waist width heavy > regular > skinny', () => {
    expect(BODY_FRAMES.heavy.waist[0]).toBeGreaterThan(BODY_FRAMES.regular.waist[0]);
    expect(BODY_FRAMES.regular.waist[0]).toBeGreaterThan(BODY_FRAMES.skinny.waist[0]);
  });

  it('gives only the heavy body a belly', () => {
    for (const b of BODY_TYPES) {
      if (b === 'heavy') expect(BODY_FRAMES[b].belly).toBeGreaterThan(0);
      else expect(BODY_FRAMES[b].belly).toBe(0);
    }
  });
});

describe('Elliptical ring loft', () => {
  it('builds (radial + 1) seam-duplicated vertices per ring with finite positions and [0,1] UVs', () => {
    const g = loftGeometry(RINGS, 16);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    expect(pos.count).toBe(3 * 17);
    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))).toBe(true);
      expect(uv.getX(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getX(i)).toBeLessThanOrEqual(1);
      expect(uv.getY(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getY(i)).toBeLessThanOrEqual(1);
    }
  });

  it('adds exactly one center vertex per cap', () => {
    const g = loftGeometry(RINGS, 16, { start: true, end: true });
    expect((g.attributes.position as THREE.BufferAttribute).count).toBe(3 * 17 + 2);
  });

  it('winds side faces outward so normals agree with face direction', () => {
    const g = loftGeometry(RINGS, 12).toNonIndexed();
    const p = g.attributes.position as THREE.BufferAttribute;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < p.count; t += 3) {
      a.fromBufferAttribute(p, t);
      b.fromBufferAttribute(p, t + 1);
      c.fromBufferAttribute(p, t + 2);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      const centroid = a.clone().add(b).add(c).divideScalar(3);
      const outward = new THREE.Vector3(centroid.x, 0, centroid.z);
      expect(n.dot(outward)).toBeGreaterThan(0);
    }
  });

  it('offsets every ring radius by exactly the offset', () => {
    const off = offsetRings(RINGS, 0.02);
    off.forEach((r, i) => {
      expect(r.rx).toBeCloseTo(RINGS[i].rx + 0.02, 10);
      expect(r.rz).toBeCloseTo(RINGS[i].rz + 0.02, 10);
      expect(r.y).toBe(RINGS[i].y);
    });
  });

  it('interpolates ringAt inside the range and returns null outside', () => {
    const mid = ringAt(RINGS, -0.15)!;
    expect(mid.rx).toBeCloseTo(0.175, 10);
    expect(ringAt(RINGS, 0.1)).toBeNull();
    expect(ringAt(RINGS, -0.7)).toBeNull();
  });
});
