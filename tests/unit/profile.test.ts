import { describe, expect, it } from 'vitest';
import { DEFAULT_KIKI_SPEC } from '../../src/characters/characterSpec';
import { generateLegacyLineupV1 } from '../../src/characters/lineup';
import {
  DEFAULT_GUITAR_SPEC,
  DEFAULT_NECK_SKIN,
  validateGuitarSpec,
  validateNeckSkin,
} from '../../src/instruments/guitarSpec';
import { computePicksReward, gradeForAccuracy } from '../../src/profile/catalog';
import {
  createDefaultProfile,
  exportProfileJson,
  importProfileJson,
  migrateProfile,
  bestFor,
  bestKey,
  PROFILE_SCHEMA_VERSION,
  recordRunResult,
  unlockGearItem,
} from '../../src/profile/profileStore';

describe('GuitarSpec and NeckSkin validation', () => {
  it('accepts valid defaults and rejects malformed specs', () => {
    expect(validateGuitarSpec(DEFAULT_GUITAR_SPEC)).not.toBeNull();
    expect(validateGuitarSpec({ ...DEFAULT_GUITAR_SPEC, body: 'les-paul' })).toBeNull();
    expect(validateGuitarSpec({ ...DEFAULT_GUITAR_SPEC, schemaVersion: 9 })).toBeNull();

    expect(validateNeckSkin(DEFAULT_NECK_SKIN)).not.toBeNull();
    expect(validateNeckSkin({ ...DEFAULT_NECK_SKIN, laneColors: ['#fff'] })).toBeNull();
    expect(validateNeckSkin({ ...DEFAULT_NECK_SKIN, surface: 'plastic' })).toBeNull();
  });
});

