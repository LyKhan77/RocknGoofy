import type { RunLog } from '../gameplay/runLog';
import type { ScoreBreakdown } from '../gameplay/scoring';
import type {
  ChartNote,
  DifficultyName,
  GamePhase,
  JudgeCounts,
  KeyScheme,
  QualityMode,
  QualityProfile,
  QualityTier,
} from './config';

export interface GameState {
  phase: GamePhase;
  qualityMode: QualityMode;
  qualityTier: QualityTier;
  quality: QualityProfile;
  renderScale: number;
  diff: DifficultyName;
  scheme: KeyScheme;
  syncOffset: number;
  chart: ChartNote[];
  windowStart: number;
  buffer: AudioBuffer | null;
  backingBuffer: AudioBuffer | null;
  guitarBuffer: AudioBuffer | null;
  encoderDelaySec: number;
  chartSource: 'hand-authored' | 'auto-generated';
  songSubtitle: string;
  startAt: number;
  pausedAtCtx: number;
  songTime: number;
  songLen: number;
  volumeMusic: number;
  volumeSfx: number;
  volumeVoice: number;
  env: Float32Array[] | null;
  envRate: number;
  score: number;
  combo: number;
  best: number;
  mult: number;
  meter: number;
  dial: number;
  overdrive: boolean;
  crowdStage: 1 | 2 | 3 | 4 | 5;
  peakCrowdStage: 1 | 2 | 3 | 4 | 5;
  ampBlown: boolean;
  reduceFlashing: boolean;
  reduceShake: boolean;
  subtitles: boolean;
  subtitleSize: 'normal' | 'large';
  counts: JudgeCounts;
  totalNotes: number;
  judged: number;
  held: boolean[];
  activeSustain: (ChartNote | null)[];
  laneFlash: number[];
  bassLevel: number;
  midLevel: number;
  strobe: number;
  kick: number;
  snare: number;
  bassPrev: number;
  midPrev: number;
  bands: number[];
  blind: number;
  pyroFired: boolean;
  fileName: string;
  /** Song identity for scoring: built-in id, "demo", "tutorial" or "file:<name>". */
  songId: string;
  bpm: number | null;
  /** Last finished or failed run (kept in memory for a future upload). */
  lastRun: RunLog | null;
  scoreBreakdown: ScoreBreakdown | null;
  flashAlpha: number;
  padScreenVisible: boolean;
  dt: number;
  clock: number;
}

export function createStore(initialMode: QualityMode, initialProfile: QualityProfile): GameState {
  return {
    phase: 'menu',
    qualityMode: initialMode,
    qualityTier: initialProfile.tier,
    quality: initialProfile,
    renderScale: initialProfile.renderScale.max,
    diff: 'medium',
    scheme: 'ergo',
    syncOffset: 0,
    chart: [],
    windowStart: 0,
    buffer: null,
    backingBuffer: null,
    guitarBuffer: null,
    encoderDelaySec: 0,
    chartSource: 'hand-authored',
    songSubtitle: 'Live at the Festival',
    startAt: 0,
    pausedAtCtx: 0,
    songTime: 0,
    songLen: 0,
    volumeMusic: 0.78,
    volumeSfx: 0.75,
    volumeVoice: 0.88,
    env: null,
    envRate: 60,
    score: 0,
    combo: 0,
    best: 0,
    mult: 1,
    meter: 50,
    dial: 5.5,
    overdrive: false,
    crowdStage: 3,
    peakCrowdStage: 3,
    ampBlown: false,
    reduceFlashing: false,
    reduceShake: false,
    subtitles: true,
    subtitleSize: 'normal',
    counts: { perfect: 0, great: 0, ok: 0, miss: 0 },
    totalNotes: 0,
    judged: 0,
    held: [false, false, false, false, false],
    activeSustain: [null, null, null, null, null],
    laneFlash: [0, 0, 0, 0, 0],
    bassLevel: 0,
    midLevel: 0,
    strobe: 0,
    kick: 0,
    snare: 0,
    bassPrev: 0,
    midPrev: 0,
    bands: [0, 0, 0, 0, 0],
    blind: 0,
    pyroFired: false,
    fileName: '',
    songId: 'demo',
    bpm: null,
    lastRun: null,
    scoreBreakdown: null,
    flashAlpha: 0,
    padScreenVisible: false,
    dt: 0,
    clock: 0,
  };
}
