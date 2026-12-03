export type BodyType = 'skinny' | 'regular' | 'heavy' | 'tall' | 'short';
export type CharacterRole = 'guitarist' | 'vocalist' | 'bassist' | 'drummer' | 'crowd';
export type HairStyle =
  | 'spiky'
  | 'twintails'
  | 'wolfcut'
  | 'pompadour'
  | 'vkei'
  | 'ponytail'
  | 'mohawk'
  | 'longMetal'
  | 'afro'
  | 'bob'
  | 'flame'
  | 'baldBeard';
/** v1 single-torso outfits; kept only to migrate old saves and to drive the pre-Task-20 creator row. */
export type LegacyOutfitId = 'metalhead' | 'punk' | 'raver' | 'hawaiian' | 'hoodie' | 'dino';
export type TopId =
  | 'bandTee' | 'leatherJacket' | 'studdedVest' | 'hoodie' | 'hawaiian'
  | 'raverMesh' | 'varsity' | 'tankTop' | 'gakuran' | 'dinoHoodie';
export type BottomId =
  | 'skinnyJeans' | 'rippedJeans' | 'cargoPants' | 'leatherPants'
  | 'plaidSkirt' | 'shorts' | 'trackPants' | 'baggyJeans';
export type ShoeId =
  | 'highTops' | 'lowCanvas' | 'combatBoots' | 'platformCreepers'
  | 'skateShoes' | 'kneeBoots' | 'chelseaBoots';
export type GarmentSegment = 'top' | 'bottom' | 'shoes';
export type GarmentId = TopId | BottomId | ShoeId;
/** color/accent index into ART_PALETTE_TINTS. */
export interface GarmentPick<T extends GarmentId> {
  id: T;
  color: number;
  accent: number;
}
export type AccessoryId = 'sunglasses' | 'headband' | 'hat';
export type FaceId = 'smirk' | 'fierce' | 'hyped' | 'goofy' | 'cool';

export interface CharacterSpec {
  schemaVersion: 2;
  seed: number;
  role: CharacterRole;
  name?: string;
  body: BodyType;
  skinTone: number;
  hair: { style: HairStyle; color: number };
  face: FaceId;
  top: GarmentPick<TopId>;
  bottom: GarmentPick<BottomId>;
  shoes: GarmentPick<ShoeId>;
  accessory: AccessoryId | null;
}

export const BODY_TYPES: readonly BodyType[] = ['skinny', 'regular', 'heavy', 'tall', 'short'];
export const HAIR_STYLES: readonly HairStyle[] = [
  'spiky',
  'twintails',
  'wolfcut',
  'pompadour',
  'vkei',
  'ponytail',
  'mohawk',
  'longMetal',
  'afro',
  'bob',
  'flame',
  'baldBeard',
];

export const HAIR_STYLE_LABELS: Record<HairStyle, string> = {
  spiky: 'Spiky Shonen',
  twintails: 'Twin-Tails',
  wolfcut: 'Wolf-Cut',
  pompadour: 'Pompadour',
  vkei: 'Visual-Kei',
  ponytail: 'High Ponytail',
  mohawk: 'Mohawk',
  longMetal: 'Long Metal',
  afro: 'Rock Afro',
  bob: 'Anime Bob',
  flame: 'Undercut Flame',
  baldBeard: 'Bald + Beard',
};
export const LEGACY_OUTFIT_IDS: readonly LegacyOutfitId[] = ['metalhead', 'punk', 'raver', 'hawaiian', 'hoodie', 'dino'];
export const TOP_IDS: readonly TopId[] = [
  'bandTee', 'leatherJacket', 'studdedVest', 'hoodie', 'hawaiian',
  'raverMesh', 'varsity', 'tankTop', 'gakuran', 'dinoHoodie',
];
export const BOTTOM_IDS: readonly BottomId[] = [
  'skinnyJeans', 'rippedJeans', 'cargoPants', 'leatherPants',
  'plaidSkirt', 'shorts', 'trackPants', 'baggyJeans',
];
export const SHOE_IDS: readonly ShoeId[] = [
  'highTops', 'lowCanvas', 'combatBoots', 'platformCreepers',
  'skateShoes', 'kneeBoots', 'chelseaBoots',
];

export const GARMENT_LABELS: Record<GarmentId, string> = {
  bandTee: 'Band Tee', leatherJacket: 'Leather Jacket', studdedVest: 'Studded Vest', hoodie: 'Hoodie',
  hawaiian: 'Hawaiian', raverMesh: 'Raver Mesh', varsity: 'Varsity', tankTop: 'Tank Top',
  gakuran: 'Gakuran', dinoHoodie: 'Dino Hoodie',
  skinnyJeans: 'Skinny Jeans', rippedJeans: 'Ripped Jeans', cargoPants: 'Cargo Pants',
  leatherPants: 'Leather Pants', plaidSkirt: 'Plaid Skirt', shorts: 'Shorts',
  trackPants: 'Track Pants', baggyJeans: 'Baggy Jeans',
  highTops: 'High-Tops', lowCanvas: 'Low Canvas', combatBoots: 'Combat Boots',
  platformCreepers: 'Platform Creepers', skateShoes: 'Skate Shoes', kneeBoots: 'Knee Boots',
  chelseaBoots: 'Chelsea Boots',
};

