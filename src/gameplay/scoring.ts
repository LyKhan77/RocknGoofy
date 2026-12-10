import { DIFF, type DifficultyName, type JudgeCounts } from '../core/config';
import { DIAL_MAX, DIAL_START, effectiveMultiplier, stepDial, type CrowdStage } from './dial';
import { GRADE_SCORE, multiplierForCombo, type HitGrade } from './judgement';

/**
 * Pure score reducer: the only place score, combo, Amp dial and (later) Flow numbers change.
 * Live play and replays feed it the same events, so a run log re-scores to the same breakdown.
 */
export const RULESET_VERSION = 'rg-score-2';
export const HOLD_TICK_POINTS = 5;

export type ScoreEvent =
  | { k: 'hit'; t: number; note: number; lane: number; offsetMs: number; grade: HitGrade }
  | { k: 'miss'; t: number; note: number }
  | { k: 'holdTicks'; t: number; note: number; ticks: number } // cumulative ticks for that note
  | { k: 'holdBreak'; t: number; note: number }
  | { k: 'special'; t: number }
  | { k: 'end'; t: number };

export interface ScoreContext {
  diff: DifficultyName;
  bpm: number | null;
  flowEnabled: boolean;
}

export interface ScoreBreakdown {
  score: number;
  notes: number;
  holds: number;
  flowCashed: number;
  flowLost: number;
  peaks: number;
  maxCombo: number;
  counts: JudgeCounts;
  judged: number;
}

export interface ScoreState {
  score: number;
  combo: number;
  maxCombo: number;
  mult: number;
  counts: JudgeCounts;
  judged: number;
  dial: number;
  overdrive: boolean;
  crowdStage: CrowdStage;
  blown: boolean;
  holdTicks: Record<number, number>;
  breakdown: Omit<ScoreBreakdown, 'score' | 'maxCombo' | 'counts' | 'judged'>;
}

export type ScoreSignal = { k: 'overdriveOn' } | { k: 'overdriveOff' } | { k: 'blown' };

export function initScoreState(_ctx: ScoreContext): ScoreState {
  return {
    score: 0,
    combo: 0,
    maxCombo: 0,
    mult: 1,
    counts: { perfect: 0, great: 0, ok: 0, miss: 0 },
    judged: 0,
    dial: DIAL_START,
    overdrive: false,
    crowdStage: stepDial(DIAL_START, false, 0).crowdStage,
    blown: false,
    holdTicks: {},
    breakdown: { notes: 0, holds: 0, flowCashed: 0, flowLost: 0, peaks: 0 },
  };
}

function clone(s: ScoreState): ScoreState {
  return { ...s, counts: { ...s.counts }, holdTicks: { ...s.holdTicks }, breakdown: { ...s.breakdown } };
}

function setMult(s: ScoreState): void {
  s.mult = effectiveMultiplier(multiplierForCombo(s.combo), s.overdrive);
}

/** Amp dial change in meter units (0..100 scale), same as the 0.3.0 session. */
function addDial(s: ScoreState, meterUnits: number, sig: ScoreSignal[]): void {
  const res = stepDial(s.dial, s.overdrive, (meterUnits / 100) * DIAL_MAX);
  s.dial = res.dial;
  s.overdrive = res.overdrive;
  s.crowdStage = res.crowdStage;
  if (res.enteredOverdrive) {
    setMult(s);
    sig.push({ k: 'overdriveOn' });
  } else if (res.exitedOverdrive) {
    setMult(s);
    sig.push({ k: 'overdriveOff' });
  }
  if (res.blown && !s.blown) {
    s.blown = true;
    sig.push({ k: 'blown' });
  }
}

/** Resolve time-driven changes up to song time t (none yet; Flow windows end here). */
export function advance(s: ScoreState, _t: number, _ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] } {
  return { state: s, signals: [] };
}

export function applyScoreEvent(s0: ScoreState, e: ScoreEvent, ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] } {
  const s = clone(s0);
  const sig: ScoreSignal[] = [];
  const drain = DIFF[ctx.diff].drain;
  switch (e.k) {
    case 'hit': {
      const g = GRADE_SCORE[e.grade];
      s.judged++;
      s.counts[e.grade]++;
      s.combo++;
      if (s.combo > s.maxCombo) s.maxCombo = s.combo;
      setMult(s);
      const p = g.pts * s.mult;
      s.score += p;
      s.breakdown.notes += p;
      addDial(s, g.meter, sig);
      break;
    }
    case 'miss':
      s.judged++;
      s.counts.miss++;
      s.combo = 0;
      setMult(s);
      addDial(s, -6 * drain, sig);
      break;
    case 'holdTicks': {
      const prev = s.holdTicks[e.note] ?? 0;
      if (e.ticks > prev) {
        const p = (e.ticks - prev) * HOLD_TICK_POINTS * s.mult;
        s.score += p;
        s.breakdown.holds += p;
        s.holdTicks[e.note] = e.ticks;
      }
      break;
    }
    case 'holdBreak':
      s.combo = 0;
      setMult(s);
      addDial(s, -1 * drain, sig);
      break;
    case 'special':
    case 'end':
      break;
  }
  return { state: s, signals: sig };
}

export function breakdownOf(s: ScoreState): ScoreBreakdown {
  return { score: s.score, ...s.breakdown, maxCombo: s.maxCombo, counts: { ...s.counts }, judged: s.judged };
}
