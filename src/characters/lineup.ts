import { createRng, pick, randomUint32, weightedPick } from '../core/rng';
import {
  ACCESSORY_IDS,
  ART_PALETTE_TINTS,
  BODY_TYPES,
  cloneCharacterSpec,
  DEFAULT_KIKI_SPEC,
  FACE_IDS,
  HAIR_STYLES,
  LEGACY_OUTFIT_IDS,
  garmentsFromLegacy,
  legacyOutfitOfTop,
  SKIN_PALETTE,
  validateCharacterSpec,
  type BodyType,
  type CharacterSpec,
  type HairStyle,
  type LegacyOutfitId,
} from './characterSpec';

export type NpcRole = 'vocalist' | 'bassist' | 'drummer';

export interface BandSeeds {
  vocalist: number;
  bassist: number;
  drummer: number;
}

export interface BandLocks {
  vocalist: boolean;
  bassist: boolean;
  drummer: boolean;
}

export interface BandLineup {
  guitarist: CharacterSpec;
  vocalist: CharacterSpec;
  bassist: CharacterSpec;
  drummer: CharacterSpec;
}

export interface BandProfileData {
  schemaVersion: 1;
  firstRunDone: boolean;
  guitarist: CharacterSpec;
  seeds: BandSeeds;
  locks: BandLocks;
}

const ROLE_BODY_WEIGHTS: Record<NpcRole, Record<BodyType, number>> = {
  vocalist: { skinny: 3.0, tall: 2.5, regular: 1.0, short: 1.0, heavy: 0.6 },
  bassist:  { heavy: 3.2, tall: 1.6, regular: 1.2, skinny: 0.8, short: 0.7 },
  drummer:  { regular: 3.0, heavy: 1.6, short: 1.5, skinny: 0.9, tall: 0.8 },
};

function generateNpcSpec(
  role: NpcRole,
  seed: number,
  usedBodies: Set<BodyType>,
  usedOutfits: Set<LegacyOutfitId>,
  usedHairs: Set<HairStyle>,
): CharacterSpec {
  const rng = createRng(seed >>> 0);

  const availableBodies = BODY_TYPES.filter((b) => !usedBodies.has(b));
  const weights = ROLE_BODY_WEIGHTS[role];
  const body = weightedPick(
    rng,
    availableBodies.map((b) => ({ item: b, weight: weights[b] })),
  );
  usedBodies.add(body);

  const skinTone = Math.floor(rng() * SKIN_PALETTE.length);

  const availHair = HAIR_STYLES.filter((h) => !usedHairs.has(h));
  const hairStyle = pick(rng, availHair.length ? availHair : HAIR_STYLES);
  usedHairs.add(hairStyle);
  const hairColor = Math.floor(rng() * ART_PALETTE_TINTS.length);

  const availOutfit = LEGACY_OUTFIT_IDS.filter((o) => !usedOutfits.has(o));
  const outfitId = pick(rng, availOutfit.length ? availOutfit : LEGACY_OUTFIT_IDS);
  usedOutfits.add(outfitId);
  // Avoid dark-on-dark invisibility on stage: bias outfit accent tint toward vibrant Art Bible tokens
  const outfitTint = Math.floor(rng() * ART_PALETTE_TINTS.length);

  const face = pick(rng, FACE_IDS);
  const accessory = rng() < 0.45 ? pick(rng, ACCESSORY_IDS.slice(1)) : null;

  return {
    schemaVersion: 2,
    seed: seed >>> 0,
    role,
    body,
    skinTone,
    hair: { style: hairStyle, color: hairColor },
    face,
    ...garmentsFromLegacy(outfitId, outfitTint),
    accessory,
  };
}

/**
 * Build a reproducible 4-member band from guitarist spec + 3 NPC uint32 seeds.
 * Contrast invariant (ADR-0003): all 4 band members have distinct body types.
 */
export function generateBandLineup(guitarist: CharacterSpec, seeds: BandSeeds): BandLineup {
  const usedBodies = new Set<BodyType>([guitarist.body]);
  const usedOutfits = new Set<LegacyOutfitId>([legacyOutfitOfTop(guitarist.top.id)]);
  const usedHairs = new Set<HairStyle>([guitarist.hair.style]);

  const vocalist = generateNpcSpec('vocalist', seeds.vocalist, usedBodies, usedOutfits, usedHairs);
  const bassist = generateNpcSpec('bassist', seeds.bassist, usedBodies, usedOutfits, usedHairs);
  const drummer = generateNpcSpec('drummer', seeds.drummer, usedBodies, usedOutfits, usedHairs);

  return {
    guitarist: cloneCharacterSpec(guitarist),
    vocalist,
    bassist,
    drummer,
  };
}

export function rerollBandSeeds(
  current: BandSeeds,
  locks: BandLocks,
  nextSeed: () => number = randomUint32,
): BandSeeds {
  return {
    vocalist: locks.vocalist ? current.vocalist : nextSeed() >>> 0,
    bassist: locks.bassist ? current.bassist : nextSeed() >>> 0,
    drummer: locks.drummer ? current.drummer : nextSeed() >>> 0,
  };
}

export function rerollSingleSeed(
  current: BandSeeds,
  role: NpcRole,
  nextSeed: () => number = randomUint32,
): BandSeeds {
  return {
    ...current,
    [role]: nextSeed() >>> 0,
  };
}

const STORAGE_KEY = 'rockgoofy.band.v1';

export function createDefaultBandProfile(): BandProfileData {
  return {
    schemaVersion: 1,
    firstRunDone: false,
    guitarist: cloneCharacterSpec(DEFAULT_KIKI_SPEC),
    seeds: {
      vocalist: randomUint32(),
      bassist: randomUint32(),
      drummer: randomUint32(),
    },
    locks: { vocalist: false, bassist: false, drummer: false },
  };
}

export function loadBandProfile(): BandProfileData {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BandProfileData>;
        const guitarist = validateCharacterSpec(parsed.guitarist);
        if (
          parsed.schemaVersion === 1 &&
          guitarist &&
          parsed.seeds &&
          typeof parsed.seeds.vocalist === 'number' &&
          typeof parsed.seeds.bassist === 'number' &&
          typeof parsed.seeds.drummer === 'number'
        ) {
          return {
            schemaVersion: 1,
            firstRunDone: Boolean(parsed.firstRunDone),
            guitarist: { ...guitarist, role: 'guitarist' },
            seeds: {
              vocalist: parsed.seeds.vocalist >>> 0,
              bassist: parsed.seeds.bassist >>> 0,
              drummer: parsed.seeds.drummer >>> 0,
            },
            locks: {
              vocalist: Boolean(parsed.locks?.vocalist),
              bassist: Boolean(parsed.locks?.bassist),
              drummer: Boolean(parsed.locks?.drummer),
            },
          };
        }
      }
    }
  } catch {
    /* ignore corrupted/private storage */
  }
  return createDefaultBandProfile();
}

export function saveBandProfile(profile: BandProfileData): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    /* non-fatal */
  }
}
