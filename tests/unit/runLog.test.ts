import { describe, expect, it } from 'vitest';
import { breakdownOf, RULESET_VERSION, type ScoreEvent } from '../../src/gameplay/scoring';
import { chartId, replayRun, type RunLog } from '../../src/gameplay/runLog';
import { run } from './helpers/score';

const chart = [
  { time: 1, lane: 0, duration: 0 },
  { time: 1.5, lane: 2, duration: 0.4 },
  { time: 2, lane: 4, duration: 0 },
];

describe('run log', () => {
  it('replays a run to the same breakdown as live play', () => {
    const events: ScoreEvent[] = [
      { k: 'hit', t: 1, note: 0, lane: 0, offsetMs: 12, grade: 'perfect' },
      { k: 'hit', t: 1.5, note: 1, lane: 2, offsetMs: -20, grade: 'great' },
      { k: 'holdTicks', t: 1.7, note: 1, ticks: 4 },
      { k: 'miss', t: 2.2, note: 2 },
      { k: 'end', t: 3 },
    ];
    const ctx = { diff: 'medium' as const, bpm: 120, flowEnabled: true };
    const live = breakdownOf(run(events, ctx).s);
    const log: RunLog = {
      schema: 1,
      rulesetVersion: RULESET_VERSION,
      chartId: chartId('voltage-overload', 'medium', chart),
      songId: 'voltage-overload',
      diff: 'medium',
      bpm: 120,
      flowEnabled: true,
      rankable: true,
      events,
      final: live,
    };
    expect(replayRun(log)).toEqual(live);
  });

  it('gives a stable 16-hex chartId that changes when a note moves 1 ms', () => {
    const a = chartId('voltage-overload', 'medium', chart);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(chartId('voltage-overload', 'medium', chart)).toBe(a);
    expect(chartId('voltage-overload', 'medium', [{ ...chart[0], time: 1.001 }, chart[1], chart[2]])).not.toBe(a);
    expect(chartId('voltage-overload', 'hard', chart)).not.toBe(a);
  });
});
