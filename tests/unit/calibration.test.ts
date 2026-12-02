import { describe, expect, it } from 'vitest';
import { computeCalibrationOffset } from '../../src/audio/calibration';
import { buildTutorialLesson } from '../../src/gameplay/tutorial';

describe('Latency Calibration Wizard & Interactive Tutorial', () => {
  it('computes trimmed median offset with inverted sign, outlier rejection, and 5ms snapping', () => {
    // Player consistently taps +42 ms late -> syncOffset should be -40 ms (notes appear earlier)
    const late = computeCalibrationOffset([-180, 38, 41, 42, 43, 44, 40, 290]);
    expect(late.offsetMs).toBe(-40);
    expect(late.sampleCount).toBe(8);
    expect(late.spreadMs).toBeLessThanOrEqual(10);

    // Player taps early (-30 ms) -> positive +30 ms offset
    const early = computeCalibrationOffset([-31, -29, -30, -28, -32]);
    expect(early.offsetMs).toBe(30);

    // Clamps to [-200, 200] ms and ignores invalid >350ms spikes
    const clamped = computeCalibrationOffset([240, 250, 260, 245, 255, 999]);
    expect(clamped.offsetMs).toBe(-200);
    expect(clamped.sampleCount).toBe(5);
  });

  it('builds a deterministic tutorial lesson covering all 5 lanes, sustains, and 3 cues', () => {
    const lesson = buildTutorialLesson();
    expect(lesson.cues).toHaveLength(3);
    const lanes = new Set(lesson.notes.map((n) => n.lane));
    expect(lanes.size).toBe(5);
    expect(lesson.notes.some((n) => n.isSustain && n.duration >= 1.0)).toBe(true);
    for (let i = 1; i < lesson.notes.length; i++) {
      expect(lesson.notes[i].time).toBeGreaterThanOrEqual(lesson.notes[i - 1].time);
    }
  });
});
