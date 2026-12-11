import { describe, expect, it } from 'vitest';
import { KEY_PRESETS, PAD_PRESETS, SPECIAL_KEY, SPECIAL_PAD_BUTTON } from '../../src/core/config';
import { advance, FLOW_RULES, initScoreState, type ScoreContext, type ScoreEvent, type ScoreState } from '../../src/gameplay/scoring';
import { run } from './helpers/score';

const c: ScoreContext = { diff: 'medium', bpm: 120, flowEnabled: true };
const hot = (ctx = c): ScoreState => ({ ...initScoreState(ctx), dial: 10.5, overdrive: true, combo: 30, mult: 8 });
const ready = (s: ScoreState): ScoreState => ({ ...s, flow: { ...s.flow, phase: 'ready', cells: 16 } });
const p = (note: number, t = note * 0.25, grade: 'perfect' | 'great' | 'ok' = 'perfect'): ScoreEvent => ({ k: 'hit', t, note, lane: note % 5, offsetMs: 0, grade });
const miss = (note: number, t: number): ScoreEvent => ({ k: 'miss', t, note });
const start = (ctx = c, t = 10) => run([{ k: 'special', t }], ctx, ready(hot(ctx)));

describe('Adrenaline Flow rules', () => {
  it('fills one cell per Perfect/Great only while in Overdrive', () => {
    const cold = run(Array.from({ length: 10 }, (_, i) => p(i)), c);
    expect(cold.s.flow.cells).toBe(0);
    const warm = run([...Array.from({ length: 15 }, (_, i) => p(i)), p(15, 4, 'ok')], c, hot());
    expect(warm.s.flow.cells).toBe(15);
    const full = run([p(16, 5, 'great')], c, warm.s);
    expect(full.s.flow.phase).toBe('ready');
    expect(full.sig.filter((x) => x.k === 'flowReady')).toHaveLength(1);
  });

  it('ignores SPECIAL before READY and while active', () => {
    expect(run([{ k: 'special', t: 1 }], c, hot()).s.flow.phase).toBe('charging');
    const active = start().s;
    const again = run([{ k: 'special', t: 11 }], c, active);
    expect(again.s.flow.endsAt).toBe(active.flow.endsAt);
    expect(again.sig.some((x) => x.k === 'flowStart')).toBe(false);
  });

  it('starts BLAZE for 32 beats at the song BPM', () => {
    const { s, sig } = start({ ...c, bpm: 100 }); // 32 x 0.6 s = 19.2 s
    expect(s.flow.phase).toBe('active');
    expect(s.flow.step).toBe(1);
    expect(s.flow.endsAt).toBeCloseTo(29.2, 6);
    expect(sig).toContainEqual({ k: 'flowStart', step: 1 });
  });

  it('uses 16 s when the BPM is unknown', () => {
    expect(start({ ...c, bpm: null }).s.flow.endsAt).toBeCloseTo(26, 6);
  });

  it('banks the bonus and cashes out exactly at the end of the window', () => {
    const a = run([p(1, 11)], c, start().s).s;
    expect(a.score - start().s.score).toBe(800);
    expect(a.flow.bank).toBe(800);
    expect(advance(a, 25.999, c).signals.some((x) => x.k === 'flowCash')).toBe(false);
    const done = advance(a, 26, c);
    expect(done.signals).toContainEqual({ k: 'flowCash', amount: 800, next: 2 });
    expect(done.state.score).toBe(a.score + 800);
    expect(done.state.flow).toMatchObject({ phase: 'charging', cells: 0, step: 2, bank: 0 });
    expect(done.state.breakdown.flowCashed).toBe(800);
  });

  it('adds nothing to the bank for hold ticks after the window', () => {
    const a = run([p(1, 11)], c, start().s).s;
    const after = run([{ k: 'holdTicks', t: 26.5, note: 1, ticks: 10 }], c, a).s;
    expect(after.breakdown.flowCashed).toBe(800);
    expect(after.flow.bank).toBe(0);
  });

  for (const diff of ['easy', 'medium', 'hard'] as const) {
    it(`breaks on the ${FLOW_RULES.budget[diff]}th error on ${diff}`, () => {
      const ctx = { ...c, diff };
      const banked = run([p(1, 11)], ctx, start(ctx).s).s;
      const n = FLOW_RULES.budget[diff];
      const before = run(Array.from({ length: n - 1 }, (_, i) => miss(2 + i, 12 + i * 0.1)), ctx, banked);
      expect(before.s.flow.phase).toBe('active');
      const { s, sig } = run([miss(50, 14)], ctx, before.s);
      expect(sig).toContainEqual({ k: 'flowBreak', lost: 800 });
      expect(s.dial).toBe(5.5);
      expect(s.overdrive).toBe(false);
      expect(s.flow).toMatchObject({ phase: 'charging', cells: 0, step: 1, bank: 0 });
      expect(s.breakdown.flowLost).toBe(800);
    });
  }

  it('relays BLAZE, QUAKE, SIREN, VOLT, then a x3 Full Band Peak, then back to BLAZE', () => {
    let s = hot();
    const steps: number[] = [];
    for (let i = 0; i < 6; i++) {
      const t0 = 100 * i;
      s = run([{ k: 'special', t: t0 }], c, ready(s)).s;
      steps.push(s.flow.step);
      const before = s.score;
      s = run([p(1000 + i, t0 + 1)], c, s).s;
      if (s.flow.step === 5) expect(s.flow.bank).toBe(2 * (s.score - before));
      s = advance(s, t0 + 50, c).state;
    }
    expect(steps).toEqual([1, 2, 3, 4, 5, 1]);
    expect(s.breakdown.peaks).toBe(1);
  });

  it('cashes out automatically when the song ends mid-Flow', () => {
    const a = run([p(1, 11)], c, start().s).s;
    expect(run([{ k: 'end', t: 15 }], c, a).sig).toContainEqual({ k: 'flowCash', amount: 800, next: 2 });
  });

  it('loses the bank when the AMP blows mid-Flow', () => {
    const a = { ...run([p(1, 11)], c, start().s).s, dial: 0.2, overdrive: false };
    const { s, sig } = run([miss(2, 12)], c, a);
    expect(sig.some((x) => x.k === 'blown')).toBe(true);
    expect(sig).toContainEqual({ k: 'flowBreak', lost: 800 });
    expect(s.breakdown.flowLost).toBe(800);
  });

  it('never charges or starts when Flow is disabled (tutorial)', () => {
    const off = { ...c, flowEnabled: false };
    const s = run([...Array.from({ length: 20 }, (_, i) => p(i)), { k: 'special', t: 9 }], off, hot(off)).s;
    expect(s.flow).toMatchObject({ phase: 'charging', cells: 0 });
  });

  it('keeps SPECIAL off every lane binding', () => {
    for (const keys of Object.values(KEY_PRESETS)) expect(keys).not.toContain(SPECIAL_KEY);
    for (const pads of Object.values(PAD_PRESETS)) expect(pads).not.toContain(SPECIAL_PAD_BUTTON);
  });
});
