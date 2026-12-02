import {
  cloneCharacterSpec,
  DEFAULT_KIKI_SPEC,
  validateCharacterSpec,
  type CharacterSpec,
} from '../characters/characterSpec';
import { loadBandProfile, type BandLocks, type BandSeeds } from '../characters/lineup';
import type { KeyScheme, QualityMode } from '../core/config';
import type { Locale } from '../core/i18n';
import { randomUint32 } from '../core/rng';
import {
  cloneGuitarSpec,
  cloneNeckSkin,
  DEFAULT_GUITAR_SPEC,
  DEFAULT_NECK_SKIN,
  validateGuitarSpec,
  validateNeckSkin,
  type GuitarSpec,
  type NeckSkin,
} from '../instruments/guitarSpec';
import { isQualityMode, readSavedQualityMode } from '../quality/qualityProfile';
import { findGearItem, STARTER_UNLOCKS } from './catalog';

export const PROFILE_SCHEMA_VERSION = 2;
const STORAGE_KEY = 'rockgoofy.profile.v2';

export interface ProfileSettings {
  quality: QualityMode;
  keyScheme: KeyScheme;
  binds: Record<string, string>;
  syncOffsetMs: number;
  reduceFlashing: boolean;
  reduceShake: boolean;
  subtitles: boolean;
  subtitleSize: 'normal' | 'large';
  locale: Locale;
  volumeMusic: number;
  volumeSfx: number;
  volumeVoice: number;
}

export interface ProfileBest {
  grade: string;
  score: number;
}

export interface Profile {
  schemaVersion: 2;
  photosensitivityAck: boolean;
  firstRunDone: boolean;
  guitarist: CharacterSpec;
  band: BandSeeds;
  locks: BandLocks;
  guitar: GuitarSpec;
  neckSkin: NeckSkin;
  picks: number;
  unlocks: string[];
  settings: ProfileSettings;
  bests: Record<string, ProfileBest>;
}

function clampUnit(raw: unknown, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : fallback;
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

export function createDefaultProfile(): Profile {
  const reduced = prefersReducedMotion();
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    photosensitivityAck: false,
    firstRunDone: false,
    guitarist: cloneCharacterSpec(DEFAULT_KIKI_SPEC),
    band: {
      vocalist: randomUint32(),
      bassist: randomUint32(),
      drummer: randomUint32(),
    },
    locks: { vocalist: false, bassist: false, drummer: false },
    guitar: cloneGuitarSpec(DEFAULT_GUITAR_SPEC),
    neckSkin: cloneNeckSkin(DEFAULT_NECK_SKIN),
    picks: 50, // starter pocket picks so players can test the Gear shop early
    unlocks: [...STARTER_UNLOCKS],
    settings: {
      quality: readSavedQualityMode(),
      keyScheme: 'ergo',
      binds: {},
      syncOffsetMs: 0,
      reduceFlashing: reduced,
      reduceShake: reduced,
      subtitles: true,
      subtitleSize: 'normal',
      locale: 'en',
      volumeMusic: 0.78,
      volumeSfx: 0.75,
      volumeVoice: 0.88,
    },
    bests: {},
  };
}

export type MigrationResult =
  | { ok: true; profile: Profile; migratedFrom?: number }
  | { ok: false; error: string };

/**
 * Migrate and validate any profile payload (v1 -> v2 or v2 -> v2) at trust boundaries.
 */
