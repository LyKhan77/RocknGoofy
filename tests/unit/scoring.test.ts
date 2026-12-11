import { describe, expect, it } from 'vitest';
import type { ScoreContext, ScoreEvent } from '../../src/gameplay/scoring';
import { run as runWith } from './helpers/score';

const ctx: ScoreContext = { diff: 'medium', bpm: 120, flowEnabled: false };
const run = (events: ScoreEvent[], c: ScoreContext = ctx) => runWith(events, c);
const hit = (n: number, grade: 'perfect' | 'great' | 'ok' = 'perfect'): ScoreEvent => ({ k: 'hit', t: n * 0.5, note: n, lane: n % 5, offsetMs: 0, grade });
const perfects = (n: number) => Array.from({ length: n }, (_, i) => hit(i));

describe('score reducer keeps the 0.3.0 rules', () => {
  it('scores 11 perfects as 1300 and enters Overdrive on the 11th', () => {
    const { s, sig } = run(perfects(11));
    expect(s.score).toBe(1300);
    expect(s.overdrive).toBe(true);
    expect(s.mult).toBe(4);
    expect(s.dial).toBeCloseTo(5.5 + 11 * 0.44, 6);
    expect(sig.filter((x) => x.k === 'overdriveOn')).toHaveLength(1);
  });

  it('pays the 12th perfect at x4 under Overdrive', () => {
    expect(run(perfects(12)).s.score).toBe(1700);
  });

  it('resets combo and drains the AMP on a miss', () => {
    const { s } = run([hit(0), hit(1), { k: 'miss', t: 2, note: 2 }]);
    expect(s.combo).toBe(0);
    expect(s.mult).toBe(1);
    expect(s.score).toBe(200);
    expect(s.dial).toBeCloseTo(5.5 + 0.88 - 0.396, 6);
    expect(s.counts.miss).toBe(1);
    expect(s.judged).toBe(3);
  });

  it('pays hold ticks at 5 x mult once per tick', () => {
    const { s } = run([
      hit(0),
      { k: 'holdTicks', t: 0.1, note: 0, ticks: 2 },
      { k: 'holdTicks', t: 0.15, note: 0, ticks: 2 },
      { k: 'holdTicks', t: 0.2, note: 0, ticks: 4 },
    ]);
    expect(s.score).toBe(120);
    expect(s.breakdown.holds).toBe(20);
  });

  it('breaks a hold: combo 0 and -1 x drain on the AMP', () => {
    const { s } = run([hit(0), { k: 'holdBreak', t: 0.3, note: 0 }]);
    expect(s.combo).toBe(0);
    expect(s.dial).toBeCloseTo(5.5 + 0.44 - 0.066, 6);
  });

  it('scores great and ok at 50 and 25', () => {
    expect(run([hit(0, 'great'), hit(1, 'ok')]).s.score).toBe(75);
  });

  it('signals blown when the AMP reaches 0', () => {
    const misses: ScoreEvent[] = Array.from({ length: 11 }, (_, i) => ({ k: 'miss', t: i, note: i }));
    const { s, sig } = run(misses, { ...ctx, diff: 'hard' });
    expect(s.blown).toBe(true);
    expect(sig.some((x) => x.k === 'blown')).toBe(true);
  });
});
