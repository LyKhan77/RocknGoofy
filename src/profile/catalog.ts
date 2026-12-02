export type GearCategory = 'guitarBody' | 'guitarFinish' | 'neckSurface' | 'neckInlay' | 'wardrobe';

export interface GearItemDef {
  readonly id: string;
  readonly category: GearCategory;
  readonly value: string;
  readonly label: string;
  readonly price: number; // 0 = starter unlocked by default
}

export const GEAR_CATALOG: readonly GearItemDef[] = [
  // Guitar bodies
  { id: 'body:double-cut', category: 'guitarBody', value: 'double-cut', label: 'Double-Cut', price: 0 },
  { id: 'body:single-cut', category: 'guitarBody', value: 'single-cut', label: 'Single-Cut', price: 40 },
  { id: 'body:v-body',     category: 'guitarBody', value: 'v-body',     label: 'V-Body',     price: 75 },
  { id: 'body:zap',        category: 'guitarBody', value: 'zap',        label: 'Zap Bolt',   price: 120 },

  // Guitar finishes
  { id: 'finish:solid',    category: 'guitarFinish', value: 'solid',    label: 'Solid',    price: 0 },
  { id: 'finish:matte',    category: 'guitarFinish', value: 'matte',    label: 'Matte',    price: 0 },
  { id: 'finish:burst',    category: 'guitarFinish', value: 'burst',    label: 'Burst',    price: 45 },
  { id: 'finish:sparkle',  category: 'guitarFinish', value: 'sparkle',  label: 'Sparkle',  price: 60 },
  { id: 'finish:pearl',    category: 'guitarFinish', value: 'pearl',    label: 'Pearl',    price: 80 },
  { id: 'finish:gold-top', category: 'guitarFinish', value: 'gold-top', label: 'Gold-Top', price: 100 },

  // NeckSkin surfaces
  { id: 'surface:rosewood', category: 'neckSurface', value: 'rosewood', label: 'Rosewood', price: 0 },
  { id: 'surface:maple',    category: 'neckSurface', value: 'maple',    label: 'Maple',    price: 35 },
  { id: 'surface:carbon',   category: 'neckSurface', value: 'carbon',   label: 'Carbon',   price: 65 },
  { id: 'surface:neon',     category: 'neckSurface', value: 'neon',     label: 'Neon Grid', price: 90 },

  // NeckSkin inlays
  { id: 'inlay:dot',   category: 'neckInlay', value: 'dot',   label: 'Dot',   price: 0 },
  { id: 'inlay:block', category: 'neckInlay', value: 'block', label: 'Block', price: 30 },
  { id: 'inlay:bolt',  category: 'neckInlay', value: 'bolt',  label: 'Bolt',  price: 55 },
  { id: 'inlay:skull', category: 'neckInlay', value: 'skull', label: 'Skull', price: 85 },

  // Premium wardrobe items
  { id: 'outfit:raver',   category: 'wardrobe', value: 'raver',      label: 'Outfit: Raver Neon', price: 50 },
  { id: 'outfit:dino',    category: 'wardrobe', value: 'dino',       label: 'Outfit: Dino Mascot', price: 110 },
  { id: 'acc:sunglasses', category: 'wardrobe', value: 'sunglasses', label: 'Shades',             price: 40 },
  { id: 'acc:hat',        category: 'wardrobe', value: 'hat',        label: 'Festival Hat',       price: 45 },
];

export const STARTER_UNLOCKS: readonly string[] = GEAR_CATALOG.filter((g) => g.price === 0).map(
  (g) => g.id,
);

export function findGearItem(id: string): GearItemDef | undefined {
  return GEAR_CATALOG.find((g) => g.id === id);
}

export function isItemUnlocked(unlocks: readonly string[], id: string): boolean {
  const item = findGearItem(id);
  if (!item || item.price === 0) return true;
  return unlocks.includes(id);
}

export function gradeForAccuracy(accRatio: number, cleared: boolean): string {
  if (!cleared) return 'F';
  if (accRatio >= 0.95) return 'S';
  if (accRatio >= 0.88) return 'A';
  if (accRatio >= 0.78) return 'B';
  if (accRatio >= 0.65) return 'C';
  return 'D';
}

export function computePicksReward(score: number, accRatio: number, cleared: boolean): number {
  const base = cleared ? 25 : 10;
  const scoreBonus = Math.min(60, Math.floor(score / 400));
  const accBonus = cleared ? Math.round(accRatio * 35) : 0;
  return base + scoreBonus + accBonus;
}
