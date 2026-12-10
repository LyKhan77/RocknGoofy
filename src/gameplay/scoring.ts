import { DIFF, type DifficultyName, type JudgeCounts } from '../core/config';
import type { FlowStep } from '../core/flowElements';
import { DIAL_MAX, DIAL_START, effectiveMultiplier, stepDial, type CrowdStage } from './dial';
import { GRADE_SCORE, multiplierForCombo, type HitGrade } from './judgement';

/**
 * Pure score reducer: the only place score, combo, Amp dial and (later) Flow numbers change.
 * Live play and replays feed it the same events, so a run log re-scores to the same breakdown.
 */
export const RULESET_VERSION = 'rg-score-2';
export const HOLD_TICK_POINTS = 5;

/** Adrenaline Flow (Band Relay) tuning, all in one place. */
export const FLOW_RULES = {
  cells: 16,
  beats: 32,
  fallbackSec: 16,
  mult: { relay: 2, peak: 3 },
  budget: { easy: 7, medium: 6, hard: 5 } as Record<DifficultyName, number>,
  breakDial: DIAL_START,
} as const;

export interface FlowState {
  phase: 'charging' | 'ready' | 'active';
  cells: number;
  step: FlowStep;
  bank: number;
  errors: number;
  endsAt: number;
  startedAt: number;
}

export interface FlowSnapshot {
  phase: FlowState['phase'];
  cells: number;
  step: FlowStep;
  bank: number;
  errors: number;
  budget: number;
  progress: number;
}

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
  flow: FlowState;
}

export type ScoreSignal =
  | { k: 'overdriveOn' }
  | { k: 'overdriveOff' }
  | { k: 'blown' }
  | { k: 'flowReady' }
  | { k: 'flowStart'; step: FlowStep }
  | { k: 'flowCash'; amount: number; next: FlowStep }
  | { k: 'flowBreak'; lost: number };

function idleFlow(step: FlowStep): FlowState {
  return { phase: 'charging', cells: 0, step, bank: 0, errors: 0, endsAt: 0, startedAt: 0 };
}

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
    flow: idleFlow(1),
  };
}

function clone(s: ScoreState): ScoreState {
  return { ...s, counts: { ...s.counts }, holdTicks: { ...s.holdTicks }, breakdown: { ...s.breakdown }, flow: { ...s.flow } };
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

function flowMult(step: FlowStep): number {
  return step === 5 ? FLOW_RULES.mult.peak : FLOW_RULES.mult.relay;
}

/** Points earned while a Flow is active also grow the bank by the Flow bonus share. */
function bankBonus(s: ScoreState, p: number): void {
  if (s.flow.phase === 'active') s.flow.bank += p * (flowMult(s.flow.step) - 1);
}

function cashOut(s: ScoreState, sig: ScoreSignal[]): void {
  const amount = s.flow.bank;
  const next: FlowStep = s.flow.step === 5 ? 1 : ((s.flow.step + 1) as FlowStep);
  s.score += amount;
  s.breakdown.flowCashed += amount;
  if (s.flow.step === 5) s.breakdown.peaks++;
  s.flow = idleFlow(next);
  sig.push({ k: 'flowCash', amount, next });
}

/** Bank lost and relay back to the drummer; a break by mistakes also drops the Amp back to normal. */
function breakFlow(s: ScoreState, sig: ScoreSignal[], resetAmp: boolean): void {
  const lost = s.flow.bank;
  s.breakdown.flowLost += lost;
  s.flow = idleFlow(1);
  sig.push({ k: 'flowBreak', lost });
  if (resetAmp) {
    const wasOverdrive = s.overdrive;
    const res = stepDial(FLOW_RULES.breakDial, false, 0);
    s.dial = res.dial;
    s.overdrive = false;
    s.crowdStage = res.crowdStage;
    setMult(s);
    if (wasOverdrive) sig.push({ k: 'overdriveOff' });
  }
}

/** A mistake (miss or broken hold) during an active Flow. */
function flowError(s: ScoreState, sig: ScoreSignal[], ctx: ScoreContext): void {
  if (s.flow.phase !== 'active') return;
  if (s.blown) breakFlow(s, sig, false);
  else if (++s.flow.errors >= FLOW_RULES.budget[ctx.diff]) breakFlow(s, sig, true);
}

function resolveTime(s: ScoreState, t: number, sig: ScoreSignal[]): void {
  if (s.flow.phase === 'active' && t >= s.flow.endsAt) cashOut(s, sig);
}

/** Resolve time-driven changes up to song time t: an active Flow cashes out when its window ends. */
export function advance(s: ScoreState, t: number, _ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] } {
  if (s.flow.phase !== 'active' || t < s.flow.endsAt) return { state: s, signals: [] };
  const n = clone(s);
  const sig: ScoreSignal[] = [];
  resolveTime(n, t, sig);
  return { state: n, signals: sig };
}

