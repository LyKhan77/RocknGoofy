import * as THREE from 'three';
import { createRng } from '../core/rng';
import type { PropKind, VenueLayout, VenuePropPlacement, VenueSpec } from './venueSpec';

/** Prop kinds added by the festival grounds (spec 2026-12-14); every one carries a footprint. */
export const GROUNDS_KINDS: ReadonlySet<PropKind> = new Set<PropKind>([
  'food-truck',
  'string-lights',
  'art-amp-knob',
  'art-pick-tower',
  'foh-tower',
  'scaffold',
  'delay-tower',
  'stage2-tent',
  'tour-bus',
  'trailer',
  'genset',
  'catering-tent',
]);

/** World AABB of a prop's rotated footprint, from its base up to targetHeight; null without a footprint. */
export function propBox(p: VenuePropPlacement): THREE.Box3 | null {
  if (!p.footprint) return null;
  const [w, d] = p.footprint;
  const c = Math.abs(Math.cos(p.rotY));
  const s = Math.abs(Math.sin(p.rotY));
  const hx = (w * c + d * s) / 2;
  const hz = (w * s + d * c) / 2;
  const [x, y, z] = p.pos;
  return new THREE.Box3(new THREE.Vector3(x - hx, y, z - hz), new THREE.Vector3(x + hx, y + p.targetHeight, z + hz));
}

export function insideField(l: VenueLayout, x: number, z: number): boolean {
  return Math.abs(x) <= l.field.halfX && z >= l.field.zMin && z <= l.field.zMax;
}

export function crowdHalfWidth(l: VenueLayout, z: number): number {
  const a = l.crowdArea;
  const k = Math.min(1, Math.max(0, (z - a.zMin) / (a.zMax - a.zMin)));
  return a.halfWNear + (a.halfWFar - a.halfWNear) * k;
}

export function insideCrowdArea(l: VenueLayout, x: number, z: number): boolean {
  const a = l.crowdArea;
  return z >= a.zMin && z <= a.zMax && Math.abs(x) <= crowdHalfWidth(l, z);
}

const ray = new THREE.Ray();
const hit = new THREE.Vector3();

export function segmentHitsBox(a: THREE.Vector3, b: THREE.Vector3, box: THREE.Box3): boolean {
  if (box.containsPoint(a)) return true;
  const len = a.distanceTo(b);
  ray.origin.copy(a);
  ray.direction.subVectors(b, a).normalize();
  return ray.intersectBox(box, hit) !== null && a.distanceTo(hit) <= len;
}

function footprintBlocker(spec: VenueSpec, margin: number): (x: number, z: number) => boolean {
  const boxes = spec.props.map(propBox).filter((b): b is THREE.Box3 => b !== null);
  return (x, z) =>
    boxes.some((b) => x >= b.min.x - margin && x <= b.max.x + margin && z >= b.min.z - margin && z <= b.max.z + margin);
}

/** Deterministic audience positions for one crowd band, front-biased, never inside a prop footprint. */
export function crowdSlots(
  spec: VenueSpec,
  count: number,
  seed: number,
  band: 'near' | 'far',
): { x: Float32Array; z: Float32Array } {
  const l = spec.layout;
  const a = l.crowdArea;
  const rng = createRng(seed);
  const blocked = footprintBlocker(spec, 0.5);
  const z0 = band === 'near' ? a.zMin : a.zSplit;
  const z1 = band === 'near' ? a.zSplit : a.zMax;
  const xs = new Float32Array(count);
  const zs = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    for (let tries = 0; ; tries++) {
      if (tries >= 50) throw new Error('crowdSlots: area too full');
      let px: number;
      let pz: number;
      if (band === 'far' && l.crowdClusters.length > 0 && rng() < l.clusterShare) {
        const [cx, cz, r] = l.crowdClusters[Math.floor(rng() * l.crowdClusters.length) % l.crowdClusters.length];
        const ang = rng() * Math.PI * 2;
        const rad = r * Math.sqrt(rng());
        px = cx + Math.cos(ang) * rad;
        pz = cz + Math.sin(ang) * rad;
      } else {
        pz = z0 + (z1 - z0) * Math.pow(rng(), 1.35);
        px = (rng() * 2 - 1) * crowdHalfWidth(l, pz);
      }
      if (!blocked(px, pz)) {
        xs[i] = px;
        zs[i] = pz;
        break;
      }
    }
  }
  return { x: xs, z: zs };
}

const WHEEL_KEEP_OUT = 14;
const PALM_SPACING = 6;

/**
 * Palm positions along the festival edges, round-robin over four groups (entry boulevard, left, right, back)
 * so a low tier that shows only the first N palms still lines every edge.
 */
export function palmSlots(spec: VenueSpec, count: number, seed: number): [number, number][] {
  const l = spec.layout;
  const rng = createRng(seed);
  const blocked = footprintBlocker(spec, 1.5);
  const hx = l.field.halfX;
  const groups: (() => [number, number])[] = [
    () => [(rng() < 0.5 ? -1 : 1) * (8 + rng() * 22), l.field.zMax - 2 - rng() * 22],
    () => [-hx + 6 + rng() * 42, l.field.zMin + 10 + rng() * (l.field.zMax - l.field.zMin - 20)],
    () => [hx - 6 - rng() * 42, l.field.zMin + 10 + rng() * (l.field.zMax - l.field.zMin - 20)],
    () => [(rng() < 0.5 ? -1 : 1) * (25 + rng() * (hx - 31)), l.field.zMin + 2 + rng() * 36],
  ];
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const next = groups[i % groups.length];
    for (let tries = 0; ; tries++) {
      if (tries >= 200) throw new Error('palmSlots: no room for palm ' + i);
      const [x, z] = next();
      const ok =
        insideField(l, x, z) &&
        !insideCrowdArea(l, x, z) &&
        !blocked(x, z) &&
        Math.hypot(x - l.wheel.x, z - l.wheel.z) >= WHEEL_KEEP_OUT &&
        out.every(([ox, oz]) => Math.hypot(x - ox, z - oz) >= PALM_SPACING);
      if (ok) {
        out.push([x, z]);
        break;
      }
    }
  }
  return out;
}
