import '@fontsource/anton/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import './styles/main.css';
import { computeCalibrationOffset } from './audio/calibration';
import { AudioEngine } from './audio/context';
import assetsManifest from '../public/assets/manifest.json';
import {
  ACCESSORY_IDS,
  ART_PALETTE_TINTS,
  BODY_TYPES,
  cloneCharacterSpec,
  DEFAULT_KIKI_SPEC,
  FACE_IDS,
  HAIR_STYLE_LABELS,
  HAIR_STYLES,
  BOTTOM_IDS,
  GARMENT_LABELS,
  SHOE_IDS,
  TOP_IDS,
  SKIN_PALETTE,
  type AccessoryId,
  type BodyType,
  type FaceId,
  type HairStyle,
  type BottomId,
  type CharacterSpec,
  type ShoeId,
  type TopId,
} from './characters/characterSpec';
import {
  generateBandLineup,
  rerollBandSeeds,
  rerollSingleSeed,
} from './characters/lineup';
import type { QualityMode, QualityTier } from './core/config';
import { EventBus, type CreatorTab, type GearTabId } from './core/eventBus';
import { setLocale } from './core/i18n';
import { startMainLoop } from './core/loop';
import { createStore } from './core/store';
import { HighwayView } from './gameplay/highway';
import { GameSession } from './gameplay/session';
import { AmpHud3D } from './render/ampHud3d';
import { PortraitRenderer } from './render/portraitRenderer';
import { BindingsManager, formatKeyLabel, formatPadLabel } from './input/binds';
import { GamepadManager } from './input/gamepad';
import { InputRouter } from './input/keyboard';
import {
  GUITAR_HARDWARE,
  LANE_COLOR_PRESETS,
  PICKGUARDS,
  type GuitarBodyKind,
  type GuitarFinishKind,
  type GuitarHardwareKind,
  type NeckInlayKind,
  type NeckSurfaceKind,
  type PickguardKind,
} from './instruments/guitarSpec';
import {
  computePicksReward,
  GEAR_CATALOG,
  gradeForAccuracy,
  isItemUnlocked,
} from './profile/catalog';
import {
  exportProfileJson,
  importProfileJson,
  loadProfile,
  bestKey,
  recordRunResult,
  saveProfile,
  unlockGearItem,
  type Profile,
} from './profile/profileStore';
import { FrameGovernor } from './quality/frameGovernor';
import { probeInitialTier } from './quality/gpuProbe';
import { QUALITY_PROFILES, saveQualityMode } from './quality/qualityProfile';
import { SceneHost } from './render/renderer';
import { BandScreenView, type BandUiSnapshot } from './ui/bandScreen';
import { CalibrationScreenView } from './ui/calibrationScreen';
import { CreditsScreenView, type DisclosureSummary } from './ui/creditsScreen';
import { SetlistScreenView } from './ui/setlistScreen';
import { OptionsScreenView } from './ui/optionsScreen';
import { MenuFenceView } from './ui/menuFence';
import { BootScreenView } from './ui/bootScreen';
import { runBootTasks } from './ui/bootTasks';
import { GearScreenView, type GearUiSnapshot, type ShopOption } from './ui/gearScreen';
import { HudView } from './ui/hud';
import { PadScreenView } from './ui/padScreen';
import { ScreenManager } from './ui/screens';

function detectPaletteName(colors: readonly string[]): string {
  for (const [id, preset] of Object.entries(LANE_COLOR_PRESETS)) {
    if (preset.every((c, i) => c.toLowerCase() === colors[i]?.toLowerCase())) return id;
  }
  return 'custom';
}

