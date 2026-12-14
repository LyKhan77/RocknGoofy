export const C_NAVY    = 0x0d1321;
export const C_CRIMSON = 0xba1200;
export const C_BONE    = 0xf2f4f3;
export const C_STEEL   = 0x467599;
export const LANE_COLORS: readonly number[] = [0x467599, 0xba1200, 0xf2f4f3, 0xe5a93b, 0x00d2ff];
export const C_DUSK    = 0x131a2e;
export const C_HORIZON = 0x3a1626;
export const C_ZENITH  = 0x090d18;

export const LANE_X: readonly number[] = [-3.2, -1.6, 0, 1.6, 3.2];
export const LANE_W      = 1.5;
export const TRAVEL_DIST = 34;
export const GEM_POOL    = 80;
export const TAIL_POOL   = 24;
export const PARTICLES   = 90;
export const CROWD       = 1200;

export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';
export type QualityMode = 'auto' | QualityTier;
export type BloomMode = 'off' | 'half' | 'full';

/** Garment material path per tier (spec §5.7): toon on Low, PBR on Medium, PBR + fabric maps on High/Ultra. */
export type GarmentMaterialTier = 'toon' | 'pbr' | 'pbrMapped';

export interface QualityProfile {
  readonly tier: QualityTier;
  readonly targetFps: 30 | 60;
  readonly renderScale: { readonly min: number; readonly max: number };
  readonly maxDpr: number;
  readonly msaaSamples: 0 | 4;
  readonly bloom: BloomMode;
  readonly bloomRadius: number;
  readonly crowd: {
    readonly featured: number;
    readonly instanced: number;
    readonly far: number;
    readonly updateEvery: 1 | 2 | 3;
  };
  readonly phones: number;
  readonly stars: number;
  readonly palms: number;
  readonly wheelChase: boolean;
  readonly glows: boolean;
  readonly ledHz: number;
  readonly dynamicLights: number;
  readonly garmentMaterial: GarmentMaterialTier;
  readonly blinders: boolean;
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

/** SPECIAL (start Adrenaline Flow): a key and a pad button no lane preset uses. */
export const SPECIAL_KEY = 'Enter';
export const SPECIAL_PAD_BUTTON = 8; // Back / View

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
