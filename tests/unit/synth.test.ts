import { describe, expect, it } from 'vitest';
import { synthesizeDemoPcm } from '../../src/audio/synth';

describe('synth', () => {
  it('renders normalized stereo PCM within [-1, 1] with Haas stereo difference', () => {
    const { left, right, length } = synthesizeDemoPcm(22050, 2, () => 0.42);
    expect(length).toBe(44100);
    let maxAbs = 0;
    let diffEnergy = 0;
    for (let i = 0; i < length; i++) {
      maxAbs = Math.max(maxAbs, Math.abs(left[i]), Math.abs(right[i]));
      diffEnergy += Math.abs(left[i] - right[i]);
    }
    expect(maxAbs).toBeGreaterThan(0.5);
    expect(maxAbs).toBeLessThanOrEqual(1.0);
    expect(diffEnergy).toBeGreaterThan(10);
  });
});
