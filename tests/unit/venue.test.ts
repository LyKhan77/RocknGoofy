import { describe, expect, it } from 'vitest';
import manifestRaw from '../../public/assets/manifest.json';
import { FESTIVAL_VENUE_SPEC, isTierAtLeast, validateVenueSpec } from '../../src/venue/venueSpec';

describe('VenueSpec & Assets Manifest QC', () => {
  it('validates FESTIVAL_VENUE_SPEC schema and tier gating', () => {
    const valid = validateVenueSpec(FESTIVAL_VENUE_SPEC);
    expect(valid).not.toBeNull();
    expect(valid!.id).toBe('festival');
    expect(valid!.pyroNozzles.length).toBeGreaterThanOrEqual(2);
    expect(valid!.props.length).toBeGreaterThanOrEqual(8);

    expect(isTierAtLeast('low', 'low')).toBe(true);
    expect(isTierAtLeast('low', 'medium')).toBe(false);
    expect(isTierAtLeast('high', 'medium')).toBe(true);
    expect(isTierAtLeast('ultra', 'high')).toBe(true);
    expect(validateVenueSpec({ schemaVersion: 1 })).toBeNull();
  });

  it('validates public/assets/manifest.json schema, QC pass flags, and model triangle budgets', () => {
    expect(manifestRaw.schemaVersion).toBe(1);
    expect(Array.isArray(manifestRaw.assets)).toBe(true);
    const models = manifestRaw.assets.filter((a) => a.kind === 'model');
    expect(models.length).toBeGreaterThanOrEqual(4);
    for (const a of manifestRaw.assets) {
      expect(a.qc.passed).toBe(true);
      expect(typeof a.provenance.aiGenerated).toBe('boolean');
      if (a.kind === 'model') {
        expect((a as { triangles: number }).triangles).toBeLessThanOrEqual(5000);
      }
    }
  });

  it('ships the six hero GLBs within budget and wires them into the spec', () => {
    const hero = ['food-truck', 'foh-tower', 'tour-bus', 'stage2-tent', 'art-amp-knob', 'art-pick-tower'];
    const entries = hero.map((k) => manifestRaw.assets.find((a) => a.id === `prop.${k}`) as unknown as { triangles: number; bytes: number } | undefined);
    let total = 0;
    for (const e of entries) {
      expect(e).toBeDefined();
      expect(e!.triangles).toBeLessThanOrEqual(3000);
      expect(e!.bytes).toBeLessThanOrEqual(600_000);
      total += e!.bytes;
    }
    expect(total).toBeLessThanOrEqual(3_600_000);
    for (const p of FESTIVAL_VENUE_SPEC.props.filter((q) => hero.includes(q.kind))) {
      expect(p.glbUrl, p.id).toBe(`./assets/models/${p.kind}.glb`);
    }
  });

  it('keeps the four stage prop GLBs light enough for a fast first load', () => {
    const stage = ['amp-stack', 'speaker-tower', 'road-case', 'pyro-canister'];
    let total = 0;
    // manifest bytes are checked against the real files by scripts/validate-manifest.mjs on every build
    for (const k of stage) {
      const bytes = (manifestRaw.assets.find((a) => a.id === `prop.${k}`) as unknown as { bytes: number }).bytes;
      expect(bytes, k).toBeLessThanOrEqual(750_000);
      total += bytes;
    }
    expect(total).toBeLessThanOrEqual(2_600_000);
  });

  it('ships CC0 ground textures within the 3 MB budget', () => {
    const tex = manifestRaw.assets.filter((a) => a.kind === 'texture') as unknown as { bytes: number; provenance: { license: string } }[];
    expect(tex.length).toBeGreaterThanOrEqual(6);
    for (const t of tex) expect(t.provenance.license).toBe('CC0');
    expect(tex.reduce((n, t) => n + t.bytes, 0)).toBeLessThanOrEqual(3_000_000);
  });
});
