import { NO_COVERAGE, type BodyCoverage } from '../body/bodyMesh';
import type { CharacterSpec, GarmentId, GarmentPick, GarmentSegment } from '../characterSpec';
import { GARMENT_DEFS } from './catalog';
import type { GarmentContext, GarmentPiece } from './types';

/** Draw/clip order: skin 0 < bottom 1 < top 2 < shoes 3 (boot shafts sit over jeans). */
export const SEGMENT_LAYER: Record<GarmentSegment, number> = { bottom: 1, top: 2, shoes: 3 };

export interface PlacedPiece extends GarmentPiece {
  layer: number;
  pick: GarmentPick<GarmentId>;
}

type Range = [number, number];
const union = (a: Range, b: Range | undefined): Range => {
  if (!b) return a;
  if (a[0] > 1) return b; // NO_COVERAGE sentinel
  return [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
};

/** Build TOP + BOTTOM + FEET pieces for a spec and the union of skin they hide. */
export function buildGarments(spec: CharacterSpec, ctx: GarmentContext): { pieces: PlacedPiece[]; coverage: BodyCoverage } {
  const pieces: PlacedPiece[] = [];
  const coverage: BodyCoverage = { ...NO_COVERAGE };
  for (const segment of ['bottom', 'top', 'shoes'] as const) {
    const pick = spec[segment] as GarmentPick<GarmentId>;
    const def = GARMENT_DEFS[pick.id];
    const cov = def.coverage(ctx);
    for (const part of ['pelvis', 'torso', 'upperArm', 'foreArm', 'thigh', 'shin'] as const) {
      coverage[part] = union(coverage[part], cov[part]);
    }
    coverage.foot = coverage.foot || Boolean(cov.foot);
    for (const p of def.build(ctx)) pieces.push({ ...p, layer: SEGMENT_LAYER[segment], pick });
  }
  return { pieces, coverage };
}
