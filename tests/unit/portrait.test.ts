import { describe, expect, it } from 'vitest';
import { DEFAULT_KIKI_SPEC } from '../../src/characters/characterSpec';
import { PortraitRenderer } from '../../src/render/portraitRenderer';

describe('Segment thumbnails (Task 18)', () => {
  it('returns an empty thumb and never throws when no WebGL/document is available', () => {
    const p = new PortraitRenderer();
    expect(p.renderSegmentThumb(DEFAULT_KIKI_SPEC, 'top', 'hoodie')).toBe('');
    expect(p.renderSegmentThumb(DEFAULT_KIKI_SPEC, 'shoes', 'kneeBoots')).toBe('');
    expect(p.pump()).toBe(false);
  });
});