export function migrateProfile(raw: unknown): MigrationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Profile must be a JSON object.' };
  }
  const o = raw as Record<string, unknown>;
  const ver = o.schemaVersion;
  if (typeof ver !== 'number' || !Number.isInteger(ver) || ver < 1) {
    return { ok: false, error: 'Missing or invalid schemaVersion.' };
  }
  if (ver > PROFILE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported future schemaVersion ${ver} (max supported: ${PROFILE_SCHEMA_VERSION}).`,
    };
  }

  const base = createDefaultProfile();
  const guitarist = validateCharacterSpec(o.guitarist);
  if (!guitarist) return { ok: false, error: 'Invalid guitarist CharacterSpec.' };
  guitarist.role = 'guitarist';

  // v1 used "seeds", v2 uses "band"
  const rawBand = (ver === 1 ? o.seeds ?? o.band : o.band) as Record<string, unknown> | undefined;
  if (
    !rawBand ||
    typeof rawBand.vocalist !== 'number' ||
    typeof rawBand.bassist !== 'number' ||
    typeof rawBand.drummer !== 'number'
  ) {
    return { ok: false, error: 'Invalid band seed record.' };
  }

  const rawLocks = (o.locks as Record<string, unknown> | undefined) ?? {};
  const locks: BandLocks = {
    vocalist: Boolean(rawLocks.vocalist),
    bassist: Boolean(rawLocks.bassist),
    drummer: Boolean(rawLocks.drummer),
  };

  let guitar = cloneGuitarSpec(DEFAULT_GUITAR_SPEC);
  if (o.guitar !== undefined) {
    const validGuitar = validateGuitarSpec(o.guitar);
    if (!validGuitar) return { ok: false, error: 'Invalid GuitarSpec.' };
    guitar = validGuitar;
  }

  let neckSkin = cloneNeckSkin(DEFAULT_NECK_SKIN);
  if (o.neckSkin !== undefined) {
    const validNeck = validateNeckSkin(o.neckSkin);
    if (!validNeck) return { ok: false, error: 'Invalid NeckSkin.' };
    neckSkin = validNeck;
  }

  const picks =
    typeof o.picks === 'number' && Number.isFinite(o.picks) && o.picks >= 0
      ? Math.floor(o.picks)
      : base.picks;

  const rawUnlocks = Array.isArray(o.unlocks)
    ? o.unlocks.filter((u): u is string => typeof u === 'string')
    : [];
  const unlocks = Array.from(new Set([...STARTER_UNLOCKS, ...rawUnlocks]));

  const rawSettings = (o.settings as Record<string, unknown> | undefined) ?? {};
  const quality = isQualityMode(typeof rawSettings.quality === 'string' ? rawSettings.quality : null)
    ? (rawSettings.quality as QualityMode)
    : base.settings.quality;
  const keyScheme: KeyScheme = rawSettings.keyScheme === 'classic' ? 'classic' : 'ergo';
  const syncOffsetMs =
    typeof rawSettings.syncOffsetMs === 'number' && Number.isFinite(rawSettings.syncOffsetMs)
      ? Math.max(-200, Math.min(200, Math.round(rawSettings.syncOffsetMs)))
      : 0;

  const binds: Record<string, string> = {};
  if (rawSettings.binds && typeof rawSettings.binds === 'object') {
    for (const [k, v] of Object.entries(rawSettings.binds as Record<string, unknown>)) {
      if (typeof v === 'string') binds[k] = v;
    }
  }

  const bests: Record<string, ProfileBest> = {};
  if (o.bests && typeof o.bests === 'object') {
    for (const [k, v] of Object.entries(o.bests as Record<string, unknown>)) {
      const entry = v as Record<string, unknown>;
      if (
        entry &&
        typeof entry.grade === 'string' &&
        typeof entry.score === 'number' &&
        Number.isFinite(entry.score) &&
        entry.score >= 0
      ) {
        bests[k] = { grade: entry.grade.slice(0, 4), score: Math.floor(entry.score) };
      }
    }
  }

  const profile: Profile = {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    photosensitivityAck:
      o.photosensitivityAck !== undefined ? Boolean(o.photosensitivityAck) : Boolean(o.firstRunDone),
    firstRunDone: Boolean(o.firstRunDone),
    guitarist,
    band: {
      vocalist: rawBand.vocalist >>> 0,
      bassist: rawBand.bassist >>> 0,
      drummer: rawBand.drummer >>> 0,
    },
    locks,
    guitar,
    neckSkin,
    picks,
    unlocks,
    settings: {
      quality,
      keyScheme,
      binds,
      syncOffsetMs,
      reduceFlashing: Boolean(rawSettings.reduceFlashing),
      reduceShake: Boolean(rawSettings.reduceShake),
      subtitles: rawSettings.subtitles !== undefined ? Boolean(rawSettings.subtitles) : true,
      subtitleSize: rawSettings.subtitleSize === 'large' ? 'large' : 'normal',
      locale: rawSettings.locale === 'id' ? 'id' : 'en',
      volumeMusic: clampUnit(rawSettings.volumeMusic, 0.78),
      volumeSfx: clampUnit(rawSettings.volumeSfx, 0.75),
      volumeVoice: clampUnit(rawSettings.volumeVoice, 0.88),
    },
    bests,
  };

  return { ok: true, profile, migratedFrom: ver < PROFILE_SCHEMA_VERSION ? ver : undefined };
}

export function loadProfile(): Profile {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const res = migrateProfile(JSON.parse(raw));
        if (res.ok) return res.profile;
      }
      // Seamless one-time upgrade from Phase 3 rockgoofy.band.v1 if present
      const legacyBandRaw = localStorage.getItem('rockgoofy.band.v1');
      if (legacyBandRaw) {
        const legacy = loadBandProfile();
        const migrated = migrateProfile(legacy);
        if (migrated.ok) {
          saveProfile(migrated.profile);
          return migrated.profile;
        }
      }
    }
  } catch {
    /* private mode or corrupted storage */
  }
  return createDefaultProfile();
}

export function saveProfile(profile: Profile): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    /* non-fatal */
  }
}

export function exportProfileJson(profile: Profile): string {
  return JSON.stringify(profile, null, 2);
}

export function importProfileJson(jsonText: string): MigrationResult {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return migrateProfile(parsed);
  } catch {
    return { ok: false, error: 'Malformed JSON file.' };
  }
}

export function unlockGearItem(
  profile: Profile,
  itemId: string,
): { ok: boolean; error?: string } {
  const item = findGearItem(itemId);
  if (!item) return { ok: false, error: 'Unknown item.' };
  if (item.price === 0 || profile.unlocks.includes(itemId)) return { ok: true };
  if (profile.picks < item.price) {
    return { ok: false, error: `Need ${item.price} Picks (have ${profile.picks}).` };
  }
  profile.picks -= item.price;
  profile.unlocks.push(itemId);
  return { ok: true };
}

export function recordSongResult(
  profile: Profile,
  songKey: string,
  score: number,
  grade: string,
  picksEarned: number,
): void {
  profile.picks += Math.max(0, Math.floor(picksEarned));
  const prev = profile.bests[songKey];
  if (!prev || score > prev.score) {
    profile.bests[songKey] = { grade, score: Math.floor(score) };
  }
}
