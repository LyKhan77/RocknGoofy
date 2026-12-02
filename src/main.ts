import './styles/main.css';
import { AudioEngine } from './audio/context';
import {
  ACCESSORY_IDS,
  ART_PALETTE_TINTS,
  BODY_TYPES,
  cloneCharacterSpec,
  DEFAULT_KIKI_SPEC,
  FACE_IDS,
  HAIR_STYLES,
  OUTFIT_IDS,
  SKIN_PALETTE,
  type AccessoryId,
  type BodyType,
  type FaceId,
  type HairStyle,
  type OutfitId,
} from './characters/characterSpec';
import {
  generateBandLineup,
  loadBandProfile,
  rerollBandSeeds,
  rerollSingleSeed,
  saveBandProfile,
} from './characters/lineup';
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
import { BandScreenView, type BandUiSnapshot } from './ui/bandScreen';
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

  // Load persisted band profile (Kiki Voltage default + 3 deterministic NPC seeds)
  const bandProfile = loadBandProfile();
  let lineup = generateBandLineup(bandProfile.guitarist, bandProfile.seeds);

  const sceneHost = new SceneHost(canvas, store, bus, lineup);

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

  const rebuildBand = (): void => {
    lineup = generateBandLineup(bandProfile.guitarist, bandProfile.seeds);
    saveBandProfile(bandProfile);
    sceneHost.band.setLineup(lineup);
    bus.emit('band:updated');
  };

  const buildBandUiSnapshot = (): BandUiSnapshot => {
    const g = lineup.guitarist;
    const v = lineup.vocalist;
    const b = lineup.bassist;
    const d = lineup.drummer;
    const hex = (n: number): string => '0x' + (n >>> 0).toString(16).padStart(8, '0');
    return {
      cards: [
        {
          role: 'guitarist',
          roleLabel: 'Lead Guitar (You)',
          name: g.name || 'Kiki Voltage',
          body: g.body,
          hairStyle: g.hair.style,
          outfit: g.outfit.id,
          accessory: g.accessory || 'None',
          seedHex: hex(g.seed),
          locked: false,
        },
        {
          role: 'vocalist',
          roleLabel: 'Vocalist',
          name: 'Frontperson',
          body: v.body,
          hairStyle: v.hair.style,
          outfit: v.outfit.id,
          accessory: v.accessory || 'None',
          seedHex: hex(v.seed),
          locked: bandProfile.locks.vocalist,
        },
        {
          role: 'bassist',
          roleLabel: 'Bassist',
          name: 'Low-End',
          body: b.body,
          hairStyle: b.hair.style,
          outfit: b.outfit.id,
          accessory: b.accessory || 'None',
          seedHex: hex(b.seed),
          locked: bandProfile.locks.bassist,
        },
        {
          role: 'drummer',
          roleLabel: 'Drummer',
          name: 'Backbeat',
          body: d.body,
          hairStyle: d.hair.style,
          outfit: d.outfit.id,
          accessory: d.accessory || 'None',
          seedHex: hex(d.seed),
          locked: bandProfile.locks.drummer,
        },
      ],
      creator: {
        name: g.name || 'Kiki Voltage',
        body: g.body,
        skinTone: g.skinTone,
        hairStyle: g.hair.style,
        hairColor: g.hair.color,
        face: g.face,
        outfit: g.outfit.id,
        outfitTint: g.outfit.tint,
        accessory: g.accessory,
        options: {
          bodies: BODY_TYPES,
          skins: SKIN_PALETTE,
          hairStyles: HAIR_STYLES,
          tints: ART_PALETTE_TINTS,
          faces: FACE_IDS,
          outfits: OUTFIT_IDS,
          accessories: ACCESSORY_IDS,
        },
      },
    };
  };

  bus.on('action:setQualityMode', ({ mode }) => applyMode(mode));
  bus.on('screen:show', () => {
    governor.notifySceneChange();
    flushBoundaryTierChange();
  });
  bus.on('hud:pause', ({ paused }) => {
    if (paused) flushBoundaryTierChange();
  });

  // Band Lineup & Character Creator orchestration
  bus.on('action:openBand', () => {
    sceneHost.setCreatorFocus(false);
    bus.emit('screen:show', { screen: 'band' });
  });
  bus.on('action:closeBand', () => {
    bandProfile.firstRunDone = true;
    saveBandProfile(bandProfile);
    sceneHost.setCreatorFocus(false);
    bus.emit('screen:show', { screen: 'menu' });
  });
  bus.on('action:rerollNpc', ({ role }) => {
    if (bandProfile.locks[role]) return;
    bandProfile.seeds = rerollSingleSeed(bandProfile.seeds, role);
    rebuildBand();
  });
  bus.on('action:toggleLockNpc', ({ role }) => {
    bandProfile.locks[role] = !bandProfile.locks[role];
    saveBandProfile(bandProfile);
    bus.emit('band:updated');
  });
  bus.on('action:rerollAllNpcs', () => {
    bandProfile.seeds = rerollBandSeeds(bandProfile.seeds, bandProfile.locks);
    rebuildBand();
  });
  bus.on('action:openCreator', () => {
    sceneHost.setCreatorFocus(true);
    bus.emit('screen:show', { screen: 'creator' });
  });
  bus.on('action:closeCreator', () => {
    sceneHost.setCreatorFocus(false);
    bus.emit('screen:show', { screen: 'band' });
  });
  bus.on('action:resetGuitarist', () => {
    bandProfile.guitarist = cloneCharacterSpec(DEFAULT_KIKI_SPEC);
    rebuildBand();
  });
  bus.on('action:rotatePreview', ({ delta }) => {
    sceneHost.band.rotateGuitaristPreview(delta);
  });
  bus.on('action:updateGuitarist', ({ field, value }) => {
    const g = bandProfile.guitarist;
    if (field === 'name' && typeof value === 'string') g.name = value.slice(0, 28);
    else if (field === 'body' && typeof value === 'string') g.body = value as BodyType;
    else if (field === 'skinTone' && typeof value === 'number') g.skinTone = value;
    else if (field === 'hairStyle' && typeof value === 'string') g.hair.style = value as HairStyle;
    else if (field === 'hairColor' && typeof value === 'number') g.hair.color = value;
    else if (field === 'face' && typeof value === 'string') g.face = value as FaceId;
    else if (field === 'outfit' && typeof value === 'string') g.outfit.id = value as OutfitId;
    else if (field === 'outfitTint' && typeof value === 'number') g.outfit.tint = value;
    else if (field === 'accessory') g.accessory = value as AccessoryId | null;
    rebuildBand();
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
  new BandScreenView(bus, buildBandUiSnapshot);

  binds.load();
  input.init();
  gamepad.init();
  binds.apply();

  // First-run flow (ADR-0003 / GDD §6.3): Band Lineup on first visit, Menu on return visits
  if (!bandProfile.firstRunDone) {
    bus.emit('screen:show', { screen: 'band' });
  }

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
