import * as THREE from 'three';
import { mergeParts } from '../../render/utils';
import type { CharacterLod } from '../garments/types';
import type { BodyFrame } from './bodyFrame';
import { loftGeometry, type LoftRing } from './loft';

export type Range = [number, number];

/**
 * v ranges (0 = part start, 1 = part end, by ring height) hidden under garments; their skin is not built.
 * A part can hold several disjoint ranges (jeans waistband + cropped top leave belly skin between them).
 */
export interface BodyCoverage {
  pelvis: Range[];
  torso: Range[];
  upperArm: Range[];
  foreArm: Range[];
  thigh: Range[];
  shin: Range[];
  foot: boolean;
}

export const NO_COVERAGE: BodyCoverage = {
  pelvis: [], torso: [], upperArm: [], foreArm: [], thigh: [], shin: [], foot: false,
};

export type BodyPart = 'pelvis' | 'torso' | 'upperArm' | 'foreArm' | 'hand' | 'thigh' | 'shin' | 'foot';

/** Torso-space shoulder pivot height as a fraction of torsoLen (old rig: 0.66 / 0.84). */
export const SHOULDER_Y_FRAC = 0.66 / 0.84;
/** Head pivot height as a multiple of neckY (old rig: 0.90 / 0.84). */
export const HEAD_Y_FRAC = 0.9 / 0.84;
/** Elbow → hand-centre distance below the elbow pivot. */
export const HAND_CENTER = 0.42;

const ring = (y: number, rx: number, rz: number, cx = 0, cz = 0): LoftRing => ({ y, rx, rz, cx, cz });

/**
 * Anatomical cross-section profiles per part, each in its own pivot space:
 * pelvis → pelvis group (deck-relative y), torso → torso pivot, upperArm → shoulder, foreArm → elbow,
 * thigh → hip, shin → knee. Limbs hang along -Y. Garments offset these same rings (spec §5.3).
 */
export function bodyRings(f: BodyFrame, hipY: number): Record<Exclude<BodyPart, 'hand' | 'foot'>, LoftRing[]> {
  const L = f.torsoLen;
  const [hx, hz] = f.hips;
  const [wx, wz] = f.waist;
  const [cx, cz] = f.chest;
  return {
    // waist (top ring) sits just under the torso pivot so a twisting torso never drags the waistband
    // through a top's hem (final review #2)
    pelvis: [
      ring(hipY - 0.16, hx * 0.62, hz * 0.8),
      ring(hipY - 0.07, hx * 0.95, hz * 0.98),
      ring(hipY, hx, hz),
      ring(hipY + 0.03, hx * 0.98, hz * 0.98),
    ],
    torso: [
      ring(-0.06, hx * 0.98, hz * 0.98),
      // belly bulges the front only: cz shift + equal rz growth keeps the back plane fixed
      ring(0.1, (hx + wx) / 2, (hz + wz) / 2 + f.belly * 0.5, 0, f.belly * 0.5),
      ring(0.28 * L, wx, wz + f.belly, 0, f.belly),
      ring(0.46 * L, (wx + cx) / 2, (wz + cz) / 2 + f.belly * 0.6, 0, f.belly * 0.6),
      ring(0.64 * L, cx, cz),
      ring(0.8 * L, f.shoulderHalfW * 0.94, cz * 0.86),
      ring(0.9 * L, f.shoulderHalfW * 0.56, cz * 0.72),
      ring(L, 0.1, 0.09),
      ring(L + 0.12, 0.085, 0.08),
    ],
    upperArm: [
      ring(0.11, f.armR * 0.4, f.armR * 0.4),
      ring(0.05, f.armR * 1.12, f.armR * 1.05),
      ring(-0.12, f.armR * 1.04, f.armR),
      ring(-f.upperArmLen * 0.6, f.armR * 0.95, f.armR * 0.9),
      ring(-f.upperArmLen - 0.02, f.armR * 0.8, f.armR * 0.78),
    ],
    foreArm: [
      ring(0.07, f.armR * 0.35, f.armR * 0.35),
      ring(0.02, f.armR * 0.84, f.armR * 0.8),
      ring(-0.1, f.armR * 0.86, f.armR * 0.78),
      ring(-(HAND_CENTER - 0.09), f.armR * 0.58, f.armR * 0.5),
    ],
    thigh: [
      ring(0.07, f.legR * 1.02, f.legR * 0.98),
      ring(-0.06, f.legR * 1.08, f.legR * 1.02),
      ring(-f.thighLen * 0.55, f.legR * 0.98, f.legR * 0.94),
      ring(-f.thighLen - 0.03, f.legR * 0.8, f.legR * 0.8),
    ],
    shin: [
      ring(0.06, f.legR * 0.42, f.legR * 0.42),
      ring(0.01, f.legR * 0.82, f.legR * 0.82),
      ring(-f.shinLen * 0.3, f.legR * 0.86, f.legR * 0.84, 0, -0.01),
      ring(-f.shinLen * 0.75, f.legR * 0.62, f.legR * 0.6),
      ring(-f.shinLen - 0.04, f.legR * 0.5, f.legR * 0.5),
    ],
  };
}

