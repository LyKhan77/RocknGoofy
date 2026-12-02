export const CALIBRATION_MIN_MS = -200;
export const CALIBRATION_MAX_MS = 200;
export const CALIBRATION_TAPS_REQUIRED = 8;

export interface CalibrationResult {
  offsetMs: number;
  spreadMs: number;
  sampleCount: number;
}

/**
 * Given raw signed tap deltas (tapTimeSec - nearestBeatSec) in milliseconds,
 * computes a robust trimmed median offset clamped to [-200, 200] ms in 5 ms steps.
 *
 * Sign convention (matches GameSession.now = audioTime - startAt + syncOffset):
 * If the player consistently taps LATE (+40 ms after the audio beat), their output
 * has +40 ms latency, so syncOffset must be -40 ms (notes appear/judge 40 ms earlier).
 */
export function computeCalibrationOffset(rawDeltasMs: readonly number[]): CalibrationResult {
  const clean = rawDeltasMs
    .filter((n) => Number.isFinite(n) && Math.abs(n) <= 350)
    .sort((a, b) => a - b);

  if (clean.length === 0) {
    return { offsetMs: 0, spreadMs: 0, sampleCount: 0 };
  }

  // Trim highest and lowest outlier when we have >= 5 samples
  const trimmed = clean.length >= 5 ? clean.slice(1, -1) : clean;
  const mid = Math.floor(trimmed.length / 2);
  const medianDelta =
    trimmed.length % 2 === 1
      ? trimmed[mid]
      : (trimmed[mid - 1] + trimmed[mid]) * 0.5;

  // Invert sign: late tap (+delta) -> negative syncOffset
  const rawOffset = -medianDelta;
  const stepped = Math.round(rawOffset / 5) * 5;
  const offsetMs = Math.max(CALIBRATION_MIN_MS, Math.min(CALIBRATION_MAX_MS, stepped));
  const spreadMs = Math.round(trimmed[trimmed.length - 1] - trimmed[0]);

  return {
    offsetMs: offsetMs === 0 ? 0 : offsetMs, // avoid -0
    spreadMs,
    sampleCount: clean.length,
  };
}
