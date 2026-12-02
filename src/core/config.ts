export const C_NAVY    = 0x0d1321;
export const C_CRIMSON = 0xba1200;
export const C_BONE    = 0xf2f4f3;
export const C_STEEL   = 0x467599;
export const LANE_COLORS: readonly number[] = [0x467599, 0xba1200, 0xf2f4f3, 0xe5a93b, 0x00d2ff];
export const C_DUSK    = 0x131a2e;
export const C_HORIZON = 0x2a1520;
export const C_ZENITH  = 0x090d18;

export const LANE_X: readonly number[] = [-3.2, -1.6, 0, 1.6, 3.2];
export const LANE_W      = 1.5;
export const TRAVEL_DIST = 34;
export const GEM_POOL    = 80;
export const TAIL_POOL   = 24;
export const PARTICLES   = 90;
export const CROWD       = 1200;

export type QualityName = 'low' | 'high';

export interface QualityConfig {
  readonly farCrowd: number;
  readonly palms: number;
  readonly phones: number;
  readonly stars: number;
  readonly wheelChase: boolean;
  readonly glows: boolean;
}

export const QUALITY: Record<QualityName, QualityConfig> = {
  low:  { farCrowd: 0,    palms: 16, phones: 200, stars: 200, wheelChase: false, glows: false },
  high: { farCrowd: 4000, palms: 36, phones: 900, stars: 500, wheelChase: true,  glows: true  },
};

export function resolveQualityName(): QualityName {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('rockgoofy.quality') === 'low') {
      return 'low';
    }
  } catch {
    /* private mode: fall through to high */
  }
  return 'high';
}

export const WIN_PERFECT = 0.045;
export const WIN_GREAT   = 0.090;
export const WIN_OK      = 0.140;

export type DifficultyName = 'easy' | 'medium' | 'hard';

export interface DifficultyConfig {
  readonly gap: number;
  readonly mult: number;
  readonly sustain: boolean;
  readonly chords: boolean;
  readonly approach: number;
  readonly maxSus: number;
  readonly window: number;
  readonly drain: number;
}

export const DIFF: Record<DifficultyName, DifficultyConfig> = {
  easy:   { gap: 0.42, mult: 2.50, sustain: false, chords: false, approach: 2.20, maxSus: 0,   window: 1.55, drain: 0.50 },
  medium: { gap: 0.32, mult: 2.15, sustain: true,  chords: false, approach: 1.95, maxSus: 1.4, window: 1.40, drain: 0.60 },
  hard:   { gap: 0.17, mult: 1.70, sustain: true,  chords: true,  approach: 1.50, maxSus: 2.2, window: 1.15, drain: 0.80 },
};

export type KeyScheme = 'ergo' | 'classic';

export const KEY_PRESETS: Record<KeyScheme, readonly string[]> = {
  ergo:    ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'],
  classic: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space'],
};

export const PAD_AXIS  = 24;
export const PAD_SLOTS = 28;

export type PadPreset = 'frets' | 'bumpers';

export const PAD_PRESETS: Record<PadPreset, readonly number[]> = {
  frets:   [0, 1, 2, 3, 4],
  bumpers: [4, 6, 0, 7, 5],
};

export type GamePhase = 'menu' | 'loading' | 'play' | 'paused' | 'over';

export interface JudgeCounts {
  perfect: number;
  great: number;
  ok: number;
  miss: number;
}

export interface ChartNote {
  time: number;
  lane: number;
  duration: number;
  isSustain: boolean;
  strength: number;
  hit: boolean;
  missed: boolean;
  holding: boolean;
  holdScored: number;
  holdEnd: number;
  broken: boolean;
}

export interface AudioScanResult {
  flux: Float32Array[];
  energy: Float32Array[];
  frames: number;
  frameSec: number;
}