/** Default palette indices per item (0 ink, 1 plum, 2 magenta, 3 volt, 4 cyan, 5 paper, 6 danger, 7 violet). */
export const GARMENT_DEFAULT_COLORS: Record<GarmentId, { color: number; accent: number }> = {
  bandTee: { color: 0, accent: 2 }, leatherJacket: { color: 0, accent: 6 }, studdedVest: { color: 1, accent: 5 },
  hoodie: { color: 7, accent: 5 }, hawaiian: { color: 4, accent: 5 }, raverMesh: { color: 1, accent: 3 },
  varsity: { color: 6, accent: 5 }, tankTop: { color: 5, accent: 0 }, gakuran: { color: 0, accent: 3 },
  dinoHoodie: { color: 4, accent: 3 },
  skinnyJeans: { color: 0, accent: 5 }, rippedJeans: { color: 1, accent: 5 }, cargoPants: { color: 1, accent: 3 },
  leatherPants: { color: 0, accent: 5 }, plaidSkirt: { color: 6, accent: 0 }, shorts: { color: 0, accent: 2 },
  trackPants: { color: 1, accent: 5 }, baggyJeans: { color: 4, accent: 5 },
  highTops: { color: 5, accent: 2 }, lowCanvas: { color: 5, accent: 0 }, combatBoots: { color: 0, accent: 5 },
  platformCreepers: { color: 0, accent: 3 }, skateShoes: { color: 4, accent: 5 }, kneeBoots: { color: 0, accent: 2 },
  chelseaBoots: { color: 1, accent: 0 },
};

/** Spec §5.1: each v1 outfit becomes one TOP + BOTTOM + FEET look. */
export const V1_OUTFIT_MAP: Record<LegacyOutfitId, { top: TopId; bottom: BottomId; shoes: ShoeId }> = {
  metalhead: { top: 'bandTee', bottom: 'rippedJeans', shoes: 'combatBoots' },
  punk: { top: 'studdedVest', bottom: 'skinnyJeans', shoes: 'combatBoots' },
  raver: { top: 'raverMesh', bottom: 'cargoPants', shoes: 'platformCreepers' },
  hawaiian: { top: 'hawaiian', bottom: 'shorts', shoes: 'lowCanvas' },
  hoodie: { top: 'hoodie', bottom: 'trackPants', shoes: 'highTops' },
  dino: { top: 'dinoHoodie', bottom: 'trackPants', shoes: 'highTops' },
};

export function defaultPick<T extends GarmentId>(id: T): GarmentPick<T> {
  return { id, ...GARMENT_DEFAULT_COLORS[id] };
}

/** Apply a v1 outfit look (tint becomes the TOP color) — used by migration and the pre-Task-20 creator row. */
export function garmentsFromLegacy(id: LegacyOutfitId, tint: number): Pick<CharacterSpec, 'top' | 'bottom' | 'shoes'> {
  const m = V1_OUTFIT_MAP[id];
  return { top: { ...defaultPick(m.top), color: tint }, bottom: defaultPick(m.bottom), shoes: defaultPick(m.shoes) };
}

/** shortcut: reverse lookup for TOPs that came from a v1 outfit; non-v1 TOPs fall back to metalhead. Removed with the old creator row (Task 20) and old torso builder (Task 8). */
export function legacyOutfitOfTop(top: TopId): LegacyOutfitId {
  return LEGACY_OUTFIT_IDS.find((o) => V1_OUTFIT_MAP[o].top === top) ?? 'metalhead';
}
export const ACCESSORY_IDS: readonly (AccessoryId | null)[] = [null, 'sunglasses', 'headband', 'hat'];
export const FACE_IDS: readonly FaceId[] = ['smirk', 'fierce', 'hyped', 'goofy', 'cool'];

export interface BodyProportion {
  readonly height: number;
  readonly width: number;
  readonly head: number;
}

/** Art Bible §3 proportions (head ~ 1/3.5 of total height). */
export const BODY_PROPORTIONS: Record<BodyType, BodyProportion> = {
  skinny:  { height: 1.05, width: 0.80, head: 1.00 },
  regular: { height: 1.00, width: 1.00, head: 1.00 },
  heavy:   { height: 0.95, width: 1.35, head: 1.00 },
  tall:    { height: 1.20, width: 0.95, head: 0.95 },
  short:   { height: 0.80, width: 1.00, head: 1.15 },
};