/** Normalised height of every ring along the part (0 = first ring, 1 = last ring). */
function ringV(rings: readonly LoftRing[]): number[] {
  const y0 = rings[0].y;
  const span = rings[rings.length - 1].y - y0;
  return rings.map((r) => (span === 0 ? 0 : (r.y - y0) / span));
}

/**
 * Loft only the uncovered stretches of a part. Each kept stretch reaches one ring into the
 * covered range so skin always tucks under the garment edge (no gap at the hem).
 */
function loftUncovered(rings: readonly LoftRing[], cover: readonly Range[], radial: number): THREE.BufferGeometry | undefined {
  const v = ringV(rings);
  const inside = v.map((x) => cover.some(([a, b]) => x > a + 1e-6 && x < b - 1e-6));
  const keep = inside.map((ins, i) => !ins || (i > 0 && !inside[i - 1]) || (i < inside.length - 1 && !inside[i + 1]));
  const covered = v.map((x) => cover.some(([a, b]) => x >= a - 1e-6 && x <= b + 1e-6));
  const runs: LoftRing[][] = [];
  let run: LoftRing[] = [];
  keep.forEach((k, i) => {
    // a stretch is skin only while at least one of its end rings is visible
    if (k && (run.length === 0 || !(covered[i] && covered[i - 1]))) run.push(rings[i]);
    else {
      if (run.length > 1) runs.push(run);
      run = k ? [rings[i]] : [];
    }
  });
  if (run.length > 1) runs.push(run);
  if (runs.length === 0) return undefined;
  const ident = new THREE.Matrix4();
  return mergeParts(runs.map((r) => ({ geo: loftGeometry(r, radial), matrix: ident })));
}

/** Cartoon mitten hand with a separate thumb, built for the -X arm (thumb toward +X = medial). */
function handGeometry(radial: number): THREE.BufferGeometry {
  const palm = loftGeometry(
    [
      ring(-(HAND_CENTER - 0.1), 0.06, 0.045),
      ring(-(HAND_CENTER - 0.04), 0.105, 0.062),
      ring(-(HAND_CENTER + 0.05), 0.1, 0.058),
      ring(-(HAND_CENTER + 0.1), 0.055, 0.038),
    ],
    radial,
    { end: true },
  );
  const thumb = loftGeometry(
    [
      ring(-(HAND_CENTER - 0.05), 0.032, 0.03, 0.07, 0.02),
      ring(-(HAND_CENTER), 0.028, 0.026, 0.115, 0.035),
      ring(-(HAND_CENTER + 0.04), 0.014, 0.014, 0.13, 0.04),
    ],
    Math.max(6, radial / 2),
    { end: true },
  );
  const ident = new THREE.Matrix4();
  return mergeParts([
    { geo: palm, matrix: ident },
    { geo: thumb, matrix: ident },
  ]);
}

/** Foot volume pointing +Z, top of the ankle at the shin end (knee space). */
function footGeometry(f: BodyFrame, radial: number): THREE.BufferGeometry {
  const g = loftGeometry(
    [
      ring(-0.08, f.legR * 0.36, 0.045),
      ring(0.0, f.legR * 0.48, 0.055),
      ring(0.14, f.legR * 0.52, 0.045),
      ring(0.24, f.legR * 0.36, 0.03),
    ],
    radial,
    { start: true, end: true },
  );
  g.rotateX(Math.PI / 2); // loft axis +Y → +Z
  g.translate(0, -f.shinLen - 0.08, 0);
  return g;
}

/** Skin geometry per body part from the frame, omitting every ring range hidden by garments. */
export function buildBodyGeometries(
  frame: BodyFrame,
  cover: BodyCoverage,
  lod: CharacterLod,
  hipY = frame.hipY,
): Partial<Record<BodyPart, THREE.BufferGeometry>> {
  const radial = lod === 'hero' ? 16 : 8;
  const r = bodyRings(frame, hipY);
  const out: Partial<Record<BodyPart, THREE.BufferGeometry>> = {};
  for (const part of ['pelvis', 'torso', 'upperArm', 'foreArm', 'thigh', 'shin'] as const) {
    const g = loftUncovered(r[part], cover[part], radial);
    if (g) out[part] = g;
  }
  out.hand = handGeometry(radial);
  if (!cover.foot) out.foot = footGeometry(frame, radial);
  return out;
}

/** Mirror a geometry across X (left/right pair = reflection) and restore CCW winding. */
export function mirrorX(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone();
  g.scale(-1, 1, 1);
  const idx = g.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, b);
    }
    idx.needsUpdate = true;
  }
  return g;
}
