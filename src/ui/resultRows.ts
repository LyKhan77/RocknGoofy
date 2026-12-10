import type { ScoreBreakdown } from '../gameplay/scoring';

/** Result-screen breakdown rows (label, formatted value) in display order. */
export function resultRows(b: ScoreBreakdown): [label: string, value: string][] {
  const n = (v: number) => v.toLocaleString('en-US');
  return [
    ['Notes', n(b.notes)],
    ['Holds', n(b.holds)],
    ['Flow Cashed', n(b.flowCashed)],
    ['Flow Lost', n(b.flowLost)],
    ['Peaks', n(b.peaks)],
  ];
}
