import { describe, expect, it } from 'vitest';
import { pushLoadingStep } from '../../src/ui/loadingSteps';

describe('song loading steps', () => {
  it('appends new step text and ignores repeats of the current step', () => {
    expect(pushLoadingStep([], 'A')).toEqual(['A']);
    expect(pushLoadingStep(['A'], 'A')).toEqual(['A']);
    expect(pushLoadingStep(['A'], 'B')).toEqual(['A', 'B']);
  });
});