/** 5 stylized warm skin tones (hex). */
export const SKIN_PALETTE: readonly number[] = [
  0xd6a584,
  0xbd8462,
  0x9a6445,
  0x6e442e,
  0xe2b89b,
];

/** 8 wardrobe/hair colors strictly derived from Art Bible tokens. */
export const ART_PALETTE_TINTS: readonly number[] = [
  0x0e0a14, // 0: ink
  0x1a1326, // 1: ink-2
  0xff2e93, // 2: magenta
  0xffe600, // 3: volt-yellow
  0x19e3ff, // 4: cyan
  0xf4efe6, // 5: paper
  0xff3d2e, // 6: danger
  0x4b2470, // 7: electric violet (derived from ink-2 + magenta)
];

export const TINT_NAMES: readonly string[] = [
  'Ink',
  'Plum',
  'Magenta',
  'Volt',
  'Cyan',
  'Paper',
  'Danger',
  'Violet',
];

export const DEFAULT_KIKI_SPEC: CharacterSpec = {
  schemaVersion: 2,
  seed: 0x4b494b49,
  role: 'guitarist',
  name: 'Kiki Voltage',
  body: 'short',
  skinTone: 0,
  hair: { style: 'spiky', color: 0 },
  face: 'fierce',
  top: { id: 'bandTee', color: 2, accent: 0 },
  bottom: defaultPick('rippedJeans'),
  shoes: defaultPick('combatBoots'),
  accessory: null,
};

export function cloneCharacterSpec(spec: CharacterSpec): CharacterSpec {
  return {
    ...spec,
    hair: { ...spec.hair },
    top: { ...spec.top },
    bottom: { ...spec.bottom },
    shoes: { ...spec.shoes },
  };
}

const isTint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < ART_PALETTE_TINTS.length;

/** Missing segment => item default; present but malformed => null (reject whole spec). */
function readPick<T extends GarmentId>(raw: unknown, ids: readonly T[], fallback: T): GarmentPick<T> | null {
  if (raw === undefined) return defaultPick(fallback);
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!ids.includes(o.id as T) || !isTint(o.color) || !isTint(o.accent)) return null;
  return { id: o.id as T, color: o.color, accent: o.accent };
}

/** Validate a v1 or v2 CharacterSpec payload at trust boundaries; always returns v2. */
export function validateCharacterSpec(raw: unknown): CharacterSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1 && o.schemaVersion !== 2) return null;
  if (typeof o.seed !== 'number' || !Number.isFinite(o.seed)) return null;
  if (typeof o.role !== 'string') return null;
  if (!BODY_TYPES.includes(o.body as BodyType)) return null;
  if (typeof o.skinTone !== 'number' || o.skinTone < 0 || o.skinTone >= SKIN_PALETTE.length) return null;
  if (!FACE_IDS.includes(o.face as FaceId)) return null;

  const hair = o.hair as Record<string, unknown> | undefined;
  if (!hair || !HAIR_STYLES.includes(hair.style as HairStyle)) return null;
  if (typeof hair.color !== 'number' || hair.color < 0 || hair.color >= ART_PALETTE_TINTS.length) return null;

  const acc = o.accessory === undefined ? null : o.accessory;
  if (acc !== null && !ACCESSORY_IDS.includes(acc as AccessoryId)) return null;

  let garments: Pick<CharacterSpec, 'top' | 'bottom' | 'shoes'>;
  if (o.schemaVersion === 1) {
    const outfit = o.outfit as Record<string, unknown> | undefined;
    if (!outfit || !LEGACY_OUTFIT_IDS.includes(outfit.id as LegacyOutfitId)) return null;
    if (typeof outfit.tint !== 'number' || outfit.tint < 0 || outfit.tint >= ART_PALETTE_TINTS.length) return null;
    garments = garmentsFromLegacy(outfit.id as LegacyOutfitId, Math.floor(outfit.tint));
  } else {
    const top = readPick(o.top, TOP_IDS, DEFAULT_KIKI_SPEC.top.id);
    const bottom = readPick(o.bottom, BOTTOM_IDS, DEFAULT_KIKI_SPEC.bottom.id);
    const shoes = readPick(o.shoes, SHOE_IDS, DEFAULT_KIKI_SPEC.shoes.id);
    if (!top || !bottom || !shoes) return null;
    garments = { top, bottom, shoes };
  }

  return {
    schemaVersion: 2,
    seed: o.seed >>> 0,
    role: o.role as CharacterRole,
    name: typeof o.name === 'string' ? o.name.slice(0, 28) : undefined,
    body: o.body as BodyType,
    skinTone: Math.floor(o.skinTone),
    hair: { style: hair.style as HairStyle, color: Math.floor(hair.color) },
    face: o.face as FaceId,
    ...garments,
    accessory: acc as AccessoryId | null,
  };
}