describe('Profile migrations, Picks, and Export/Import', () => {
  it('migrates schemaVersion 1 legacy band profile cleanly to v2', () => {
    const v1 = {
      schemaVersion: 1,
      firstRunDone: true,
      guitarist: DEFAULT_KIKI_SPEC,
      seeds: { vocalist: 11, bassist: 22, drummer: 33 },
      locks: { vocalist: true, bassist: false, drummer: true },
    };
    const res = migrateProfile(v1);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.migratedFrom).toBe(1);
    expect(res.profile.schemaVersion).toBe(PROFILE_SCHEMA_VERSION);
    expect(res.profile.band).toEqual({ vocalist: 11, bassist: 22, drummer: 33 });
    expect(res.profile.guitar.body).toBe('double-cut');
    expect(res.profile.neckSkin.surface).toBe('rosewood');
    expect(res.profile.picks).toBeGreaterThanOrEqual(0);
  });

  it('migrates a v2 profile and pins only locked NPC slots to their legacy v1 look', () => {
    const v2ProfileFixture = {
      schemaVersion: 2,
      firstRunDone: true,
      guitarist: {
        schemaVersion: 1, seed: 1, role: 'guitarist', body: 'short', skinTone: 0,
        hair: { style: 'spiky', color: 0 }, face: 'fierce', outfit: { id: 'metalhead', tint: 2 }, accessory: null,
      },
      band: { vocalist: 11, bassist: 22, drummer: 33 },
    };
    const raw = { ...v2ProfileFixture, locks: { vocalist: true, bassist: false, drummer: false } };
    const res = migrateProfile(raw);
    expect(res.ok && res.profile.schemaVersion).toBe(4);
    const legacy = generateLegacyLineupV1({ body: 'short', outfitId: 'metalhead', hairStyle: 'spiky' }, raw.band);
    expect(res.ok && res.profile.pinned.vocalist).toEqual(legacy.vocalist);
    expect(res.ok && res.profile.pinned.bassist).toBeUndefined();
  });

  it('round-trips valid pins in a v3 profile and drops invalid ones', () => {
    const pin = generateLegacyLineupV1({ body: 'short', outfitId: 'metalhead', hairStyle: 'spiky' }, { vocalist: 1, bassist: 2, drummer: 3 }).drummer;
    const res = migrateProfile({ ...createDefaultProfile(), pinned: { drummer: pin, bassist: { junk: true } } });
    expect(res.ok && res.profile.pinned.drummer).toEqual(pin);
    expect(res.ok && res.profile.pinned.bassist).toBeUndefined();
  });

  it('rejects malformed JSON, future schema versions, and invalid fields on import', () => {
    expect(importProfileJson('{broken json').ok).toBe(false);
    const future = { ...createDefaultProfile(), schemaVersion: 99 };
    expect(importProfileJson(JSON.stringify(future)).ok).toBe(false);
    const badGuitar = { ...createDefaultProfile(), guitar: { schemaVersion: 1, body: 'fake' } };
    expect(importProfileJson(JSON.stringify(badGuitar)).ok).toBe(false);
  });

  it('roundtrips export -> import with full preservation of custom gear and Picks', () => {
    const p = createDefaultProfile();
    p.picks = 250;
    expect(unlockGearItem(p, 'body:zap').ok).toBe(true);
    expect(p.picks).toBe(130);
    p.guitar.body = 'zap';
    p.neckSkin.surface = 'neon';
    p.neckSkin.fretGlow = true;
    const key = bestKey('abc123', 'rg-score-2');
    const rec = { score: 12400, grade: gradeForAccuracy(0.96, true), accuracy: 0.96, maxCombo: 80, fullCombo: false, flowCashed: 0, rankable: true, at: '2026-12-11' };
    recordRunResult(p, key, rec, computePicksReward(12400, 0.96, true));

    const exported = exportProfileJson(p);
    const imported = importProfileJson(exported);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.profile.guitar.body).toBe('zap');
    expect(imported.profile.neckSkin.surface).toBe('neon');
    expect(imported.profile.neckSkin.fretGlow).toBe(true);
    expect(imported.profile.unlocks).toContain('body:zap');
    expect(imported.profile.bests[key]?.grade).toBe('S');
  });

  it('moves v3 bests to legacyBests on migration to v4', () => {
    const v3 = { ...JSON.parse(exportProfileJson(createDefaultProfile())), schemaVersion: 3, bests: { 'Voltage Overload:medium': { grade: 'A', score: 12345 } } };
    delete v3.legacyBests;
    const r = migrateProfile(v3);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.schemaVersion).toBe(4);
    expect(r.profile.bests).toEqual({});
    expect(r.profile.legacyBests['Voltage Overload:medium']).toEqual({ grade: 'A', score: 12345 });
    expect(bestFor(r.profile, bestKey('abc', 'rg-score-2'), 'Voltage Overload:medium')).toEqual({ grade: 'A', score: 12345 });
  });

  it('keeps only the higher run per chart key and drops invalid v4 bests on import', () => {
    const p = createDefaultProfile();
    const rec = { score: 900, grade: 'B', accuracy: 0.8, maxCombo: 40, fullCombo: false, flowCashed: 0, rankable: true, at: '2026-12-11' };
    recordRunResult(p, 'k@rg-score-2', rec);
    recordRunResult(p, 'k@rg-score-2', { ...rec, score: 500 });
    expect(p.bests['k@rg-score-2'].score).toBe(900);
    const bad = { ...JSON.parse(exportProfileJson(p)), bests: { x: { score: -1 }, y: 'nope' } };
    const r = migrateProfile(bad);
    expect(r.ok && Object.keys(r.profile.bests)).toEqual([]);
  });

  it('blocks unlocking items when Picks balance is insufficient', () => {
    const p = createDefaultProfile();
    p.picks = 10;
    const res = unlockGearItem(p, 'body:zap');
    expect(res.ok).toBe(false);
    expect(p.picks).toBe(10);
    expect(p.unlocks).not.toContain('body:zap');
  });
});
