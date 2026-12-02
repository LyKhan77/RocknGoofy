import { describe, expect, it } from 'vitest';
import chartRaw from '../../public/assets/songs/voltage-overload/chart.json';
import { BUILTIN_SONGS, hydrateChartNotes, validateSongChart } from '../../src/audio/songCatalog';

describe('Built-in Song Catalog & Hand-Authored Chart', () => {
  it('validates voltage-overload chart.json on disk with sorted notes across Easy/Medium/Hard', () => {
    const chart = validateSongChart(chartRaw);
    expect(chart).not.toBeNull();
    expect(chart!.id).toBe(BUILTIN_SONGS[0].id);
    expect(chart!.bpm).toBe(148);
    expect(chart!.tracks.backing).toBe('/assets/songs/voltage-overload/backing.ogg');
    expect(chart!.tracks.guitar).toBe('/assets/songs/voltage-overload/guitar.ogg');

    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const notes = hydrateChartNotes(chart!.difficulties[diff]);
      expect(notes.length).toBeGreaterThanOrEqual(200);
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        expect(n.lane).toBeGreaterThanOrEqual(0);
        expect(n.lane).toBeLessThanOrEqual(4);
        expect(n.time).toBeGreaterThanOrEqual(0);
        if (i > 0) expect(n.time).toBeGreaterThanOrEqual(notes[i - 1].time);
      }
    }
    expect(chart!.difficulties.medium.length).toBeGreaterThan(chart!.difficulties.easy.length);
    expect(chart!.difficulties.hard.length).toBeGreaterThan(chart!.difficulties.medium.length);
  });

  it('rejects malformed song chart payloads at trust boundary', () => {
    expect(validateSongChart(null)).toBeNull();
    expect(validateSongChart({ schemaVersion: 2 })).toBeNull();
    expect(validateSongChart({ schemaVersion: 1, id: 'x' })).toBeNull();
  });
});
