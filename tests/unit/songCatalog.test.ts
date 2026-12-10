/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import chartRaw from '../../public/assets/songs/voltage-overload/chart.json';
import { BUILTIN_SONGS, hydrateChartNotes, previewUrl, validateSongChart } from '../../src/audio/songCatalog';

const chartFiles = import.meta.glob('../../public/assets/songs/*/chart.json', { eager: true, import: 'default' });
const stemFiles = new Set(Object.keys(import.meta.glob('../../public/assets/songs/*/*.ogg')));

describe('Built-in Song Catalog & Hand-Authored Chart', () => {
  it('validates voltage-overload chart.json on disk with sorted notes across Easy/Medium/Hard', () => {
    const chart = validateSongChart(chartRaw);
    expect(chart).not.toBeNull();
    expect(chart!.id).toBe('voltage-overload');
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

  it('every builtin song has a valid chart and stems on disk', () => {
    for (const meta of BUILTIN_SONGS) {
      const chartPath = '../../public/' + meta.chartUrl.replace(/^\.\//, '');
      expect(chartFiles[chartPath], chartPath).toBeDefined();
      const chart = validateSongChart(chartFiles[chartPath]);
      expect(chart, meta.id).not.toBeNull();
      expect(chart!.id).toBe(meta.id);
      expect(chart!.bpm).toBe(meta.bpm);
      for (const track of [chart!.tracks.backing, chart!.tracks.guitar]) {
        expect(stemFiles.has('../../public' + track), track).toBe(true);
      }
      const preview = '../../public/' + previewUrl(meta).replace(/^\.\//, '');
      expect(stemFiles.has(preview), preview).toBe(true);
      for (const diff of ['easy', 'medium', 'hard'] as const) {
        const notes = chart!.difficulties[diff];
        expect(notes.length, `${meta.id} ${diff}`).toBeGreaterThan(0);
        // One assertion per difficulty: per-note expects (~100k for 13 songs) starve parallel suites.
        const bad = notes.filter(
          (n, i) =>
            n.l < 0 || n.l > 4 || n.t < 1.5 || n.t + (n.d ?? 0) > chart!.durationSec || (i > 0 && n.t < notes[i - 1].t),
        );
        expect(bad, `${meta.id} ${diff}`).toEqual([]);
      }
    }
  });

  it('setlist order follows tiers', () => {
    const order = ['warmup', 'main', 'headliner', 'encore'];
    const ranks = BUILTIN_SONGS.map((s) => order.indexOf(s.tier));
    expect(ranks.every((r) => r >= 0)).toBe(true);
    ranks.forEach((r, i) => {
      if (i > 0) expect(r).toBeGreaterThanOrEqual(ranks[i - 1]);
    });
  });

  it('rejects malformed song chart payloads at trust boundary', () => {
    expect(validateSongChart(null)).toBeNull();
    expect(validateSongChart({ schemaVersion: 2 })).toBeNull();
    expect(validateSongChart({ schemaVersion: 1, id: 'x' })).toBeNull();
  });
});
