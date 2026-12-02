import { describe, expect, it } from 'vitest';
import { FrameGovernor } from '../../src/quality/frameGovernor';
import { classifyHardware } from '../../src/quality/gpuProbe';
import { QUALITY_PROFILES } from '../../src/quality/qualityProfile';

function pump(gov: FrameGovernor, frames: number, frameMs: number) {
  let last = gov.recordFrame(frameMs);
  for (let i = 1; i < frames; i++) last = gov.recordFrame(frameMs);
  return last;
}

describe('GpuProbe classifyHardware', () => {
  it('maps low-end, integrated, and discrete GPUs to appropriate tiers', () => {
    expect(classifyHardware({ renderer: 'ANGLE (Intel(R) UHD Graphics 620)', cores: 4, deviceMemoryGb: 8 })).toBe('low');
    expect(classifyHardware({ renderer: 'Google SwiftShader', cores: 8, deviceMemoryGb: 16 })).toBe('low');
    expect(classifyHardware({ renderer: 'ANGLE (Intel(R) Iris(R) Xe Graphics)', cores: 8, deviceMemoryGb: 16 })).toBe('high');
    expect(classifyHardware({ renderer: 'ANGLE (Intel(R) Iris(R) Xe Graphics)', cores: 4, deviceMemoryGb: 8 })).toBe('medium');
    expect(classifyHardware({ renderer: 'ANGLE (NVIDIA GeForce RTX 3050 Laptop GPU)', cores: 12, deviceMemoryGb: 16 })).toBe('high');
    expect(classifyHardware({ renderer: 'Unknown GPU', cores: 8, deviceMemoryGb: 4 })).toBe('low');
  });
});

describe('FrameGovernor', () => {
  it('ignores the first 60 warmup frames after scene change', () => {
    const gov = new FrameGovernor('auto', QUALITY_PROFILES.high);
    const res = pump(gov, 60, 40);
    expect(res.renderScale).toBe(1.0);
    expect(res.tierDownPending).toBe(false);
  });

  it('steps renderScale down after 2s over budget and queues tierDownPending after 5s at floor', () => {
    const gov = new FrameGovernor('auto', QUALITY_PROFILES.high);
    // Warmup 60 frames + 30 min window samples at 25 ms (> 16.67 * 1.15 = 19.17 ms)
    pump(gov, 90, 25);
    // 2s over budget = 80 frames at 25 ms -> scale drops 1.0 -> 0.95
    pump(gov, 85, 25);
    expect(gov.currentScale).toBeLessThan(1.0);

    // Keep over budget until it reaches floor (0.70 for high) and holds 5s
    pump(gov, 800, 25);
    expect(gov.currentScale).toBeCloseTo(QUALITY_PROFILES.high.renderScale.min, 2);
    expect(gov.hasPendingTierDown).toBe(true);

    // Boundary flush steps high -> medium and locks upgrades for 60s
    const next = gov.consumePendingTierDown();
    expect(next).toBe('medium');
    expect(gov.currentProfile.tier).toBe('medium');
    expect(gov.hasPendingTierDown).toBe(false);
    expect(gov.isUpgradeLocked).toBe(true);
  });

  it('steps renderScale back up after 5s well under budget', () => {
    const gov = new FrameGovernor('auto', QUALITY_PROFILES.high);
    // Drive scale down once
    pump(gov, 200, 25);
    const lowered = gov.currentScale;
    expect(lowered).toBeLessThan(1.0);

    // Now run fast (8 ms < 16.67 * 0.8 = 13.33 ms): drain 120-frame window + 5s (~650 frames)
    pump(gov, 800, 8);
    expect(gov.currentScale).toBeGreaterThan(lowered);
  });

  it('does not adjust scale in manual mode or while paused (tab hidden)', () => {
    const manual = new FrameGovernor('high', QUALITY_PROFILES.high);
    pump(manual, 400, 35);
    expect(manual.currentScale).toBe(1.0);
    expect(manual.hasPendingTierDown).toBe(false);

    const autoPaused = new FrameGovernor('auto', QUALITY_PROFILES.high);
    autoPaused.setPaused(true);
    pump(autoPaused, 400, 35);
    expect(autoPaused.currentScale).toBe(1.0);
  });
});
