import { BODY_PROPORTIONS, BODY_TYPES, type BodyType, type BodyProportion } from '../characterSpec';

/**
 * Numeric body skeleton per BodyType (spec §5.2). Replaces torso.scale: every body and garment
 * dimension is read from here, in unscaled torso / limb pivot space.
 */
export interface BodyFrame {
  thighLen: number;
  shinLen: number;
  /** Hip pivot height above the deck (root space). */
  hipY: number;
  /** Torso pivot (hipY + 0.08) up to the neck base. */
  torsoLen: number;
  /** Neck base height in torso space. */
  neckY: number;
  /** Shoulder pivot |x| in torso space. */
  shoulderHalfW: number;
  /** [rx, rz] half-extents. */
  chest: [number, number];
  waist: [number, number];
  hips: [number, number];
  /** Forward belly bulge at the waist (heavy only). */
  belly: number;
  upperArmLen: number;
  foreArmLen: number;
  armR: number;
  legR: number;
  headScale: number;
  /** Instrument mount in torso space. */
  strap: [number, number, number];
}

const ARM_SEGMENT = 0.42; // uniform on every body so fret/strum poses land on a constant-size instrument

function frameFrom(p: BodyProportion, belly: number): BodyFrame {
  const legH = 0.88 * p.height;
  const depth = Math.max(0.85, p.width * 0.92);
  return {
    thighLen: legH * 0.52,
    shinLen: legH * 0.48,
    hipY: 0.18 + legH,
    torsoLen: 0.84 * p.height,
    neckY: 0.84 * p.height,
    shoulderHalfW: 0.48 * p.width,
    chest: [0.4 * p.width, 0.22 * depth],
    waist: [0.33 * p.width, 0.2 * depth],
    hips: [0.36 * p.width, 0.21 * depth],
    belly,
    upperArmLen: ARM_SEGMENT,
    foreArmLen: ARM_SEGMENT,
    armR: 0.1 * Math.sqrt(p.width),
    legR: 0.15 * p.width,
    headScale: 1.18 * p.head,
    strap: [0.04 * p.width, 0.24 * p.height, 0.34 * depth],
  };
}

export const BODY_FRAMES: Record<BodyType, BodyFrame> = Object.fromEntries(
  BODY_TYPES.map((b) => [b, frameFrom(BODY_PROPORTIONS[b], b === 'heavy' ? 0.1 : 0)]),
) as Record<BodyType, BodyFrame>;
