import { describe, expect, it } from 'vitest';
import { fitScale, nextPoster } from '../../src/ui/menuFence';

describe('menu fence', () => {
  it('scales the 1280x720 poster cluster to fit the viewport', () => {
    expect(fitScale(1280, 720)).toBe(1);
    expect(fitScale(1036, 695)).toBeCloseTo(0.809, 3);
    expect(fitScale(1920, 1080)).toBe(1.5);
  });

  it('walks poster neighbours like the D2 mockup layout', () => {
    expect(nextPoster('btnSetlist', 'right')).toBe('btnDemo');
    expect(nextPoster('btnSetlist', 'left')).toBe('btnSetlist');
    expect(nextPoster('btnDemo', 'down')).toBe('btnBand');
    expect(nextPoster('btnPick', 'down')).toBe('btnOptions');
    expect(nextPoster('btnGear', 'down')).toBe('btnTutorial');
  });

  it('can always step back the way it came', () => {
    for (const [from, dir, back] of [
      ['btnDemo', 'right', 'left'],
      ['btnPick', 'right', 'left'],
      ['btnBand', 'up', 'down'],
    ] as const) {
      expect(nextPoster(nextPoster(from, dir), back)).toBe(from);
    }
  });
});
