import type { ChartNote, DifficultyName } from '../core/config';
import { applyScoreEvent, breakdownOf, initScoreState, type ScoreBreakdown, type ScoreEvent } from './scoring';

/** Everything needed to re-score a run elsewhere (future leaderboard/multiplayer verification). */
export interface RunLog {
  schema: 1;
  rulesetVersion: string;
  chartId: string;
  songId: string;
  diff: DifficultyName;
  bpm: number | null;
  flowEnabled: boolean;
  rankable: boolean;
  events: ScoreEvent[];
  final: ScoreBreakdown;
}

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;

/** Chart identity: FNV-1a 64 over song, difficulty and every note (ms precision). Identity, not security. */
export function chartId(
  songId: string,
  diff: DifficultyName,
  chart: readonly Pick<ChartNote, 'time' | 'lane' | 'duration'>[],
): string {
  let text = `${songId}|${diff}|`;
  for (const n of chart) text += `${Math.round(n.time * 1000)}:${n.lane}:${Math.round(n.duration * 1000)};`;
  let h = FNV_OFFSET;
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * FNV_PRIME) & MASK_64;
  }
  return h.toString(16).padStart(16, '0');
}

export function replayRun(log: RunLog): ScoreBreakdown {
  const ctx = { diff: log.diff, bpm: log.bpm, flowEnabled: log.flowEnabled };
  let s = initScoreState(ctx);
  for (const e of log.events) s = applyScoreEvent(s, e, ctx).state;
  return breakdownOf(s);
}
