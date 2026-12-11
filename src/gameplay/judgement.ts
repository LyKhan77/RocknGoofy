import {
  DIFF,
  WIN_GREAT,
  WIN_OK,
  WIN_PERFECT,
  type ChartNote,
  type DifficultyName,
  type JudgeCounts,
} from '../core/config';

export type HitGrade = 'perfect' | 'great' | 'ok';

export interface HitOutcome {
  grade: HitGrade;
  pts: number;
  meter: number;
  label: string;
  color: string;
}

/** Points and Amp meter units per grade (shared by live judging and the score reducer). */
export const GRADE_SCORE: Record<HitGrade, { pts: number; meter: number }> = {
  perfect: { pts: 100, meter: 4 },
  great: { pts: 50, meter: 2 },
  ok: { pts: 25, meter: 1 },
};

export function judgeOffset(absDeltaSec: number, diffName: DifficultyName): HitOutcome | null {
  const w = DIFF[diffName].window;
  if (absDeltaSec > WIN_OK * w) return null;
  if (absDeltaSec <= WIN_PERFECT * w) {
    return { grade: 'perfect', ...GRADE_SCORE.perfect, label: 'PERFECT', color: '#f2f4f3' };
  }
  if (absDeltaSec <= WIN_GREAT * w) {
    return { grade: 'great', ...GRADE_SCORE.great, label: 'GREAT', color: '#00d2ff' };
  }
  return { grade: 'ok', ...GRADE_SCORE.ok, label: 'OK', color: '#e5a93b' };
}

export function findBestNote(
  chart: readonly ChartNote[],
  windowStart: number,
  lane: number,
  nowSec: number,
  diffName: DifficultyName,
): { index: number; absDelta: number } | null {
  const winOk = WIN_OK * DIFF[diffName].window;
  let bestIdx = -1;
  let bestAbs = 1e9;

  for (let i = windowStart; i < chart.length; i++) {
    const n = chart[i];
    if (n.time - nowSec > winOk) break;
    if (n.lane !== lane || n.hit || n.missed) continue;
    const a = Math.abs(n.time - nowSec);
    if (a <= winOk && a < bestAbs) {
      bestAbs = a;
      bestIdx = i;
    }
  }
  return bestIdx >= 0 ? { index: bestIdx, absDelta: bestAbs } : null;
}

export function multiplierForCombo(combo: number): 1 | 2 | 3 | 4 {
  return combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
}

export function clampMeter(meter: number, delta: number): number {
  return Math.max(0, Math.min(100, meter + delta));
}

export function computeAccuracyRatio(counts: JudgeCounts, judged: number, emptyDefault = 1): number {
  if (judged <= 0) return emptyDefault;
  return (counts.perfect + counts.great * 0.7 + counts.ok * 0.4) / judged;
}

export function computeAccuracyPercent(counts: JudgeCounts, judged: number, emptyDefault = 100): number {
  if (judged <= 0) return emptyDefault;
  return Math.round(computeAccuracyRatio(counts, judged, 0) * 100);
}

export function isHoldBroken(nowSec: number, noteStartSec: number, durationSec: number): boolean {
  if (durationSec <= 0) return false;
  return (nowSec - noteStartSec) / durationSec < 0.8;
}
