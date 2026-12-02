import { describe, expect, it } from 'vitest';
import { getLocale, setLocale, t } from '../../src/core/i18n';
import {
  crowdStageForDial,
  DIAL_MAX,
  DIAL_START,
  effectiveMultiplier,
  FlashRateLimiter,
  stepDial,
} from '../../src/gameplay/dial';

describe('Amp-to-11 Dial, Overdrive hysteresis, and Crowd Energy Ladder', () => {
  it('enters Overdrive at >= 10 and stays in Overdrive until < 9 (hysteresis)', () => {
    const enter = stepDial(9.6, false, 0.5);
    expect(enter.dial).toBeCloseTo(10.1);
    expect(enter.overdrive).toBe(true);
    expect(enter.enteredOverdrive).toBe(true);
    expect(enter.crowdStage).toBe(5);
    expect(enter.zone).toBe('overdrive');

    // Dipping to 9.2 stays in Overdrive because exit threshold is < 9
    const hold = stepDial(enter.dial, enter.overdrive, -0.9);
    expect(hold.dial).toBeCloseTo(9.2);
    expect(hold.overdrive).toBe(true);
    expect(hold.exitedOverdrive).toBe(false);
    expect(hold.crowdStage).toBe(5);

    // Dropping below 9 exits Overdrive cleanly
    const exit = stepDial(hold.dial, hold.overdrive, -0.5);
    expect(exit.dial).toBeCloseTo(8.7);
    expect(exit.overdrive).toBe(false);
    expect(exit.exitedOverdrive).toBe(true);
    expect(exit.crowdStage).toBe(4);
  });

  it('clamps to [0, 11] and marks blown when dial hits 0', () => {
    const maxed = stepDial(10.5, true, 5);
    expect(maxed.dial).toBe(DIAL_MAX);
    expect(maxed.blown).toBe(false);

    const blown = stepDial(1.0, false, -2.5);
    expect(blown.dial).toBe(0);
    expect(blown.blown).toBe(true);
    expect(blown.crowdStage).toBe(1);
    expect(blown.zone).toBe('cold');
  });

  it('maps dial values to all 5 crowd energy stages and doubles multiplier in Overdrive', () => {
    expect(crowdStageForDial(1.0, false)).toBe(1);
    expect(crowdStageForDial(3.0, false)).toBe(2);
    expect(crowdStageForDial(DIAL_START, false)).toBe(3);
    expect(crowdStageForDial(8.5, false)).toBe(4);
    expect(crowdStageForDial(9.2, true)).toBe(5);

    expect(effectiveMultiplier(4, false)).toBe(4);
    expect(effectiveMultiplier(4, true)).toBe(8);
    expect(effectiveMultiplier(2, true)).toBe(4);
  });

  it('enforces WCAG 2.3.1 <= 3 flashes/sec and suppresses strobes under Reduce Flashing', () => {
    const limiter = new FlashRateLimiter();
    // Simulate rapid strobe requests every 50 ms across 1 second
    let normalFlashes = 0;
    for (let ms = 0; ms < 1000; ms += 50) {
      if (limiter.request(ms / 1000, 1.0, false) > 0) normalFlashes++;
    }
    expect(normalFlashes).toBeLessThanOrEqual(3);

    limiter.reset();
    let safeFlashes = 0;
    let maxIntensity = 0;
    for (let ms = 0; ms < 1000; ms += 50) {
      const v = limiter.request(ms / 1000, 1.0, true);
      if (v > 0) {
        safeFlashes++;
        maxIntensity = Math.max(maxIntensity, v);
      }
    }
    expect(safeFlashes).toBeLessThanOrEqual(1);
    expect(maxIntensity).toBeLessThanOrEqual(0.15);
  });

  it('resolves i18n keys cleanly for EN and ID locales', () => {
    const prev = getLocale();
    setLocale('en');
    expect(t('judge.perfect')).toBe('SHRED!');
    expect(t('crowd.5')).toContain('STAGE INVASION');

    setLocale('id');
    expect(t('callout.ampBlown')).toBe('AMP MELEDAK!');
    expect(t('crowd.5')).toContain('SERBU PANGGUNG');
    setLocale(prev);
  });
});
