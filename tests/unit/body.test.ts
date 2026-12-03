import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BODY_FRAMES } from '../../src/characters/body/bodyFrame';
import { loftGeometry, offsetRings, ringAt, type LoftRing } from '../../src/characters/body/loft';
import { createGuitaristAnimState, createMemberActionState, updateGuitaristOrBassist, type BassistAction } from '../../src/characters/animation';
import { buildBodyGeometries, NO_COVERAGE } from '../../src/characters/body/bodyMesh';
import { buildCharacterRig } from '../../src/characters/builder';
import { BODY_TYPES, cloneCharacterSpec, DEFAULT_KIKI_SPEC, type CharacterSpec } from '../../src/characters/characterSpec';
import { createStore } from '../../src/core/store';
import { QUALITY_PROFILES } from '../../src/quality/qualityProfile';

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

  it('builds a partial arc that stays inside the requested angle range', () => {
    const g = loftGeometry(RINGS, 12, {}, [0.3, 0.7]);
    const pos = g.attributes.position as THREE.BufferAttribute;
    expect(pos.count).toBe(3 * 13);
    for (let i = 0; i < pos.count; i++) {
      const th = Math.atan2(pos.getZ(i), pos.getX(i) - (i >= 13 && i < 26 ? 0.01 : 0));
      const f = (th < 0 ? th + Math.PI * 2 : th) / (Math.PI * 2);
      expect(f).toBeGreaterThanOrEqual(0.3 - 1e-6);
      expect(f).toBeLessThanOrEqual(0.7 + 1e-6);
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

  it('treats endpoint heights within float rounding as inside the span', () => {
    const rings = [{ y: 0.07, rx: 0.2, rz: 0.2 }, { y: -0.488, rx: 0.1, rz: 0.1 }];
    expect(ringAt(rings, 0.07 + (-0.488 - 0.07) * 1)).not.toBeNull();
  });

  it('interpolates ringAt inside the range and returns null outside', () => {
    const mid = ringAt(RINGS, -0.15)!;
    expect(mid.rx).toBeCloseTo(0.175, 10);
    expect(ringAt(RINGS, 0.1)).toBeNull();
    expect(ringAt(RINGS, -0.7)).toBeNull();
  });
});

describe('Procedural body rig (Task 7)', () => {
  const kiki = (over: Partial<CharacterSpec> = {}): CharacterSpec => ({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), ...over });

  function stats(root: THREE.Object3D, skip: THREE.Object3D | null): { meshes: number; tris: number } {
    let meshes = 0;
    let tris = 0;
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === skip) return;
      meshes++;
      const g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    return { meshes, tris };
  }

  /** Neck centre line in world space from the neck mesh's longest local bbox axis. */
  function neckSegment(instrument: THREE.Object3D): [THREE.Vector3, THREE.Vector3] {
    const neck = instrument.getObjectByName('GuitarNeck') ?? instrument.getObjectByName('BassNeck');
    if (!(neck instanceof THREE.Mesh)) throw new Error('no neck mesh');
    neck.geometry.computeBoundingBox();
    const bb = neck.geometry.boundingBox!;
    const size = bb.getSize(new THREE.Vector3());
    const c = bb.getCenter(new THREE.Vector3());
    const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    const a = c.clone();
    const b = c.clone();
    a[axis] = bb.min[axis];
    b[axis] = bb.max[axis];
    return [neck.localToWorld(a), neck.localToWorld(b)];
  }

  function handCenter(el: THREE.Object3D): THREE.Vector3 {
    const hand = el.getObjectByName('Hand');
    if (!hand) throw new Error('no Hand marker under elbow');
    return hand instanceof THREE.Mesh ? new THREE.Box3().setFromObject(hand).getCenter(new THREE.Vector3()) : hand.getWorldPosition(new THREE.Vector3());
  }

  it('builds every body type with identity torso scale', () => {
    for (const body of BODY_TYPES) expect(buildCharacterRig(kiki({ body })).torso.scale.toArray()).toEqual([1, 1, 1]);
  });

  it('lands fret hand on the neck and strum hand near the body for guitarist and bassist on all body types', () => {
    const store = createStore('high', QUALITY_PROFILES.high);
    for (const role of ['guitarist', 'bassist'] as const) {
      for (const body of BODY_TYPES) {
        const rig = buildCharacterRig(kiki({ role, body }), { attachInstrument: true });
        const anim = role === 'guitarist' ? createGuitaristAnimState(rig) : undefined;
        updateGuitaristOrBassist(rig, 0, 1 / 60, store, anim, role === 'bassist' ? createMemberActionState<BassistAction>('groove') : undefined);
        rig.root.updateMatrixWorld(true);
        const [a, b] = neckSegment(rig.instrument!);
        const fret = new THREE.Line3(a, b).closestPointToPoint(handCenter(rig.arms[0].el), true, new THREE.Vector3());
        expect(fret.distanceTo(handCenter(rig.arms[0].el)), `${role}/${body} fret`).toBeLessThanOrEqual(0.15);
        const bodyMesh = rig.instrument!.getObjectByName('GuitarBody') ?? rig.instrument!.getObjectByName('BassBody');
        const strum = new THREE.Box3().setFromObject(bodyMesh!).getCenter(new THREE.Vector3());
        expect(strum.distanceTo(handCenter(rig.arms[1].el)), `${role}/${body} strum`).toBeLessThanOrEqual(0.2);
      }
    }
  });

  it('stays within hero budget: <= 25k tris and <= 36 meshes excluding the instrument', () => {
    for (const body of BODY_TYPES) {
      const rig = buildCharacterRig(kiki({ body }), { attachInstrument: true });
      const s = stats(rig.root, rig.instrument);
      expect(s.tris, body).toBeLessThanOrEqual(25000);
      expect(s.meshes, body).toBeLessThanOrEqual(36);
    }
  });

  it('omits skin rings inside covered ranges', () => {
    const full = buildBodyGeometries(BODY_FRAMES.regular, { ...NO_COVERAGE, torso: [[0, 1]] }, 'hero');
    expect(full.torso).toBeUndefined();
    const open = buildBodyGeometries(BODY_FRAMES.regular, NO_COVERAGE, 'hero');
    expect(open.torso).toBeDefined();
    expect(open.hand).toBeDefined();
  });
});
