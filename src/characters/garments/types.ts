import type * as THREE from 'three';
import type { LoftRing } from '../body/loft';
import type { Range } from '../body/bodyMesh';
import type { BodyFrame } from '../body/bodyFrame';
import type { GarmentId, GarmentSegment } from '../characterSpec';
import type { GarmentMaterialTier } from '../../core/config';

export type { GarmentMaterialTier };

/** Geometry detail level: band members are 'hero'; crowd Tier A uses 'low' (spec §5.6). */
export type CharacterLod = 'hero' | 'low';

export type FabricKind = 'cotton' | 'denim' | 'leather' | 'nylon' | 'knit' | 'mesh' | 'rubber' | 'canvas' | 'metal';

/** Rig pivot a garment piece is parented to. R = the -X arm/leg (character right), L = +X. */
export type RigPivot = 'pelvis' | 'torso' | 'shL' | 'shR' | 'elL' | 'elR' | 'hipL' | 'hipR' | 'kneeL' | 'kneeR';

/** One garment surface. paint: palette color / accent, the wearer's skin (rips), or a fixed hex. */
export interface GarmentPiece {
  pivot: RigPivot;
  geo: THREE.BufferGeometry;
  fabric: FabricKind;
  paint: 'color' | 'accent' | 'skin' | 'fixed';
  fixedHex?: number;
  outline: boolean;
  /** Lap drape of a seated skirt: rests on the thighs and meets the tee hem cloth-on-cloth (harness skips torso-hem contact). */
  drape?: boolean;
  /** Shell that wraps both thighs (skirt): the harness also checks thigh meshes against it. */
  enclosesThighs?: boolean;
  /** Added to the segment layer: tights under a skirt/shorts use -0.5. */
  layerOffset?: number;
  /** Loft rings of a shell piece, in pivot space — used by the clipping harness. */
  rings?: LoftRing[];
}

/** Everything a garment builder needs, in pivot spaces of the wearer. */
export interface GarmentContext {
  frame: BodyFrame;
  lod: CharacterLod;
  seated: boolean;
  /** Pelvis-space hip height the body rings were built for. */
  hipY: number;
  /** Deck (floor) height in knee-pivot space, for planting soles. */
  kneeDeckY: number;
}

/** One covered v range per body part (plus whether the feet are hidden). */
export type GarmentCoverage = Partial<Record<'pelvis' | 'torso' | 'upperArm' | 'foreArm' | 'thigh' | 'shin', Range>> & { foot?: boolean };

export interface GarmentDef {
  id: GarmentId;
  segment: GarmentSegment;
  /** True while the item still reuses its segment default's geometry (filled in Slices 3–4). */
  placeholder?: boolean;
  /** Skin ranges hidden by this item; v units depend on the frame, so it is computed per wearer. */
  coverage(ctx: GarmentContext): GarmentCoverage;
  build(ctx: GarmentContext): GarmentPiece[];
}
