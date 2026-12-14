import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BODY_FRAMES, type BodyFrame } from '../../src/characters/body/bodyFrame';
import { HEAD_Y_FRAC } from '../../src/characters/body/bodyMesh';
import { BODY_TYPES } from '../../src/characters/characterSpec';
import { buildCrowdBody, CROWD_TRI_BUDGET } from '../../src/crowd/crowdBody';

const tris = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
const standing = (f: BodyFrame): number => f.hipY + 0.08 + f.neckY * HEAD_Y_FRAC + (0.23 + 0.25 * 1.06) * f.headScale;

describe.each(BODY_TYPES)('%s crowd silhouette', (type) => {
  it.each(['near', 'far'] as const)('%s LOD fits budget, stands on y=0 at rig height', (lod) => {
    const g = buildCrowdBody(type, lod);
    expect(tris(g)).toBeLessThanOrEqual(CROWD_TRI_BUDGET[lod]);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(0, 1);
    expect(Math.abs(g.boundingBox!.max.y - standing(BODY_FRAMES[type]))).toBeLessThan(0.12);
    const n = g.getAttribute('position').count;
    expect(g.getAttribute('aRegion').count).toBe(n);
    expect(g.getAttribute('aPart').count).toBe(n);
  });

  it('near LOD carries every region and both arms plus the head as animatable parts', () => {
    const g = buildCrowdBody(type, 'near');
    const set = (name: string): number[] => [...new Set(Array.from(g.getAttribute(name).array as Float32Array))].sort();
    expect(set('aRegion')).toEqual([0, 1, 2, 3]);
    expect(set('aPart')).toEqual([0, 1, 2, 3]);
    expect(g.userData.pivots.shoulderR[0]).toBeLessThan(0); // rig: sx −1 = the character's right
    expect(g.userData.pivots.shoulderL[0]).toBeGreaterThan(0);
  });
});
