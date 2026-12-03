import * as THREE from 'three';
import { ringAt, type LoftRing } from '../../../src/characters/body/loft';

/** Meshes the builder tags with userData.layer (0 skin, 1 bottom, 2 top, 3 shoes) and userData.shells (loft rings). */
interface LayerMesh extends THREE.Mesh {
  userData: { layer?: number; shells?: LoftRing[][]; drape?: boolean; enclosesThighs?: boolean };
}

/** Approximate distance outside the ring ellipse (≤ 0 = inside). */
const outsideBy = (p: THREE.Vector3, r: LoftRing, slack: number): number => {
  const dx = (p.x - (r.cx ?? 0)) / (r.rx + slack);
  const dz = (p.z - (r.cz ?? 0)) / (r.rz + slack);
  return (Math.sqrt(dx * dx + dz * dz) - 1) * Math.min(r.rx, r.rz);
};

/**
 * A poke is an inner vertex just outside the shell (within BAND of its surface). Vertices far outside
 * belong to a surface that left the shell below its hem (e.g. a seated skirt draped over the lap while
 * the torso leans) and cannot be crossing the shell inside its span.
 */
const BAND = 0.08;

/**
 * Count vertices of lower-layer meshes that poke out through a garment shell. Inner meshes are checked
 * on the shell's own pivot, plus the two cross-pivot overlaps: pelvis meshes under torso shells
 * (tee hem over the waistband while the torso twists) and thigh meshes under pelvis shells (skirt over tights).
 */
export function countPokeThrough(root: THREE.Object3D, slack = 0.004): { pokes: number; checked: number } {
  root.updateMatrixWorld(true);
  const meshes: LayerMesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && typeof o.userData.layer === 'number') meshes.push(o as LayerMesh);
  });
  let pokes = 0;
  let checked = 0;
  const v = new THREE.Vector3();
  const toOuter = new THREE.Matrix4();
  for (const outer of meshes) {
    const shells = outer.userData.shells;
    if (!shells?.length) continue;
    const pivot = outer.parent!;
    const inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
    for (const inner of meshes) {
      if ((inner.userData.layer ?? 0) >= (outer.userData.layer ?? 0)) continue;
      const sameOrLinked =
        inner.parent === pivot ||
        (pivot.name === 'Torso' && inner.parent?.name === 'Pelvis' && !inner.userData.drape) ||
        (pivot.name === 'Pelvis' && Boolean(outer.userData.enclosesThighs) && inner.parent?.name === 'ThighMount'); // skirt over tights
      if (!sameOrLinked) continue;
      toOuter.multiplyMatrices(inv, inner.matrixWorld);
      const pos = inner.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toOuter);
        let spanned = false;
        let inside = false;
        for (const rings of shells) {
          const lo = Math.min(rings[0].y, rings[rings.length - 1].y) + 0.02;
          const hi = Math.max(rings[0].y, rings[rings.length - 1].y) - 0.02;
          if (v.y < lo || v.y > hi) continue;
          const r = ringAt(rings, v.y);
          if (!r) continue;
          spanned = true;
          const d = outsideBy(v, r, slack);
          if (d <= 0 || d > BAND) inside = true;
        }
        if (!spanned) continue;
        checked++;
        if (!inside) pokes++;
      }
    }
  }
  return { pokes, checked };
}
