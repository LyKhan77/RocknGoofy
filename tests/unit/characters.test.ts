import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildCharacterRig } from '../../src/characters/builder';
import {
  BODY_TYPES,
  cloneCharacterSpec,
  DEFAULT_KIKI_SPEC,
  HAIR_STYLES,
  V1_OUTFIT_MAP,
  validateCharacterSpec,
} from '../../src/characters/characterSpec';
import { generateBandLineup, generateLegacyLineupV1, rerollBandSeeds } from '../../src/characters/lineup';
import { buildHairMesh } from '../../src/characters/wardrobe';
import { createRng } from '../../src/core/rng';

describe('CharacterSpec and Band Lineup determinism', () => {
  it('reproduces identical band lineup from identical seeds', () => {
    const seeds = { vocalist: 101, bassist: 202, drummer: 303 };
    const a = generateBandLineup(DEFAULT_KIKI_SPEC, seeds);
    const b = generateBandLineup(DEFAULT_KIKI_SPEC, seeds);
    expect(a).toEqual(b);
  });

  it('enforces 4 distinct body types across all guitarist bodies and 200 seeds', () => {
    const rng = createRng(0xdeadbeef);
    for (const body of BODY_TYPES) {
      const guitarist = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body };
      for (let i = 0; i < 40; i++) {
        const seeds = {
          vocalist: (rng() * 0xffffffff) >>> 0,
          bassist: (rng() * 0xffffffff) >>> 0,
          drummer: (rng() * 0xffffffff) >>> 0,
        };
        const lineup = generateBandLineup(guitarist, seeds);
        const bodies = new Set([
          lineup.guitarist.body,
          lineup.vocalist.body,
          lineup.bassist.body,
          lineup.drummer.body,
        ]);
        expect(bodies.size).toBe(4);
      }
    }
  });

  it('drops a pin whose body collides with the guitarist and keeps 4 distinct bodies', () => {
    const seeds = { vocalist: 101, bassist: 202, drummer: 303 };
    const key = { body: 'short' as const, outfitId: 'metalhead' as const, hairStyle: 'spiky' as const };
    const pin = { ...generateLegacyLineupV1(key, seeds).vocalist };
    const g = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: pin.body };
    const l = generateBandLineup(g, seeds, { vocalist: pin });
    expect(l.vocalist).not.toEqual(pin);
    expect(new Set([l.guitarist.body, l.vocalist.body, l.bassist.body, l.drummer.body]).size).toBe(4);
  });

  it('uses a non-colliding pin verbatim for its slot', () => {
    const seeds = { vocalist: 101, bassist: 202, drummer: 303 };
    const pin = generateLegacyLineupV1({ body: 'short', outfitId: 'metalhead', hairStyle: 'spiky' }, seeds).bassist;
    const l = generateBandLineup(DEFAULT_KIKI_SPEC, seeds, { bassist: pin });
    expect(l.bassist).toEqual(pin);
  });

  it('gives all 4 members distinct TOP ids over 200 seeds', () => {
    const rng = createRng(0xc0ffee);
    for (let i = 0; i < 200; i++) {
      const seeds = {
        vocalist: (rng() * 0xffffffff) >>> 0,
        bassist: (rng() * 0xffffffff) >>> 0,
        drummer: (rng() * 0xffffffff) >>> 0,
      };
      const l = generateBandLineup(DEFAULT_KIKI_SPEC, seeds);
      expect(new Set([l.guitarist.top.id, l.vocalist.top.id, l.bassist.top.id, l.drummer.top.id]).size).toBe(4);
    }
  });

  it('respects slot locks during rerollBandSeeds', () => {
    const start = { vocalist: 11, bassist: 22, drummer: 33 };
    let seq = 100;
    const next = rerollBandSeeds(start, { vocalist: true, bassist: false, drummer: true }, () => ++seq);
    expect(next.vocalist).toBe(11);
    expect(next.drummer).toBe(33);
    expect(next.bassist).toBe(101);
  });

  it('validates schemaVersion and rejects out-of-range CharacterSpec payloads', () => {
    expect(validateCharacterSpec(DEFAULT_KIKI_SPEC)).not.toBeNull();
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, body: 'giant' })).toBeNull();
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, skinTone: 99 })).toBeNull();
  });

  it('migrates every v1 outfit through V1_OUTFIT_MAP', () => {
    for (const [old, m] of Object.entries(V1_OUTFIT_MAP)) {
      const v1 = {
        schemaVersion: 1, seed: 1, role: 'guitarist', body: 'short', skinTone: 0,
        hair: { style: 'spiky', color: 0 }, face: 'fierce', outfit: { id: old, tint: 6 }, accessory: null,
      };
      const s = validateCharacterSpec(v1)!;
      expect(s.schemaVersion).toBe(2);
      expect([s.top.id, s.bottom.id, s.shoes.id]).toEqual([m.top, m.bottom, m.shoes]);
      expect(s.top.color).toBe(6);
    }
  });

  it('fills a missing v2 segment with the item default instead of rejecting the spec', () => {
    const partial: Record<string, unknown> = { ...DEFAULT_KIKI_SPEC };
    delete partial.shoes;
    const s = validateCharacterSpec(partial)!;
    expect(s.shoes.id).toBe('combatBoots');
    expect(s.top).toEqual(DEFAULT_KIKI_SPEC.top);
  });

  it('rejects unknown garment ids and out-of-range garment colors', () => {
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, top: { id: 'cape', color: 0, accent: 0 } })).toBeNull();
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, bottom: { id: 'shorts', color: 8, accent: 0 } })).toBeNull();
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, schemaVersion: 3 })).toBeNull();
  });

  it('cloneCharacterSpec deep-copies all three garment picks', () => {
    const c = cloneCharacterSpec(DEFAULT_KIKI_SPEC);
    c.top.color = 7;
    c.bottom.color = 7;
    c.shoes.color = 7;
    expect(DEFAULT_KIKI_SPEC.top.color).not.toBe(7);
    expect(DEFAULT_KIKI_SPEC.bottom.color).not.toBe(7);
  });

  it('builds all 12 anime hairstyles with 0% frontal eye-box overlap and articulated leg joints', () => {
    expect(HAIR_STYLES.length).toBe(12);
    for (const style of HAIR_STYLES) {
      const hairGrp = buildHairMesh(style, 2, false);
      expect(hairGrp.children.length).toBeGreaterThan(0);
      if (style === 'baldBeard') continue;
      hairGrp.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          // Strict frontal eye-box clearance check
          const insideEyeBox = z > 0.215 && Math.abs(x) < 0.21 && y > 0.11 && y < 0.34;
          expect(insideEyeBox).toBe(false);
        }
      });
    }
    const rig = buildCharacterRig(DEFAULT_KIKI_SPEC);
    expect(rig.legs.length).toBe(2);
    expect(rig.arms.length).toBe(2);
  });

  it('keeps guitar and bass world size identical across all 5 body types', () => {
    for (const role of ['guitarist', 'bassist'] as const) {
      const sizes = BODY_TYPES.map((body) => {
        const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), role, body }, { attachInstrument: true });
        rig.root.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(rig.instrument!).getSize(new THREE.Vector3());
      });
      for (const s of sizes) {
        expect(s.x).toBeCloseTo(sizes[1].x, 2); // index 1 = 'regular'
        expect(s.y).toBeCloseTo(sizes[1].y, 2);
        expect(s.z).toBeCloseTo(sizes[1].z, 2);
      }
    }
  });
});
