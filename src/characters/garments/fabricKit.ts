import * as THREE from 'three';
import { makeToonMaterial } from '../wardrobe';
import type { FabricKind, GarmentMaterialTier } from './types';

interface FabricPreset {
  roughness: number;
  metalness: number;
  sheen: number;
  clearcoat: number;
  /** How far the palette color pulls the fabric's own base color (spec §5.3). */
  tintStrength: number;
  baseHex: number;
}

export const FABRIC_PRESETS: Record<FabricKind, FabricPreset> = {
  cotton: { roughness: 0.86, metalness: 0, sheen: 0.6, clearcoat: 0, tintStrength: 1, baseHex: 0xffffff },
  denim: { roughness: 0.8, metalness: 0, sheen: 0.3, clearcoat: 0, tintStrength: 0.35, baseHex: 0x2c4a7a },
  leather: { roughness: 0.4, metalness: 0, sheen: 0, clearcoat: 0.35, tintStrength: 0.85, baseHex: 0x1a1414 },
  nylon: { roughness: 0.5, metalness: 0, sheen: 0.25, clearcoat: 0, tintStrength: 1, baseHex: 0xffffff },
  knit: { roughness: 0.92, metalness: 0, sheen: 0.7, clearcoat: 0, tintStrength: 1, baseHex: 0xffffff },
  mesh: { roughness: 0.6, metalness: 0, sheen: 0.4, clearcoat: 0, tintStrength: 1, baseHex: 0xffffff },
  rubber: { roughness: 0.92, metalness: 0, sheen: 0, clearcoat: 0, tintStrength: 0, baseHex: 0x141218 },
  canvas: { roughness: 0.82, metalness: 0, sheen: 0.3, clearcoat: 0, tintStrength: 1, baseHex: 0xffffff },
  metal: { roughness: 0.3, metalness: 1, sheen: 0, clearcoat: 0, tintStrength: 0, baseHex: 0xcfd8e3 },
};

/** Final fabric color = lerp(fabric base, palette color, tintStrength), in linear space. */
export function fabricColor(kind: FabricKind, paletteHex: number): THREE.Color {
  const p = FABRIC_PRESETS[kind];
  return new THREE.Color(p.baseHex).lerp(new THREE.Color(paletteHex), p.tintStrength);
}

const cache = new Map<string, THREE.Material>();

/** Shared garment material per (fabric, color, tier): toon on Low, MeshPhysicalMaterial otherwise. */
export function createFabricMaterial(kind: FabricKind, paletteHex: number, tier: GarmentMaterialTier, exact = false): THREE.Material {
  const key = `${kind}:${paletteHex}:${tier}:${exact}`;
  const hit = cache.get(key);
  if (hit) return hit;
  // exact: fixed-color details (gold buttons, white fray) keep their hex instead of the fabric tint rule
  const color = exact ? new THREE.Color(paletteHex) : fabricColor(kind, paletteHex);
  const p = FABRIC_PRESETS[kind];
  const mat =
    tier === 'toon'
      ? makeToonMaterial(color.getHex())
      : new THREE.MeshPhysicalMaterial({
          color,
          roughness: p.roughness,
          metalness: p.metalness,
          sheen: p.sheen,
          sheenRoughness: 0.6,
          sheenColor: color.clone().offsetHSL(0, 0, 0.2),
          clearcoat: p.clearcoat,
          clearcoatRoughness: 0.4,
        });
  cache.set(key, mat);
  return mat;
}
