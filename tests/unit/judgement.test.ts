import { describe, expect, it } from 'vitest';
import type { ChartNote } from '../../src/core/config';
import {
  clampMeter,
  computeAccuracyPercent,
  findBestNote,
  isHoldBroken,
  judgeOffset,
  multiplierForCombo,
} from '../../src/gameplay/judgement';

function makeNote(overrides: Partial<ChartNote>): ChartNote {
  return {
    time: 1.0,
    lane: 0,
    duration: 0,
    isSustain: false,
    strength: 1,
    hit: false,
    missed: false,
    holding: false,
    holdScored: 0,
    holdEnd: 0,
    broken: false,
    ...overrides,
  };
}

describe('judgement', () => {
  it('grades timing offsets scaled by difficulty window', () => {
    // hard window = 1.15 -> perfect <= 0.05175, great <= 0.1035, ok <= 0.161
    expect(judgeOffset(0.05, 'hard')?.grade).toBe('perfect');
    expect(judgeOffset(0.08, 'hard')?.grade).toBe('great');
    expect(judgeOffset(0.15, 'hard')?.grade).toBe('ok');
    expect(judgeOffset(0.17, 'hard')).toBeNull();

    // easy window = 1.55 -> perfect <= 0.06975
    expect(judgeOffset(0.065, 'easy')?.grade).toBe('perfect');
  });

  it('finds closest unjudged note in target lane within ok window', () => {
    const chart = [
      makeNote({ time: 1.0, lane: 0, hit: true }),
      makeNote({ time: 1.05, lane: 1 }),
      makeNote({ time: 1.12, lane: 0 }),
      makeNote({ time: 1.18, lane: 0 }),
    ];
    const best = findBestNote(chart, 0, 0, 1.16, 'medium');
    expect(best?.index).toBe(3);
    expect(best?.absDelta).toBeCloseTo(0.02, 5);
  });

  it('computes combo multipliers at 10, 20, and 30 streak thresholds', () => {
    expect(multiplierForCombo(0)).toBe(1);
    expect(multiplierForCombo(9)).toBe(1);
    expect(multiplierForCombo(10)).toBe(2);
    expect(multiplierForCombo(20)).toBe(3);
    expect(multiplierForCombo(30)).toBe(4);
    expect(multiplierForCombo(99)).toBe(4);
  });

  it('clamps rock meter to [0, 100] and computes weighted accuracy', () => {
    expect(clampMeter(98, 5)).toBe(100);
    expect(clampMeter(2, -10)).toBe(0);
    expect(computeAccuracyPercent({ perfect: 0, great: 0, ok: 0, miss: 0 }, 0)).toBe(100);
    expect(computeAccuracyPercent({ perfect: 2, great: 1, ok: 1, miss: 1 }, 5)).toBe(62);
  });

  it('flags broken sustain holds released before 80% completion', () => {
    expect(isHoldBroken(1.5, 1.0, 1.0)).toBe(true);
    expect(isHoldBroken(1.85, 1.0, 1.0)).toBe(false);
    expect(isHoldBroken(1.1, 1.0, 0)).toBe(false);
  });
});
