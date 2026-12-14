import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildGroundMask, groundWeights, VenueGround } from '../../src/venue/ground';
import { FESTIVAL_VENUE_SPEC } from '../../src/venue/venueSpec';

const L = FESTIVAL_VENUE_SPEC.layout;
const w = (x: number, z: number): [number, number, number] => groundWeights(L, x, z);

describe('festival ground', () => {
  it('weights sum to one and follow the zones', () => {
    for (const [x, z] of [[0, 30], [-80, -20], [0, 160], [-31, 14]]) {
      expect(w(x, z).reduce((a, b) => a + b)).toBeCloseTo(1, 5);
    }
    expect(w(0, 30)[1]).toBeGreaterThanOrEqual(0.6); // crowd area → dirt
    expect(w(-31, 14)[1]).toBeGreaterThanOrEqual(0.6); // food-row path → dirt
    expect(w(-80, -20)[0]).toBeGreaterThanOrEqual(0.6); // open field → grass
    expect(w(0, 160)[2]).toBeGreaterThanOrEqual(0.9); // beyond the field → sand
  });

  it('builds an RGBA mask', () => {
    expect(buildGroundMask(L, 64).length).toBe(64 * 64 * 4);
  });

  it('falls back to base colours when textures fail and still resolves', async () => {
    const scene = new THREE.Scene();
    const g = new VenueGround(scene, L, 'high', async () => null);
    await g.ready;
    const mesh = scene.getObjectByName('Ground') as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect((mesh.material as THREE.MeshStandardMaterial).map).toBeNull();
    expect(scene.getObjectByName('GroundApron')).toBeDefined();
  });
});
