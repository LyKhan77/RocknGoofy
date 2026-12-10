import { describe, expect, it } from 'vitest';
import { resultRows } from '../../src/ui/resultRows';

describe('resultRows', () => {
  it('lists the score breakdown with grouped numbers', () => {
    const rows = resultRows({
      score: 150200,
      notes: 98000,
      holds: 4200,
      flowCashed: 48000,
      flowLost: 31600,
      peaks: 1,
      maxCombo: 212,
      counts: { perfect: 300, great: 40, ok: 5, miss: 9 },
      judged: 354,
    });
    expect(rows).toEqual([
      ['Notes', '98,000'],
      ['Holds', '4,200'],
      ['Flow Cashed', '48,000'],
      ['Flow Lost', '31,600'],
      ['Peaks', '1'],
    ]);
  });
});
