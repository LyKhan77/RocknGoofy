import type { ChartNote, DifficultyName } from '../core/config';

export interface SerializedChartNote {
  /** Time in seconds from song start (after encoderDelayMs compensation). */
  t: number;
  /** Lane index 0..4. */
  l: number;
  /** Sustain duration in seconds (0 for tap note). */
  d?: number;
}

export interface SongChartFile {
  schemaVersion: 1;
  id: string;
  title: string;
  artist: string;
  bpm: number;
  durationSec: number;
  encoderDelayMs: number;
  tracks: {
    backing: string;
    guitar: string;
  };
  difficulties: Record<DifficultyName, SerializedChartNote[]>;
}

export interface BuiltinSongMeta {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  chartUrl: string;
  isHandAuthored: boolean;
  /** Setlist section; BUILTIN_SONGS is ordered warmup → main → headliner → encore. */
  tier: 'warmup' | 'main' | 'headliner' | 'encore';
  stars: 1 | 2 | 3;
}

export type SongTier = BuiltinSongMeta['tier'];

export const BUILTIN_SONGS: readonly BuiltinSongMeta[] = [
  {
    id: 'garage-day-parade',
    title: 'Garage Day Parade',
    artist: 'The Tin Can Kids',
    bpm: 120,
    chartUrl: './assets/songs/garage-day-parade/chart.json',
    isHandAuthored: true,
    tier: 'warmup',
    stars: 1,
  },
  {
    id: 'voltage-overload',
    title: 'Voltage Overload',
    artist: 'Kiki Voltage & The Goofs',
    bpm: 148,
    chartUrl: './assets/songs/voltage-overload/chart.json',
    isHandAuthored: true,
    tier: 'main',
    stars: 2,
  },
];

/** Convert leading `/assets/...` paths to relative `./assets/...` for itch.io subpath portability. */
export function resolveRelativeAssetUrl(url: string): string {
  return url.startsWith('/') ? '.' + url : url;
}

export function validateSongChart(raw: unknown): SongChartFile | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1) return null;
  if (typeof o.id !== 'string' || typeof o.title !== 'string' || typeof o.bpm !== 'number') return null;
  const tracks = o.tracks as Record<string, unknown> | undefined;
  if (!tracks || typeof tracks.backing !== 'string' || typeof tracks.guitar !== 'string') return null;
  const diffs = o.difficulties as Record<string, unknown> | undefined;
  if (!diffs || !Array.isArray(diffs.easy) || !Array.isArray(diffs.medium) || !Array.isArray(diffs.hard)) {
    return null;
  }
  return o as unknown as SongChartFile;
}

export function hydrateChartNotes(notes: readonly SerializedChartNote[]): ChartNote[] {
  return notes
    .filter((n) => typeof n.t === 'number' && n.t >= 0 && typeof n.l === 'number' && n.l >= 0 && n.l <= 4)
    .map((n) => {
      const dur = typeof n.d === 'number' && n.d > 0.05 ? n.d : 0;
      return {
        time: n.t,
        lane: n.l | 0,
        duration: dur,
        isSustain: dur > 0,
        strength: 1,
        hit: false,
        missed: false,
        holding: false,
        holdScored: 0,
        holdEnd: 0,
        broken: false,
      };
    })
    .sort((a, b) => a.time - b.time || a.lane - b.lane);
}

export async function fetchSongChart(url: string): Promise<SongChartFile> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch song chart (${res.status})`);
  const json: unknown = await res.json();
  const valid = validateSongChart(json);
  if (!valid) throw new Error('Invalid song chart schema');
  return valid;
}
