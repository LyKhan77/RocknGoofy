import { describe, expect, it } from 'vitest';
import { BUILTIN_SONGS } from '../../src/audio/songCatalog';
import { uniqueArtists } from '../../src/ui/creditsScreen';

describe('credits roll', () => {
  it('lists each fictional band once, in setlist order', () => {
    expect(uniqueArtists([{ artist: 'A' }, { artist: 'B' }, { artist: 'A' }])).toEqual(['A', 'B']);
    const all = uniqueArtists(BUILTIN_SONGS);
    expect(all.filter((a) => a === 'Kiki Voltage & The Goofs')).toHaveLength(1);
    expect(all).toHaveLength(12);
    expect(all[0]).toBe('The Tin Can Kids');
  });
});
