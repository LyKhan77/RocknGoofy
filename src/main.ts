import './styles/main.css';
import { AudioEngine } from './audio/context';
import type { QualityMode, QualityTier } from './core/config';
import { EventBus } from './core/eventBus';
import { startMainLoop } from './core/loop';
import { createStore } from './core/store';
import { HighwayView } from './gameplay/highway';
import { GameSession } from './gameplay/session';
import { BindingsManager, formatKeyLabel, formatPadLabel } from './input/binds';
import { GamepadManager } from './input/gamepad';
import { InputRouter } from './input/keyboard';
import { FrameGovernor } from './quality/frameGovernor';
import { probeInitialTier } from './quality/gpuProbe';
import {
  QUALITY_PROFILES,
  readSavedQualityMode,
  saveQualityMode,
} from './quality/qualityProfile';
import { SceneHost } from './render/renderer';
import { HudView } from './ui/hud';
import { PadScreenView } from './ui/padScreen';
import { ScreenManager } from './ui/screens';

function boot(): void {
  const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #webgl-canvas element');

  const savedMode = readSavedQualityMode();
  const initialTier: QualityTier = savedMode === 'auto' ? 'high' : savedMode;
  const store = createStore(savedMode, QUALITY_PROFILES[initialTier]);
  const bus = new EventBus();
  const audio = new AudioEngine();
  const sceneHost = new SceneHost(canvas, store, bus);

  // Local-only GPU classification when booting in Auto mode
  if (savedMode === 'auto') {
    const probed = probeInitialTier(sceneHost.getContext());
    if (probed !== store.qualityTier) {
      const profile = QUALITY_PROFILES[probed];
      store.qualityTier = probed;
      store.quality = profile;
      store.renderScale = profile.renderScale.max;
      sceneHost.applyQuality(profile, store.renderScale);
    }
  }

  const governor = new FrameGovernor(store.qualityMode, store.quality);

  const applyMode = (mode: QualityMode): void => {
    saveQualityMode(mode);
    const tier: QualityTier = mode === 'auto' ? probeInitialTier(sceneHost.getContext()) : mode;
    const profile = QUALITY_PROFILES[tier];
    store.qualityMode = mode;
    store.qualityTier = tier;
    store.quality = profile;
    store.renderScale = profile.renderScale.max;
    governor.setMode(mode, profile);
    sceneHost.applyQuality(profile, store.renderScale);
  };

  const flushBoundaryTierChange = (): void => {
    const nextTier = governor.consumePendingTierDown();
    if (!nextTier) return;
    const profile = QUALITY_PROFILES[nextTier];
    store.qualityTier = nextTier;
    store.quality = profile;
    store.renderScale = governor.currentScale;
    sceneHost.applyQuality(profile, store.renderScale);
  };

  bus.on('action:setQualityMode', ({ mode }) => applyMode(mode));
  bus.on('screen:show', () => {
    governor.notifySceneChange();
    flushBoundaryTierChange();
  });
  bus.on('hud:pause', ({ paused }) => {
    if (paused) flushBoundaryTierChange();
  });

  const highway = new HighwayView(sceneHost.playScene, bus);
  const session = new GameSession(store, bus, audio);

  const binds = new BindingsManager(bus);
  const input = new InputRouter(store, bus, binds);
  const gamepad = new GamepadManager(store, bus, binds, input);
  input.setOnClearHook(() => gamepad.clear());
  session.setInputClearHook(() => input.clear());

  const hud = new HudView(
    store,
    bus,
    formatKeyLabel,
    (lane) => input.down(lane),
    (lane) => input.up(lane),
  );
  new ScreenManager(store, bus);
  new PadScreenView(store, bus, () => gamepad.readTelemetry(), formatKeyLabel, formatPadLabel);

  binds.load();
  input.init();
  gamepad.init();
  binds.apply();

  startMainLoop(store, {
    onFrame: (dt, clock, rawFrameMs) => {
      const gov = governor.recordFrame(rawFrameMs);
      if (gov.renderScaleChanged) {
        store.renderScale = gov.renderScale;
        sceneHost.applyRenderScale(gov.renderScale);
      }

      session.update(dt, clock);
      hud.flush();
      sceneHost.update(clock, dt, store);
      const highwayTime = store.phase === 'play' || store.phase === 'paused' ? store.songTime : -999;
      highway.draw(highwayTime, clock, dt, store);
    },
    onRender: () => {
      sceneHost.render();
    },
    onVisibilityChange: (hidden) => {
      governor.setPaused(hidden);
      if (hidden) {
        input.clear();
        if (store.phase === 'play') bus.emit('action:togglePause');
      }
    },
    perf: sceneHost.perfHooks,
  });
}

boot();
