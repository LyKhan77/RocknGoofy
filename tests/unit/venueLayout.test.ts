import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MENU_SHOT, SHOTS } from '../../src/render/director';
import {
  crowdHalfWidth,
  crowdSlots,
  GROUNDS_KINDS,
  insideCrowdArea,
  insideField,
  palmSlots,
  propBox,
  segmentHitsBox,
} from '../../src/venue/layout';
import { FESTIVAL_VENUE_SPEC as S, validateVenueSpec } from '../../src/venue/venueSpec';

const L = S.layout;
const grounds = S.props.filter((p) => GROUNDS_KINDS.has(p.kind));
const boxes = grounds.map((p) => propBox(p)!);
const inCluster = (x: number, z: number): boolean =>
  L.crowdClusters.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) <= r + 1e-6);

describe('festival layout data', () => {
  it('is schema v2 with a layout', () => {
    expect(validateVenueSpec(S)).not.toBeNull();
    expect(validateVenueSpec({ ...S, schemaVersion: 1 })).toBeNull();
    expect(validateVenueSpec({ ...S, layout: undefined })).toBeNull();
    expect(grounds.length).toBe(22);
  });

  it('keeps grounds props on the field, off the stage deck and apart from each other', () => {
    const deck = new THREE.Box3(new THREE.Vector3(-22, -10, -43), new THREE.Vector3(22, 10, -17));
    boxes.forEach((b, i) => {
      expect(b, grounds[i].id).not.toBeNull();
      expect(insideField(L, b.min.x, b.min.z) && insideField(L, b.max.x, b.max.z), grounds[i].id).toBe(true);
      expect(b.intersectsBox(deck), grounds[i].id).toBe(false);
      boxes.forEach((o, j) => {
        const sameSpot = grounds[i].pos[0] === grounds[j].pos[0] && grounds[i].pos[2] === grounds[j].pos[2];
        if (j > i && !sameSpot) expect(b.intersectsBox(o), `${grounds[i].id} × ${grounds[j].id}`).toBe(false);
      });
    });
  });

  it('leaves every camera sightline clear of grounds props', () => {
    const lines: [THREE.Vector3, THREE.Vector3, string][] = [
      [new THREE.Vector3(...MENU_SHOT.pos), new THREE.Vector3(...MENU_SHOT.look), 'menu'],
    ];
    for (const s of SHOTS) {
      if (!('a' in s)) continue;
      for (const [k, e] of [['a', s.a], ['b', s.b]] as const) {
        lines.push([new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[3], e[4], e[5]), `${s.n}:${k}`]);
      }
    }
    for (const [a, b, n] of lines) {
      boxes.forEach((box, i) => expect(segmentHitsBox(a, b, box), `${n} × ${grounds[i].id}`).toBe(false));
    }
  });

  it.each([16 / 9, 21 / 9, 4 / 3])('keeps bright props out of the highway area at aspect %f', (aspect) => {
    const bright = grounds.filter((p) => p.bright);
    expect(bright.length).toBe(6);
    const cam = new THREE.PerspectiveCamera(50, aspect, 0.1, 400);
    for (const s of SHOTS) {
      if (!('a' in s)) continue;
      for (const e of [s.a, s.b]) {
        cam.fov = s.fov;
        cam.updateProjectionMatrix();
        cam.position.set(e[0], e[1], e[2]);
        cam.lookAt(e[3], e[4], e[5]);
        cam.updateMatrixWorld();
        for (const p of bright) {
          const v = new THREE.Vector3(p.pos[0], p.pos[1] + p.targetHeight / 2, p.pos[2]).project(cam);
          const behindHighway = v.z > -1 && v.z < 1 && Math.abs(v.x) < 0.35 && v.y < 0.6;
          expect(behindHighway, `${s.n} × ${p.id}`).toBe(false);
        }
      }
    }
  });
});

describe('crowd and palm slots', () => {
  it('places crowd inside the crowd area (far: or a cluster) and never inside a prop', () => {
    for (const [band, n] of [['near', 1500], ['far', 6000]] as const) {
      const { x, z } = crowdSlots(S, n, 0xc0ffee, band);
      expect(x.length).toBe(n);
      for (let i = 0; i < n; i++) {
        const ok = insideCrowdArea(L, x[i], z[i]) || (band === 'far' && inCluster(x[i], z[i]));
        expect(ok, `${band} ${i}`).toBe(true);
        const p = new THREE.Vector3(x[i], L.groundY + 0.5, z[i]);
        expect(boxes.some((b) => b.containsPoint(p)), `${band} ${i}`).toBe(false);
        if (band === 'near') expect(z[i]).toBeLessThanOrEqual(L.crowdArea.zSplit);
      }
    }
    expect(crowdHalfWidth(L, L.crowdArea.zMax)).toBeCloseTo(L.crowdArea.halfWFar, 5);
  });

  it('is deterministic per seed', () => {
    expect(crowdSlots(S, 200, 7, 'far')).toEqual(crowdSlots(S, 200, 7, 'far'));
  });

  it('spreads palms on the field, outside the crowd, props and wheel, at least 6 m apart', () => {
    const palms = palmSlots(S, 36, 11);
    expect(palms.length).toBe(36);
    palms.forEach(([x, z], i) => {
      expect(insideField(L, x, z)).toBe(true);
      expect(insideCrowdArea(L, x, z)).toBe(false);
      expect(boxes.some((b) => b.containsPoint(new THREE.Vector3(x, L.groundY + 1, z)))).toBe(false);
      expect(Math.hypot(x - L.wheel.x, z - L.wheel.z)).toBeGreaterThanOrEqual(14);
      palms.forEach(([x2, z2], j) => {
        if (j > i) expect(Math.hypot(x - x2, z - z2)).toBeGreaterThanOrEqual(6);
      });
    });
  });
});
