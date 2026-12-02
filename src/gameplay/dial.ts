export const DIAL_MIN = 0;
export const DIAL_MAX = 11;
export const DIAL_START = 5.5;
export const OVERDRIVE_ENTER = 10;
export const OVERDRIVE_EXIT = 9;

/** WCAG 2.3.1 safety floor: never exceed 3 flashes per second (334 ms minimum interval). */
export const MAX_FLASHES_PER_SEC = 3;
export const MIN_FLASH_INTERVAL_SEC = 1 / MAX_FLASHES_PER_SEC;

export type DialZone = 'cold' | 'warm' | 'hot' | 'overdrive';
export type CrowdStage = 1 | 2 | 3 | 4 | 5;

export interface DialStepResult {
  dial: number;
  overdrive: boolean;
  enteredOverdrive: boolean;
  exitedOverdrive: boolean;
  crowdStage: CrowdStage;
  zone: DialZone;
  blown: boolean;
}

export function clampDial(value: number): number {
  return Math.max(DIAL_MIN, Math.min(DIAL_MAX, value));
}

export function nextOverdriveState(dial: number, wasOverdrive: boolean): boolean {
  if (wasOverdrive) return dial >= OVERDRIVE_EXIT;
  return dial >= OVERDRIVE_ENTER;
}

export function dialZoneFor(dial: number, overdrive: boolean): DialZone {
  if (overdrive || dial >= OVERDRIVE_ENTER) return 'overdrive';
  if (dial >= 7) return 'hot';
  if (dial >= 3) return 'warm';
  return 'cold';
}

export function crowdStageForDial(dial: number, overdrive: boolean): CrowdStage {
  if (overdrive) return 5;
  if (dial >= 8) return 4;
  if (dial >= 5.5) return 3;
  if (dial >= 2.5) return 2;
  return 1;
}

export function stepDial(currentDial: number, wasOverdrive: boolean, delta: number): DialStepResult {
  const dial = clampDial(currentDial + delta);
  const overdrive = nextOverdriveState(dial, wasOverdrive);
  return {
    dial,
    overdrive,
    enteredOverdrive: !wasOverdrive && overdrive,
    exitedOverdrive: wasOverdrive && !overdrive,
    crowdStage: crowdStageForDial(dial, overdrive),
    zone: dialZoneFor(dial, overdrive),
    blown: dial <= 0,
  };
}

/** Base combo multiplier (1..4) gets doubled during Overdrive (up to 8x). */
export function effectiveMultiplier(baseComboMult: 1 | 2 | 3 | 4, overdrive: boolean): number {
  return overdrive ? baseComboMult * 2 : baseComboMult;
}

/**
 * Enforces WCAG 2.3.1 <= 3 flashes/sec globally, and suppresses strobe peaks
 * cleanly when "Reduce Flashing" accessibility mode is enabled.
 */
export class FlashRateLimiter {
  private lastFlashAt = -10;

  reset(): void {
    this.lastFlashAt = -10;
  }

  /**
   * Returns allowed strobe intensity (0..1). Under normal mode enforces <= 3 Hz;
   * under reduceFlashing caps gentle glow to <= 0.15 at <= 1 Hz.
   */
  request(nowSec: number, requestedIntensity: number, reduceFlashing: boolean): number {
    if (requestedIntensity <= 0) return 0;
    const minGap = reduceFlashing ? 1.0 : MIN_FLASH_INTERVAL_SEC;
    if (nowSec - this.lastFlashAt < minGap) return 0;
    this.lastFlashAt = nowSec;
    return reduceFlashing ? Math.min(0.15, requestedIntensity * 0.2) : Math.min(1, requestedIntensity);
  }
}
