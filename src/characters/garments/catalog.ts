import { BOTTOM_IDS, SHOE_IDS, TOP_IDS, type GarmentId } from '../characterSpec';
import { BOTTOM_DEFS } from './bottoms';
import { COMBAT_BOOTS } from './shoes';
import { TOP_DEFS } from './tops';
import type { GarmentDef } from './types';

const placeholder = (base: GarmentDef, id: GarmentId): GarmentDef => ({ ...base, id, placeholder: true });

/** Every GarmentId resolves to a def; ids without a dedicated builder reuse their segment default until Slices 3–4. */
export const GARMENT_DEFS = Object.fromEntries([
  ...TOP_IDS.map((id) => [id, TOP_DEFS.find((d) => d.id === id) ?? placeholder(TOP_DEFS[0], id)]),
  ...BOTTOM_IDS.map((id) => [id, BOTTOM_DEFS.find((d) => d.id === id) ?? placeholder(BOTTOM_DEFS[0], id)]),
  ...SHOE_IDS.map((id) => [id, id === COMBAT_BOOTS.id ? COMBAT_BOOTS : placeholder(COMBAT_BOOTS, id)]),
]) as Record<GarmentId, GarmentDef>;
