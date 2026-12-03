import type * as THREE from 'three';
import { loftGeometry, offsetRings, ringAt, type LoftRing } from '../body/loft';

/** Normalised position (0..1) of height y along a ring stack. */
export function vAtY(rings: readonly LoftRing[], y: number): number {
  const y0 = rings[0].y;
  const span = rings[rings.length - 1].y - y0;
  return span === 0 ? 0 : Math.min(1, Math.max(0, (y - y0) / span));
}

const yAtV = (rings: readonly LoftRing[], v: number): number => rings[0].y + (rings[rings.length - 1].y - rings[0].y) * v;

/** Rings inside [v0, v1], with interpolated rings exactly at both boundaries. */
export function sliceRings(rings: readonly LoftRing[], [v0, v1]: [number, number]): LoftRing[] {
  const out: LoftRing[] = [];
  const first = ringAt(rings, yAtV(rings, v0));
  if (first) out.push(first);
  const span = rings[rings.length - 1].y - rings[0].y;
  for (const r of rings) {
    const v = span === 0 ? 0 : (r.y - rings[0].y) / span;
    if (v > v0 + 1e-4 && v < v1 - 1e-4) out.push(r);
  }
  const last = ringAt(rings, yAtV(rings, v1));
  if (last) out.push(last);
  return out;
}

/** Garment shell: the body rings in [v0, v1] pushed out by offset + fit (spec §5.3). */
export function shellFromFrame(
  bodyRings: readonly LoftRing[],
  vRange: [number, number],
  offset: number,
  fit: number,
  radial: number,
  caps: { start?: boolean; end?: boolean } = {},
): { geo: THREE.BufferGeometry; rings: LoftRing[] } {
  const rings = offsetRings(sliceRings(bodyRings, vRange), offset, fit);
  return { geo: loftGeometry(rings, radial, caps), rings };
}

/** Short tube around a ring (collar, hem, cuff, waistband) sitting `offset` proud of it. */
export function bandRing(r: LoftRing, height: number, offset: number, radial: number): THREE.BufferGeometry {
  const rings = [
    { ...r, y: r.y - height / 2, rx: r.rx + offset * 0.6, rz: r.rz + offset * 0.6 },
    { ...r, y: r.y - height / 2 + 0.006, rx: r.rx + offset, rz: r.rz + offset },
    { ...r, y: r.y + height / 2 - 0.006, rx: r.rx + offset, rz: r.rz + offset },
    { ...r, y: r.y + height / 2, rx: r.rx + offset * 0.6, rz: r.rz + offset * 0.6 },
  ];
  return loftGeometry(rings, radial);
}