export function flowSnapshot(s: ScoreState, t: number, ctx: ScoreContext): FlowSnapshot {
  const f = s.flow;
  const span = f.endsAt - f.startedAt;
  return {
    phase: f.phase,
    cells: f.cells,
    step: f.step,
    bank: f.bank,
    errors: f.errors,
    budget: FLOW_RULES.budget[ctx.diff],
    progress: f.phase === 'active' && span > 0 ? Math.max(0, Math.min(1, (t - f.startedAt) / span)) : 0,
  };
}

export function applyScoreEvent(s0: ScoreState, e: ScoreEvent, ctx: ScoreContext): { state: ScoreState; signals: ScoreSignal[] } {
  const s = clone(s0);
  const sig: ScoreSignal[] = [];
  const drain = DIFF[ctx.diff].drain;
  resolveTime(s, e.t, sig);
  switch (e.k) {
    case 'hit': {
      const g = GRADE_SCORE[e.grade];
      const wasOverdrive = s.overdrive;
      s.judged++;
      s.counts[e.grade]++;
      s.combo++;
      if (s.combo > s.maxCombo) s.maxCombo = s.combo;
      setMult(s);
      const p = g.pts * s.mult;
      s.score += p;
      s.breakdown.notes += p;
      bankBonus(s, p);
      addDial(s, g.meter, sig);
      if (ctx.flowEnabled && s.flow.phase === 'charging' && wasOverdrive && e.grade !== 'ok') {
        if (++s.flow.cells >= FLOW_RULES.cells) {
          s.flow.cells = FLOW_RULES.cells;
          s.flow.phase = 'ready';
          sig.push({ k: 'flowReady' });
        }
      }
      break;
    }
    case 'miss':
      s.judged++;
      s.counts.miss++;
      s.combo = 0;
      setMult(s);
      addDial(s, -6 * drain, sig);
      flowError(s, sig, ctx);
      break;
    case 'holdTicks': {
      const prev = s.holdTicks[e.note] ?? 0;
      if (e.ticks > prev) {
        const p = (e.ticks - prev) * HOLD_TICK_POINTS * s.mult;
        s.score += p;
        s.breakdown.holds += p;
        bankBonus(s, p);
        s.holdTicks[e.note] = e.ticks;
      }
      break;
    }
    case 'holdBreak':
      s.combo = 0;
      setMult(s);
      addDial(s, -1 * drain, sig);
      flowError(s, sig, ctx);
      break;
    case 'special':
      if (ctx.flowEnabled && s.flow.phase === 'ready') {
        const dur = ctx.bpm && ctx.bpm > 0 ? (FLOW_RULES.beats * 60) / ctx.bpm : FLOW_RULES.fallbackSec;
        s.flow = { ...s.flow, phase: 'active', cells: 0, bank: 0, errors: 0, startedAt: e.t, endsAt: e.t + dur };
        sig.push({ k: 'flowStart', step: s.flow.step });
      }
      break;
    case 'end':
      if (s.flow.phase === 'active') cashOut(s, sig);
      break;
  }
  return { state: s, signals: sig };
}

export function breakdownOf(s: ScoreState): ScoreBreakdown {
  return { score: s.score, ...s.breakdown, maxCombo: s.maxCombo, counts: { ...s.counts }, judged: s.judged };
}
