import type { FlowSnapshot, ScoreBreakdown } from '../gameplay/scoring';
import type { FlowStep } from './flowElements';
import type { DifficultyName, KeyScheme, PadPreset, QualityMode } from './config';
import type { Locale } from './i18n';

/** Character Creator tabs (Layout A, spec §5.5); also the creator camera framing keys. */
export type CreatorTab = 'build' | 'head' | 'top' | 'bottom' | 'feet';

export type ScreenId =
  | 'boot'
  | 'photo'
  | 'menu'
  | 'setlist'
  | 'options'
  | 'loading'
  | 'result'
  | 'pad'
  | 'band'
  | 'creator'
  | 'gear'
  | 'calibration'
  | 'credits'
  | null;

export type NpcSlotRole = 'vocalist' | 'bassist' | 'drummer';
export type GearTabId = 'guitar' | 'neck' | 'profile';

export interface AppEvents {
  // User / UI actions
  'action:startBuiltinSong': { songId: string };
  'action:startTutorial': void;
  'action:openCalibration': void;
  'action:applyCalibration': { offsetMs: number };
  'action:openCredits': void;
  'action:startDemo': void;
  'action:loadFile': { file: File };
  'action:setVolumes': { music?: number; sfx?: number; voice?: number };
  'volumes:updated': void;
  'audio:uiClick': void;
  'action:restart': void;
  'action:toMenu': void;
  'action:togglePause': void;
  'action:setDiff': { diff: DifficultyName };
  'action:setQualityMode': { mode: QualityMode };
  'action:setScheme': { scheme: KeyScheme };
  'action:setSyncOffset': { seconds: number };
  'action:showPadScreen': void;
  'action:hidePadScreen': void;
  'action:applyPreset': { preset: KeyScheme | PadPreset };
  'action:armBind': { lane: number };
  'action:cancelBind': void;
  'action:testRumble': void;

  // Band Lineup & Character Creator actions
  'action:openBand': void;
  'action:closeBand': void;
  'action:rerollNpc': { role: NpcSlotRole };
  'action:toggleLockNpc': { role: NpcSlotRole };
  'action:rerollAllNpcs': void;
  'action:openCreator': void;
  'action:closeCreator': void;
  'action:updateGuitarist': { field: string; value: string | number | null };
  /** Layout A segment tab; also drives the creator camera framing. */
  'action:setCreatorTab': { tab: CreatorTab };
  /** Hover/focus try-on of one field; null drops the preview and restores the saved look. */
  'action:previewGuitarist': { field: string; value: string | number | null } | null;
  /** Gamepad LB (-1) / RB (+1) pressed outside gameplay. */
  'input:padShoulder': { dir: -1 | 1 };
  /** Gamepad D-pad step (dx, dy) and A/confirm, emitted outside gameplay for menu grids. */
  'input:padNav': { dx: number; dy: number };
  'input:padConfirm': void;
  /** SPECIAL pressed during play (Enter / pad Back): start Adrenaline Flow when READY. */
  'input:special': void;
  'input:padBack': void;
  'action:resetGuitarist': void;
  'action:rotatePreview': { delta: number };
  'band:updated': void;

  // Gear, Instruments, NeckSkin, and Profile
  'action:openGear': void;
  'action:closeGear': void;
  'action:setGearTab': { tab: GearTabId };
  'action:updateGuitar': { field: string; value: string | number };
  'action:updateNeckSkin': { field: string; value: string | boolean };
  'action:unlockGear': { itemId: string };
  'action:exportProfile': void;
  'action:importProfile': { text: string };
  'gear:updated': { statusMessage?: string };
  'neckSkin:updated': { laneColors: readonly string[] };
  'song:ended': {
    songKey: string;
    score: number;
    accRatio: number;
    cleared: boolean;
    chartId: string;
    rulesetVersion: string;
    breakdown: ScoreBreakdown;
    rankable: boolean;
  };

  // Accessibility & Photosensitivity
  'action:ackPhoto': { enableSafeMode: boolean };
  'action:setAccessibility': {
    reduceFlashing?: boolean;
    reduceShake?: boolean;
    subtitles?: boolean;
    subtitleSize?: 'normal' | 'large';
    locale?: Locale;
  };
  'accessibility:updated': void;

  // Input lane events
  'input:laneDown': { lane: number };
  'input:laneUp': { lane: number };
  'input:bindsChanged': { keys: readonly string[]; pads: readonly (number | null)[]; armed: number | null };
  'input:padBadge': { name: string | null };
  'input:rumbleResult': { text: string };

  // Gameplay -> UI & FX
  'screen:show': { screen: ScreenId };
  'loading:progress': { text: string; pct: number };
  'hud:visible': { on: boolean };
  'hud:pause': { paused: boolean };
  'hud:dirty': void;
  'hud:rage': { on: boolean };
  'hud:overdrive': { on: boolean };
  'flow:state': FlowSnapshot;
  'flow:start': { step: FlowStep };
  'flow:cash': { amount: number; next: FlowStep };
  'flow:break': { lost: number };
  'hud:ampBlown': { on: boolean };
  'hud:subtitle': { text: string };
  'hud:judge': { text: string; color: string };
  'result:show': {
    title: string;
    color: string;
    shadow: string;
    subtitle: string;
    grade?: string;
    picksEarned?: number;
    peakCrowdStage?: 1 | 2 | 3 | 4 | 5;
  };
  'fx:burst': { lane: number; count: number; color: number };
  'fx:pyro': void;
  'fx:confetti': void;
  'fx:lightning': void;
  'fx:ampBlown': void;
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof AppEvents, Set<Handler<unknown>>>();

  on<K extends keyof AppEvents>(event: K, handler: Handler<AppEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => this.off(event, handler);
  }

  off<K extends keyof AppEvents>(event: K, handler: Handler<AppEvents[K]>): void {
    this.listeners.get(event)?.delete(handler as Handler<unknown>);
  }

  emit<K extends keyof AppEvents>(
    event: K,
    ...args: AppEvents[K] extends void ? [] : [AppEvents[K]]
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    const payload = args[0] as AppEvents[K];
    for (const fn of set) (fn as Handler<AppEvents[K]>)(payload);
  }
}
