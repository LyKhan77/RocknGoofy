// Shared by the scoring, runLog and flow tests (never import a test file from another test file).
import { applyScoreEvent, initScoreState, type ScoreContext, type ScoreEvent, type ScoreSignal, type ScoreState } from '../../../src/gameplay/scoring';

export function run(events: ScoreEvent[], c: ScoreContext, from?: ScoreState) {
  let s = from ?? initScoreState(c);
  const sig: ScoreSignal[] = [];
  for (const e of events) {
    const r = applyScoreEvent(s, e, c);
    s = r.state;
    sig.push(...r.signals);
  }
  return { s, sig };
}