function boot(): void {
  const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #webgl-canvas element');

  let profile: Profile = loadProfile();
  const savedMode = profile.settings.quality;
  const initialTier: QualityTier = savedMode === 'auto' ? 'high' : savedMode;
  const store = createStore(savedMode, QUALITY_PROFILES[initialTier]);
  store.syncOffset = profile.settings.syncOffsetMs / 1000;
  store.scheme = profile.settings.keyScheme;

  const bus = new EventBus();
  const audio = new AudioEngine();
  let lineup = generateBandLineup(profile.guitarist, profile.band, profile.pinned);
  let activeGearTab: GearTabId = 'guitar';

  const sceneHost = new SceneHost(canvas, store, bus, lineup, profile.guitar);

  if (savedMode === 'auto') {
    const probed = probeInitialTier(sceneHost.getContext());
    if (probed !== store.qualityTier) {
      const qProf = QUALITY_PROFILES[probed];
      store.qualityTier = probed;
      store.quality = qProf;
      store.renderScale = qProf.renderScale.max;
      sceneHost.applyQuality(qProf, store.renderScale);
    }
  }

  const governor = new FrameGovernor(store.qualityMode, store.quality);

  const applyMode = (mode: QualityMode): void => {
    profile.settings.quality = mode;
    saveQualityMode(mode);
    saveProfile(profile);
    const tier: QualityTier = mode === 'auto' ? probeInitialTier(sceneHost.getContext()) : mode;
    const qProf = QUALITY_PROFILES[tier];
    store.qualityMode = mode;
    store.qualityTier = tier;
    store.quality = qProf;
    store.renderScale = qProf.renderScale.max;
    governor.setMode(mode, qProf);
    sceneHost.applyQuality(qProf, store.renderScale);
  };

  const flushBoundaryTierChange = (): void => {
    const nextTier = governor.consumePendingTierDown();
    if (!nextTier) return;
    const qProf = QUALITY_PROFILES[nextTier];
    store.qualityTier = nextTier;
    store.quality = qProf;
    store.renderScale = governor.currentScale;
    sceneHost.applyQuality(qProf, store.renderScale);
  };

  const highway = new HighwayView(sceneHost.playScene, bus);
  const session = new GameSession(store, bus, audio);
  const portraits = new PortraitRenderer();

  /** Layout A state: active tab, open flag, and the hover/focus try-on (never saved). */
  let creatorTab: CreatorTab = 'build';
  let creatorOpen = false;
  let preview: { field: string; value: string | number | null } | null = null;
  let thumbsEmittedAt = 0;
  let thumbsDirty = false;
  let previewDirty = false;

  /** Apply one creator field to a spec; unknown fields and out-of-catalog ids are ignored (trust boundary: DOM data-*). */
  const applyGuitaristField = (g: CharacterSpec, field: string, value: string | number | null): void => {
    const seg = /^(top|bottom|shoes)(Id|Color|Accent)$/.exec(field);
    if (seg) {
      const part = seg[1] as 'top' | 'bottom' | 'shoes';
      const ids: readonly string[] = part === 'top' ? TOP_IDS : part === 'bottom' ? BOTTOM_IDS : SHOE_IDS;
      if (seg[2] === 'Id' && typeof value === 'string' && ids.includes(value)) {
        g[part].id = value as TopId & BottomId & ShoeId;
      } else if (seg[2] !== 'Id' && typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < ART_PALETTE_TINTS.length) {
        g[part][seg[2] === 'Color' ? 'color' : 'accent'] = value;
      }
      return;
    }
    if (field === 'name' && typeof value === 'string') g.name = value.slice(0, 28);
    else if (field === 'body' && typeof value === 'string') g.body = value as BodyType;
    else if (field === 'skinTone' && typeof value === 'number') g.skinTone = value;
    else if (field === 'hairStyle' && typeof value === 'string') g.hair.style = value as HairStyle;
    else if (field === 'hairColor' && typeof value === 'number') g.hair.color = value;
    else if (field === 'face' && typeof value === 'string') g.face = value as FaceId;
    else if (field === 'accessory') g.accessory = value as AccessoryId | null;
  };

  /** persist=false for hover previews: the band shows the try-on, the profile keeps the saved spec. */
  const rebuildBand = (persist = true): void => {
    const shown = preview ? cloneCharacterSpec(profile.guitarist) : profile.guitarist;
    if (preview) applyGuitaristField(shown, preview.field, preview.value);
    lineup = generateBandLineup(shown, profile.band, profile.pinned);
    if (persist) saveProfile(profile);
    sceneHost.band.setLineup(lineup, profile.guitar);
    bus.emit('band:updated');
  };

  const applyNeckSkinLive = (): void => {
    highway.applyNeckSkin(profile.neckSkin);
    bus.emit('neckSkin:updated', { laneColors: profile.neckSkin.laneColors });
  };

  const buildBandUiSnapshot = (): BandUiSnapshot => {
    const g = lineup.guitarist;
    const saved = profile.guitarist;
    const v = lineup.vocalist;
    const b = lineup.bassist;
    const d = lineup.drummer;
    const hex = (n: number): string => (n >>> 0).toString(16).toUpperCase().padStart(8, '0');
    return {
      cards: [
        {
          role: 'guitarist',
          roleLabel: 'Lead Guitar',
          tourNumber: 'ACT #01',
          name: g.name || 'Kiki Voltage',
          body: g.body,
          hairStyle: g.hair.style,
          hairLabel: HAIR_STYLE_LABELS[g.hair.style],
          face: g.face,
          outfit: g.top.id,
          accessory: g.accessory || 'None',
          seedHex: hex(g.seed),
          locked: false,
          avatarUrl: portraits.renderPortrait(g),
        },
        {
          role: 'vocalist',
          roleLabel: 'Vocals',
          tourNumber: 'ACT #02',
          name: 'Frontperson',
          body: v.body,
          hairStyle: v.hair.style,
          hairLabel: HAIR_STYLE_LABELS[v.hair.style],
          face: v.face,
          outfit: v.top.id,
          accessory: v.accessory || 'None',
          seedHex: hex(v.seed),
          locked: profile.locks.vocalist,
          avatarUrl: portraits.renderPortrait(v),
        },
        {
          role: 'bassist',
          roleLabel: 'Bass',
          tourNumber: 'ACT #03',
          name: 'Low-End',
          body: b.body,
          hairStyle: b.hair.style,
          hairLabel: HAIR_STYLE_LABELS[b.hair.style],
          face: b.face,
          outfit: b.top.id,
          accessory: b.accessory || 'None',
          seedHex: hex(b.seed),
          locked: profile.locks.bassist,
          avatarUrl: portraits.renderPortrait(b),
        },
        {
          role: 'drummer',
          roleLabel: 'Drums',
          tourNumber: 'ACT #04',
          name: 'Backbeat',
          body: d.body,
          hairStyle: d.hair.style,
          hairLabel: HAIR_STYLE_LABELS[d.hair.style],
          face: d.face,
          outfit: d.top.id,
          accessory: d.accessory || 'None',
          seedHex: hex(d.seed),
          locked: profile.locks.drummer,
          avatarUrl: portraits.renderPortrait(d),
        },
      ],
      creator: {
        name: g.name || 'Kiki Voltage',
        body: g.body,
        skinTone: g.skinTone,
        hairStyle: g.hair.style,
        hairColor: g.hair.color,
        face: g.face,
        accessory: g.accessory,
        tab: creatorTab,
        garments: { top: { ...saved.top }, bottom: { ...saved.bottom }, shoes: { ...saved.shoes } },
        options: {
          bodies: BODY_TYPES,
          skins: SKIN_PALETTE,
          hairStyles: HAIR_STYLES.map((id) => ({ id, label: HAIR_STYLE_LABELS[id] })),
          tints: ART_PALETTE_TINTS,
          faces: FACE_IDS,
          tops: TOP_IDS.map((id) => ({ id, label: GARMENT_LABELS[id], thumb: creatorOpen ? portraits.renderSegmentThumb(saved, 'top', id) : '' })),
          bottoms: BOTTOM_IDS.map((id) => ({ id, label: GARMENT_LABELS[id], thumb: creatorOpen ? portraits.renderSegmentThumb(saved, 'bottom', id) : '' })),
          shoes: SHOE_IDS.map((id) => ({ id, label: GARMENT_LABELS[id], thumb: creatorOpen ? portraits.renderSegmentThumb(saved, 'shoes', id) : '' })),
          accessories: ACCESSORY_IDS,
        },
      },
    };
  };

  const toShopOptions = (cat: (typeof GEAR_CATALOG)[number]['category']): ShopOption[] =>
    GEAR_CATALOG.filter((item) => item.category === cat).map((item) => ({
      id: item.id,
      value: item.value,
      label: item.label,
      price: item.price,
      unlocked: isItemUnlocked(profile.unlocks, item.id),
    }));

  const buildGearUiSnapshot = (): GearUiSnapshot => ({
    activeTab: activeGearTab,
    picks: profile.picks,
    unlockCount: profile.unlocks.length,
    schemaVersion: profile.schemaVersion,
    bestCount: Object.keys(profile.bests).length + Object.keys(profile.legacyBests).length,
    guitar: {
      body: profile.guitar.body,
      finish: profile.guitar.finish.kind,
      primary: profile.guitar.finish.primary,
      secondary: profile.guitar.finish.secondary ?? 3,
      hardware: profile.guitar.hardware,
      pickguard: profile.guitar.pickguard,
      strapColor: profile.guitar.strapColor,
    },
    neckSkin: {
      surface: profile.neckSkin.surface,
      inlay: profile.neckSkin.inlay,
      paletteName: detectPaletteName(profile.neckSkin.laneColors),
      fretGlow: profile.neckSkin.fretGlow,
    },
    catalog: {
      bodies: toShopOptions('guitarBody'),
      finishes: toShopOptions('guitarFinish'),
      surfaces: toShopOptions('neckSurface'),
      inlays: toShopOptions('neckInlay'),
      tints: ART_PALETTE_TINTS,
      hardware: GUITAR_HARDWARE,
      pickguards: PICKGUARDS,
      palettes: [
        { id: 'stadium', label: 'Stadium Classic' },
        { id: 'okabeIto', label: 'Okabe-Ito (Colorblind)' },
        { id: 'neon', label: 'Festival Neon' },
      ],
    },
  });

  bus.on('action:setQualityMode', ({ mode }) => applyMode(mode));
  bus.on('action:setSyncOffset', ({ seconds }) => {
    profile.settings.syncOffsetMs = Math.round(seconds * 1000);
    saveProfile(profile);
  });
  bus.on('screen:show', () => {
    governor.notifySceneChange();
    flushBoundaryTierChange();
  });
  bus.on('hud:pause', ({ paused }) => {
    if (paused) flushBoundaryTierChange();
  });

  // Song completion -> compute grade & Picks reward
  bus.on('song:ended', ({ score, accRatio, cleared, chartId, rulesetVersion, breakdown, rankable }) => {
    const grade = gradeForAccuracy(accRatio, cleared);
    const picksEarned = computePicksReward(score, accRatio, cleared);
    const now = new Date();
    const at = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    recordRunResult(
      profile,
      bestKey(chartId, rulesetVersion),
      {
        score,
        grade,
        accuracy: Math.max(0, Math.min(1, accRatio)),
        maxCombo: breakdown.maxCombo,
        fullCombo: cleared && breakdown.judged > 0 && breakdown.counts.miss === 0,
        flowCashed: breakdown.flowCashed,
        rankable,
        at,
      },
      picksEarned,
    );
    saveProfile(profile);
    const rGrade = document.getElementById('rGrade');
    const rPicks = document.getElementById('rPicks');
    if (rGrade) rGrade.textContent = grade;
    if (rPicks) rPicks.textContent = `+${picksEarned} (${profile.picks} total)`;
    bus.emit('gear:updated', {});
  });

  // Band Lineup & Character Creator orchestration
  bus.on('action:openBand', () => {
    sceneHost.setCreatorFocus(false);
    bus.emit('screen:show', { screen: 'band' });
  });
  bus.on('action:closeBand', () => {
    profile.firstRunDone = true;
    saveProfile(profile);
    sceneHost.setCreatorFocus(false);
    bus.emit('screen:show', { screen: 'menu' });
  });
  bus.on('action:rerollNpc', ({ role }) => {
    if (profile.locks[role]) return;
    delete profile.pinned[role];
    profile.band = rerollSingleSeed(profile.band, role);
    rebuildBand();
  });
  bus.on('action:toggleLockNpc', ({ role }) => {
    profile.locks[role] = !profile.locks[role];
    if (!profile.locks[role]) delete profile.pinned[role];
    saveProfile(profile);
    bus.emit('band:updated');
  });
  bus.on('action:rerollAllNpcs', () => {
    profile.band = rerollBandSeeds(profile.band, profile.locks);
    for (const r of ['vocalist', 'bassist', 'drummer'] as const) if (!profile.locks[r]) delete profile.pinned[r];
    rebuildBand();
  });
  bus.on('action:openCreator', () => {
    creatorOpen = true;
    creatorTab = 'build';
    sceneHost.setCreatorFocus(creatorTab);
    bus.emit('screen:show', { screen: 'creator' });
    bus.emit('band:updated');
  });
  bus.on('action:setCreatorTab', ({ tab }) => {
    creatorTab = tab;
    sceneHost.setCreatorFocus(tab);
    bus.emit('band:updated');
  });
  /** Swap only the guitarist rig to show (or drop) the try-on; NPCs and the saved profile stay untouched. */
  const flushPreview = (): void => {
    previewDirty = false;
    const shown = cloneCharacterSpec(profile.guitarist);
    if (preview) applyGuitaristField(shown, preview.field, preview.value);
    sceneHost.band.previewGuitarist(shown);
  };
  bus.on('action:previewGuitarist', (next) => {
    const same = next === null ? preview === null : preview !== null && preview.field === next.field && preview.value === next.value;
    if (same) return;
    preview = next;
    previewDirty = true; // coalesced: card-to-card leave+enter rebuilds once, on the next frame
  });
  bus.on('action:closeCreator', () => {
    creatorOpen = false;
    if (preview || previewDirty) {
      preview = null;
      flushPreview();
    }
    sceneHost.setCreatorFocus(false);
    bus.emit('screen:show', { screen: 'band' });
  });
  bus.on('action:resetGuitarist', () => {
    profile.guitarist = cloneCharacterSpec(DEFAULT_KIKI_SPEC);
    preview = null;
    rebuildBand();
  });
  bus.on('action:rotatePreview', ({ delta }) => {
    sceneHost.band.rotateGuitaristPreview(delta);
  });
  bus.on('action:updateGuitarist', ({ field, value }) => {
    applyGuitaristField(profile.guitarist, field, value);
    preview = null;
    rebuildBand();
  });

  // Gear Shop, GuitarSpec, NeckSkin, and Profile Export/Import
  bus.on('action:openGear', () => {
    activeGearTab = 'guitar';
    sceneHost.setCreatorFocus('full');
    bus.emit('screen:show', { screen: 'gear' });
    bus.emit('gear:updated', { statusMessage: '' });
  });
  bus.on('action:closeGear', () => {
    sceneHost.setCreatorFocus(false);
    bus.emit('screen:show', { screen: 'menu' });
  });
  bus.on('action:setGearTab', ({ tab }) => {
    activeGearTab = tab;
    sceneHost.setCreatorFocus(tab === 'guitar' ? 'full' : false);
    bus.emit('gear:updated', { statusMessage: '' });
  });
  bus.on('action:unlockGear', ({ itemId }) => {
    const res = unlockGearItem(profile, itemId);
    if (!res.ok) {
      bus.emit('gear:updated', { statusMessage: res.error ?? 'Cannot unlock item.' });
      return;
    }
    // Auto-equip newly unlocked item
    const [prefix, val] = itemId.split(':');
    if (prefix === 'body') profile.guitar.body = val as GuitarBodyKind;
    else if (prefix === 'finish') profile.guitar.finish.kind = val as GuitarFinishKind;
    else if (prefix === 'surface') profile.neckSkin.surface = val as NeckSurfaceKind;
    else if (prefix === 'inlay') profile.neckSkin.inlay = val as NeckInlayKind;
    saveProfile(profile);
    rebuildBand();
    applyNeckSkinLive();
    audio.playSfx('ui-buy');
    audio.playVoice('gear-1');
    bus.emit('gear:updated', { statusMessage: `Unlocked & equipped ${val}!` });
  });
  bus.on('action:updateGuitar', ({ field, value }) => {
    if (field === 'body' && typeof value === 'string') profile.guitar.body = value as GuitarBodyKind;
    else if (field === 'finishKind' && typeof value === 'string') {
      profile.guitar.finish.kind = value as GuitarFinishKind;
    } else if (field === 'primary' && typeof value === 'number') {
      profile.guitar.finish.primary = value;
    } else if (field === 'secondary' && typeof value === 'number') {
      profile.guitar.finish.secondary = value;
    } else if (field === 'hardware' && typeof value === 'string') {
      profile.guitar.hardware = value as GuitarHardwareKind;
    } else if (field === 'pickguard' && typeof value === 'string') {
      profile.guitar.pickguard = value as PickguardKind;
    } else if (field === 'strapColor' && typeof value === 'number') {
      profile.guitar.strapColor = value;
    }
    rebuildBand();
    bus.emit('gear:updated', {});
  });
  bus.on('action:updateNeckSkin', ({ field, value }) => {
    if (field === 'surface' && typeof value === 'string') {
      profile.neckSkin.surface = value as NeckSurfaceKind;
    } else if (field === 'inlay' && typeof value === 'string') {
      profile.neckSkin.inlay = value as NeckInlayKind;
    } else if (field === 'fretGlow' && typeof value === 'boolean') {
      profile.neckSkin.fretGlow = value;
    } else if (field === 'palette' && typeof value === 'string' && value in LANE_COLOR_PRESETS) {
      profile.neckSkin.laneColors = [
        ...LANE_COLOR_PRESETS[value as keyof typeof LANE_COLOR_PRESETS],
      ] as [string, string, string, string, string];
    }
    saveProfile(profile);
    applyNeckSkinLive();
    bus.emit('gear:updated', {});
  });
  const applyVolumes = (): void => {
    store.volumeMusic = profile.settings.volumeMusic;
    store.volumeSfx = profile.settings.volumeSfx;
    store.volumeVoice = profile.settings.volumeVoice;
    audio.setVolumes({
      music: store.volumeMusic,
      sfx: store.volumeSfx,
      voice: store.volumeVoice,
    });
    bus.emit('volumes:updated');
  };

  bus.on('action:setVolumes', (patch) => {
    if (patch.music !== undefined) profile.settings.volumeMusic = patch.music;
    if (patch.sfx !== undefined) profile.settings.volumeSfx = patch.sfx;
    if (patch.voice !== undefined) profile.settings.volumeVoice = patch.voice;
    saveProfile(profile);
    applyVolumes();
  });

  bus.on('audio:uiClick', () => {
    audio.playSfx('ui-click', 0.65);
  });

  bus.on('action:openCalibration', () => {
    bus.emit('screen:show', { screen: 'calibration' });
  });
  bus.on('action:applyCalibration', ({ offsetMs }) => {
    profile.settings.syncOffsetMs = offsetMs;
    store.syncOffset = offsetMs / 1000;
    saveProfile(profile);
  });
  bus.on('action:openCredits', () => {
    bus.emit('screen:show', { screen: 'credits' });
  });

  const applyAccessibility = (): void => {
    store.reduceFlashing = profile.settings.reduceFlashing;
    store.reduceShake = profile.settings.reduceShake;
    store.subtitles = profile.settings.subtitles;
    store.subtitleSize = profile.settings.subtitleSize;
    setLocale(profile.settings.locale);
    document.body.classList.toggle('reduce-flashing', store.reduceFlashing);
    document.body.classList.toggle('reduce-shake', store.reduceShake);
    bus.emit('accessibility:updated');
  };

  bus.on('action:ackPhoto', ({ enableSafeMode }) => {
    profile.photosensitivityAck = true;
    if (enableSafeMode) {
      profile.settings.reduceFlashing = true;
    }
    saveProfile(profile);
    applyAccessibility();
    bus.emit('screen:show', { screen: profile.firstRunDone ? 'menu' : 'band' });
  });

  bus.on('action:setAccessibility', (patch) => {
    if (patch.reduceFlashing !== undefined) profile.settings.reduceFlashing = patch.reduceFlashing;
    if (patch.reduceShake !== undefined) profile.settings.reduceShake = patch.reduceShake;
    if (patch.subtitles !== undefined) profile.settings.subtitles = patch.subtitles;
    if (patch.subtitleSize !== undefined) profile.settings.subtitleSize = patch.subtitleSize;
    if (patch.locale !== undefined) profile.settings.locale = patch.locale;
    saveProfile(profile);
    applyAccessibility();
  });

  bus.on('action:importProfile', ({ text }) => {
    const res = importProfileJson(text);
    if (!res.ok) {
      bus.emit('gear:updated', { statusMessage: `Import failed: ${res.error}` });
      return;
    }
    profile = res.profile;
    saveProfile(profile);
    applyMode(profile.settings.quality);
    applyAccessibility();
    applyVolumes();
    rebuildBand();
    applyNeckSkinLive();
    const note = res.migratedFrom ? ` (migrated v${res.migratedFrom} → v${profile.schemaVersion})` : '';
    bus.emit('gear:updated', { statusMessage: `Profile imported successfully${note}!` });
  });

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
  const ampHud3d = new AmpHud3D(bus);
  new ScreenManager(store, bus);
  new PadScreenView(store, bus, () => gamepad.readTelemetry(), formatKeyLabel, formatPadLabel);
  new BandScreenView(bus, buildBandUiSnapshot);
  new GearScreenView(bus, buildGearUiSnapshot, () => exportProfileJson(profile));
  new CalibrationScreenView(
    bus,
    () => audio.init().currentTime,
    () => audio.currentTime(),
    (when, accent) => audio.playMetronomeClick(when, accent),
    computeCalibrationOffset,
  );
  new SetlistScreenView(bus, store);
  new OptionsScreenView(bus);
  new MenuFenceView(bus);
  new CreditsScreenView(bus, store, (): DisclosureSummary => {
    const entries = assetsManifest.assets;
    return {
      totalAssets: entries.length,
      aiModels: entries.filter((a) => a.kind === 'model' && a.provenance.aiGenerated).map((a) => a.id),
      aiAudioCount: entries.filter((a) => a.kind === 'audio' && a.provenance.aiGenerated).length,
      nonAiCount: entries.filter((a) => !a.provenance.aiGenerated).length,
    };
  });

  binds.load();
  input.init();
  gamepad.init();
  binds.apply();
  applyAccessibility();
  applyVolumes();
  applyNeckSkinLive();

  const route = (): void => {
    if (!profile.photosensitivityAck) {
      bus.emit('screen:show', { screen: 'photo' });
    } else if (!profile.firstRunDone) {
      bus.emit('screen:show', { screen: 'band' });
    } else {
      bus.emit('screen:show', { screen: 'menu' });
    }
  };
  bus.emit('screen:show', { screen: 'boot' });

  startMainLoop(store, {
    onFrame: (dt, clock, rawFrameMs) => {
      const gov = governor.recordFrame(rawFrameMs);
      if (gov.renderScaleChanged) {
        store.renderScale = gov.renderScale;
        sceneHost.applyRenderScale(gov.renderScale);
      }

      session.update(dt, clock);
      hud.flush();
      ampHud3d.update(clock, dt, store);
      sceneHost.update(clock, dt, store);
      // one queued garment thumbnail per frame while the creator is open; UI refresh throttled to 10 Hz
      if (previewDirty) flushPreview();
      if (creatorOpen && portraits.pump()) thumbsDirty = true;
      if (thumbsDirty && clock - thumbsEmittedAt > 0.1) {
        thumbsDirty = false;
        thumbsEmittedAt = clock;
        bus.emit('band:updated');
      }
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

  // Boot "Soundcheck" (ui-redesign spec §7.3): finish real work behind the boot screen, then gate on a gesture so audio can start.
  const bootView = new BootScreenView(bus);
  // Independent downloads start now; rows only report them in order (GLB props are already loading since SceneHost).
  const sfxReady = audio.preloadCoreSfx();
  void runBootTasks(
    [
      { id: 'fonts', run: () => document.fonts.ready },
      { id: 'props', run: () => sceneHost.stage.propsReady },
      {
        id: 'shaders',
        run: async () => {
          await sceneHost.renderer.compileAsync(sceneHost.venueScene, sceneHost.cineCam);
          await sceneHost.renderer.compileAsync(sceneHost.playScene, sceneHost.playCam);
        },
      },
      { id: 'sfx', run: () => sfxReady },
    ],
    (statuses, progress) => bootView.render(statuses, progress),
  )
    .then(() => bootView.waitForGate())
    .then(() => {
      void audio.init().resume();
      bus.emit('audio:uiClick');
      route();
    });
}

boot();
