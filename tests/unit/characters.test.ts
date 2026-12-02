import { describe, expect, it } from 'vitest';
import {
  BODY_TYPES,
  cloneCharacterSpec,
  DEFAULT_KIKI_SPEC,
  validateCharacterSpec,
} from '../../src/characters/characterSpec';
import { generateBandLineup, rerollBandSeeds } from '../../src/characters/lineup';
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
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, schemaVersion: 2 })).toBeNull();
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, body: 'giant' })).toBeNull();
    expect(validateCharacterSpec({ ...DEFAULT_KIKI_SPEC, skinTone: 99 })).toBeNull();
  });
});
