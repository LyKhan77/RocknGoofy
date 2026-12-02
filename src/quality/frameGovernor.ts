import type { QualityMode, QualityProfile, QualityTier } from '../core/config';
import { QUALITY_PROFILES, stepTierDown } from './qualityProfile';

export interface GovernorDecision {
  renderScaleChanged: boolean;
  renderScale: number;
  tierDownPending: boolean;
}

const WINDOW_SIZE = 120;
const WARMUP_FRAMES = 60;
const SCALE_STEP = 0.05;
const SCALE_HARD_FLOOR = 0.60;
const DOWN_HOLD_SEC = 2.0;
const UP_HOLD_SEC = 5.0;
const TIER_DOWN_HOLD_SEC = 5.0;
const TIER_UPGRADE_LOCK_SEC = 60.0;

/**
 * Runtime Dynamic Resolution Scaling (DRS) + song-boundary tier governor.
 * Implements docs/tech/graphics-scalability.md §5 deterministically.
 */
export class FrameGovernor {
  private mode: QualityMode;
  private profile: QualityProfile;
  private renderScale: number;
  private readonly samples: number[] = [];
  private warmupRemaining = WARMUP_FRAMES;
  private overBudgetSec = 0;
  private underBudgetSec = 0;
  private floorOverBudgetSec = 0;
  private tierDownPending = false;
  private tierLockRemainingSec = 0;
  private paused = false;

  constructor(mode: QualityMode, profile: QualityProfile) {
    this.mode = mode;
    this.profile = profile;
    this.renderScale = profile.renderScale.max;
  }

  get currentProfile(): QualityProfile {
    return this.profile;
  }

  get currentScale(): number {
    return this.renderScale;
  }

  get hasPendingTierDown(): boolean {
    return this.tierDownPending;
  }

  get isUpgradeLocked(): boolean {
    return this.tierLockRemainingSec > 0;
  }

  setMode(mode: QualityMode, profile: QualityProfile): void {
    this.mode = mode;
    this.profile = profile;
    this.renderScale = profile.renderScale.max;
    this.tierDownPending = false;
    this.resetWindow();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  notifySceneChange(): void {
    this.resetWindow();
  }

  private resetWindow(): void {
    this.samples.length = 0;
    this.warmupRemaining = WARMUP_FRAMES;
    this.overBudgetSec = 0;
    this.underBudgetSec = 0;
    this.floorOverBudgetSec = 0;
  }

  private minScale(): number {
    return Math.max(SCALE_HARD_FLOOR, this.profile.renderScale.min);
  }

  private computeP95(): number {
    const sorted = this.samples.slice().sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  }

  recordFrame(frameMs: number): GovernorDecision {
    if (this.paused || this.mode !== 'auto') {
      return {
        renderScaleChanged: false,
        renderScale: this.renderScale,
        tierDownPending: this.tierDownPending,
      };
    }

    const dtSec = Math.min(0.1, Math.max(0, frameMs / 1000));
    if (this.tierLockRemainingSec > 0) {
      this.tierLockRemainingSec = Math.max(0, this.tierLockRemainingSec - dtSec);
    }

    if (this.warmupRemaining > 0) {
      this.warmupRemaining--;
      return {
        renderScaleChanged: false,
        renderScale: this.renderScale,
        tierDownPending: this.tierDownPending,
      };
    }

    this.samples.push(frameMs);
    if (this.samples.length > WINDOW_SIZE) this.samples.shift();

    if (this.samples.length < 30) {
      return {
        renderScaleChanged: false,
        renderScale: this.renderScale,
        tierDownPending: this.tierDownPending,
      };
    }

    const targetMs = 1000 / this.profile.targetFps;
    const p95 = this.computeP95();
    const minScale = this.minScale();
    const maxScale = this.profile.renderScale.max;
    let changed = false;

    if (p95 > targetMs * 1.15) {
      this.underBudgetSec = 0;
      if (this.renderScale > minScale + 1e-4) {
        this.overBudgetSec += dtSec;
        this.floorOverBudgetSec = 0;
        if (this.overBudgetSec >= DOWN_HOLD_SEC) {
          this.renderScale = Math.max(minScale, Math.round((this.renderScale - SCALE_STEP) * 100) / 100);
          this.overBudgetSec = 0;
          changed = true;
        }
      } else {
        this.overBudgetSec = 0;
        this.floorOverBudgetSec += dtSec;
        if (this.floorOverBudgetSec >= TIER_DOWN_HOLD_SEC && stepTierDown(this.profile.tier) !== null) {
          this.tierDownPending = true;
        }
      }
    } else if (p95 < targetMs * 0.80) {
      this.overBudgetSec = 0;
      this.floorOverBudgetSec = 0;
      if (this.renderScale < maxScale - 1e-4) {
        this.underBudgetSec += dtSec;
        if (this.underBudgetSec >= UP_HOLD_SEC) {
          this.renderScale = Math.min(maxScale, Math.round((this.renderScale + SCALE_STEP) * 100) / 100);
          this.underBudgetSec = 0;
          changed = true;
        }
      }
    } else {
      this.overBudgetSec = 0;
      this.underBudgetSec = 0;
      this.floorOverBudgetSec = 0;
    }

    return {
      renderScaleChanged: changed,
      renderScale: this.renderScale,
      tierDownPending: this.tierDownPending,
    };
  }

  /**
   * Apply any queued tier step-down safely at a song boundary (menu, pause, result).
   * Returns the new tier if changed, otherwise null.
   */
  consumePendingTierDown(): QualityTier | null {
    if (!this.tierDownPending || this.mode !== 'auto') return null;
    const nextTier = stepTierDown(this.profile.tier);
    this.tierDownPending = false;
    if (!nextTier) return null;
    this.profile = QUALITY_PROFILES[nextTier];
    this.renderScale = this.profile.renderScale.max;
    this.tierLockRemainingSec = TIER_UPGRADE_LOCK_SEC;
    this.resetWindow();
    return nextTier;
  }
}
