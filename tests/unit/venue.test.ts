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

  it('ships CC0 ground textures within the 3 MB budget', () => {
    const tex = manifestRaw.assets.filter((a) => a.kind === 'texture') as unknown as { bytes: number; provenance: { license: string } }[];
    expect(tex.length).toBeGreaterThanOrEqual(6);
    for (const t of tex) expect(t.provenance.license).toBe('CC0');
    expect(tex.reduce((n, t) => n + t.bytes, 0)).toBeLessThanOrEqual(3_000_000);
  });
});
