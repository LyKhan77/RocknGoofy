import { describe, expect, it } from 'vitest';
import { buildChart, buildEnvelope, fft, scanAudio } from '../../src/audio/analyzer';
import { DIFF } from '../../src/core/config';
import { synthesizeDemoPcm } from '../../src/audio/synth';

describe('analyzer', () => {
  it('computes accurate FFT magnitude peak for a pure sine wave', () => {
    const N = 256;
    const bin = 8;
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      re[i] = Math.cos((2 * Math.PI * bin * i) / N);
    }
    fft(re, im);
    const peakMag = Math.hypot(re[bin], im[bin]);
    expect(peakMag).toBeCloseTo(N / 2, 2);
    expect(Math.hypot(re[bin + 1], im[bin + 1])).toBeLessThan(1e-3);
  });

  it('scans synthesized demo riff and respects difficulty density + sustain rules', async () => {
    const sr = 22050;
    const { left, right, length } = synthesizeDemoPcm(sr, 6, () => 0.5);
    const scan = await scanAudio({
      sampleRate: sr,
      numberOfChannels: 2,
      length,
      getChannelData: (c) => (c === 0 ? left : right),
    });

    const easy = buildChart(scan, 'easy');
    const medium = buildChart(scan, 'medium');
    const hard = buildChart(scan, 'hard');

    expect(easy.length).toBeGreaterThan(0);
    expect(hard.length).toBeGreaterThanOrEqual(easy.length);
    // Easy disables sustains completely
    expect(easy.every((n) => !n.isSustain)).toBe(true);

    // Every non-chord note respects difficulty gap
    for (let i = 1; i < medium.length; i++) {
      expect(medium[i].time - medium[i - 1].time).toBeGreaterThanOrEqual(DIFF.medium.gap - 1e-6);
    }

    // Envelope has 5 normalized bands in [0, 1]
    const env = buildEnvelope(scan);
    expect(env).toHaveLength(5);
    for (const band of env) {
      expect(band.length).toBeGreaterThan(0);
      for (let i = 0; i < band.length; i++) {
        expect(band[i]).toBeGreaterThanOrEqual(0);
        expect(band[i]).toBeLessThanOrEqual(1.0001);
      }
    }
  });
});
