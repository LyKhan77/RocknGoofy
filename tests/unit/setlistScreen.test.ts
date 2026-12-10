import { describe, expect, it } from 'vitest';
import { reelDuration } from '../../src/ui/setlistScreen';

describe('tape rack reels', () => {
  it('turns one reel revolution every 4 beats of the song', () => {
    expect(reelDuration(120)).toBe('2.00s');
    expect(reelDuration(148)).toBe('1.62s');
    expect(reelDuration(78)).toBe('3.08s');
  });
});
