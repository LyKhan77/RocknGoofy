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
  SKIN_PALETTE,
  BOTTOM_IDS,
  SHOE_IDS,
  TOP_IDS,
  validateCharacterSpec,
  type BodyType,
  type CharacterRole,
  type CharacterSpec,
  type HairStyle,
  type LegacyOutfitId,
  type TopId,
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

/** Frozen v1 generator: rng draw order must never change — it reproduces pre-v2 looks for pinned NPCs. */
function generateNpcSpecV1(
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

export type BandPins = Partial<Record<NpcRole, CharacterSpec>>;

/** Inputs the v1 generator read from the guitarist. */
export interface LegacyGuitaristKey {
  body: BodyType;
  outfitId: LegacyOutfitId;
  hairStyle: HairStyle;
}

const NPC_ORDER: readonly NpcRole[] = ['vocalist', 'bassist', 'drummer'];

/** Spec §5.6 role bias; unlisted TOPs weigh 1. */
const ROLE_TOP_WEIGHTS: Partial<Record<CharacterRole, Partial<Record<TopId, number>>>> = {
  drummer: { tankTop: 3, bandTee: 2 },
  vocalist: { leatherJacket: 3, gakuran: 2 },
  bassist: { hoodie: 2, varsity: 2 },
};

const tint = (rng: () => number): number => Math.floor(rng() * ART_PALETTE_TINTS.length);

/** Pick a TOP (unique within usedTops, role-biased), BOTTOM and FEET with random palette colors. */
export function pickGarments(
  rng: () => number,
  role: CharacterRole,
  usedTops: Set<TopId>,
): Pick<CharacterSpec, 'top' | 'bottom' | 'shoes'> {
  const free = TOP_IDS.filter((t) => !usedTops.has(t));
  const bias = ROLE_TOP_WEIGHTS[role] ?? {};
  const topId = weightedPick(rng, (free.length ? free : TOP_IDS).map((t) => ({ item: t, weight: bias[t] ?? 1 })));
  usedTops.add(topId);
  return {
    top: { id: topId, color: tint(rng), accent: tint(rng) },
    bottom: { id: pick(rng, BOTTOM_IDS), color: tint(rng), accent: tint(rng) },
    shoes: { id: pick(rng, SHOE_IDS), color: tint(rng), accent: tint(rng) },
  };
}

function generateNpcSpecV2(
  role: NpcRole,
  seed: number,
  usedBodies: Set<BodyType>,
  usedTops: Set<TopId>,
  usedHairs: Set<HairStyle>,
): CharacterSpec {
  const rng = createRng(seed >>> 0);
  const weights = ROLE_BODY_WEIGHTS[role];
  const body = weightedPick(
    rng,
    BODY_TYPES.filter((b) => !usedBodies.has(b)).map((b) => ({ item: b, weight: weights[b] })),
  );
  usedBodies.add(body);
  const skinTone = Math.floor(rng() * SKIN_PALETTE.length);
  const availHair = HAIR_STYLES.filter((h) => !usedHairs.has(h));
  const hairStyle = pick(rng, availHair.length ? availHair : HAIR_STYLES);
  usedHairs.add(hairStyle);
  const hairColor = tint(rng);
  const garments = pickGarments(rng, role, usedTops);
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
    ...garments,
    accessory,
  };
}

/** Reproduce the exact pre-v2 NPC looks (mapped to v2 garments) — used to pin locked slots on profile migration. */
export function generateLegacyLineupV1(g: LegacyGuitaristKey, seeds: BandSeeds): Record<NpcRole, CharacterSpec> {
  const usedBodies = new Set<BodyType>([g.body]);
  const usedOutfits = new Set<LegacyOutfitId>([g.outfitId]);
  const usedHairs = new Set<HairStyle>([g.hairStyle]);
  return {
    vocalist: generateNpcSpecV1('vocalist', seeds.vocalist, usedBodies, usedOutfits, usedHairs),
    bassist: generateNpcSpecV1('bassist', seeds.bassist, usedBodies, usedOutfits, usedHairs),
    drummer: generateNpcSpecV1('drummer', seeds.drummer, usedBodies, usedOutfits, usedHairs),
  };
}

/**
 * Build a reproducible 4-member band from guitarist spec + 3 NPC uint32 seeds (+ optional pinned looks).
 * Invariants (ADR-0003 + spec §5.6): 4 distinct body types and 4 distinct TOPs.
 * A pin is used only when its body and TOP are still free on its turn; otherwise the seed generator fills the slot.
 */
export function generateBandLineup(guitarist: CharacterSpec, seeds: BandSeeds, pins: BandPins = {}): BandLineup {
  const usedBodies = new Set<BodyType>([guitarist.body]);
  const usedTops = new Set<TopId>([guitarist.top.id]);
  const usedHairs = new Set<HairStyle>([guitarist.hair.style]);
  const out = { guitarist: cloneCharacterSpec(guitarist) } as BandLineup;
  for (const role of NPC_ORDER) {
    const pin = pins[role];
    if (pin && !usedBodies.has(pin.body) && !usedTops.has(pin.top.id)) {
      usedBodies.add(pin.body);
      usedTops.add(pin.top.id);
      usedHairs.add(pin.hair.style);
      out[role] = { ...cloneCharacterSpec(pin), role };
    } else {
      out[role] = generateNpcSpecV2(role, seeds[role], usedBodies, usedTops, usedHairs);
    }
  }
  return out;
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
