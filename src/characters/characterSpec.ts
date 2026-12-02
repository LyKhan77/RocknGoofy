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
export type OutfitId = 'metalhead' | 'punk' | 'raver' | 'hawaiian' | 'hoodie' | 'dino';
export type AccessoryId = 'sunglasses' | 'headband' | 'hat';
export type FaceId = 'smirk' | 'fierce' | 'hyped' | 'goofy' | 'cool';

export interface CharacterSpec {
  schemaVersion: 1;
  seed: number;
  role: CharacterRole;
  name?: string;
  body: BodyType;
  skinTone: number;
  hair: { style: HairStyle; color: number };
  face: FaceId;
  outfit: { id: OutfitId; tint: number };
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
export const OUTFIT_IDS: readonly OutfitId[] = ['metalhead', 'punk', 'raver', 'hawaiian', 'hoodie', 'dino'];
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
  schemaVersion: 1,
  seed: 0x4b494b49,
  role: 'guitarist',
  name: 'Kiki Voltage',
  body: 'short',
  skinTone: 0,
  hair: { style: 'spiky', color: 0 },
  face: 'fierce',
  outfit: { id: 'metalhead', tint: 2 },
  accessory: null,
};

export function cloneCharacterSpec(spec: CharacterSpec): CharacterSpec {
  return {
    ...spec,
    hair: { ...spec.hair },
    outfit: { ...spec.outfit },
  };
}

export function validateCharacterSpec(raw: unknown): CharacterSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1) return null;
  if (typeof o.seed !== 'number' || !Number.isFinite(o.seed)) return null;
  if (typeof o.role !== 'string') return null;
  if (!BODY_TYPES.includes(o.body as BodyType)) return null;
  if (typeof o.skinTone !== 'number' || o.skinTone < 0 || o.skinTone >= SKIN_PALETTE.length) return null;
  if (!FACE_IDS.includes(o.face as FaceId)) return null;

  const hair = o.hair as Record<string, unknown> | undefined;
  if (!hair || !HAIR_STYLES.includes(hair.style as HairStyle)) return null;
  if (typeof hair.color !== 'number' || hair.color < 0 || hair.color >= ART_PALETTE_TINTS.length) return null;

  const outfit = o.outfit as Record<string, unknown> | undefined;
  if (!outfit || !OUTFIT_IDS.includes(outfit.id as OutfitId)) return null;
  if (typeof outfit.tint !== 'number' || outfit.tint < 0 || outfit.tint >= ART_PALETTE_TINTS.length) return null;

  const acc = o.accessory === undefined ? null : o.accessory;
  if (acc !== null && !ACCESSORY_IDS.includes(acc as AccessoryId)) return null;

  return {
    schemaVersion: 1,
    seed: o.seed >>> 0,
    role: o.role as CharacterRole,
    name: typeof o.name === 'string' ? o.name.slice(0, 28) : undefined,
    body: o.body as BodyType,
    skinTone: Math.floor(o.skinTone),
    hair: { style: hair.style as HairStyle, color: Math.floor(hair.color) },
    face: o.face as FaceId,
    outfit: { id: outfit.id as OutfitId, tint: Math.floor(outfit.tint) },
    accessory: acc as AccessoryId | null,
  };
}
