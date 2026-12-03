import * as THREE from 'three';
import { ringAt, type LoftRing } from '../../../src/characters/body/loft';

/** Meshes the builder tags with userData.layer (0 skin, 1 bottom, 2 top, 3 shoes) and userData.shells (loft rings). */
interface LayerMesh extends THREE.Mesh {
  userData: { layer?: number; shells?: LoftRing[][] };
}

const insideEllipse = (p: THREE.Vector3, r: LoftRing, slack: number): boolean => {
  const dx = (p.x - (r.cx ?? 0)) / (r.rx + slack);
  const dz = (p.z - (r.cz ?? 0)) / (r.rz + slack);
  return dx * dx + dz * dz <= 1;
};

/**
 * Count vertices of lower-layer meshes that poke out through a garment shell. Inner meshes are checked
 * on the shell's own pivot, plus pelvis meshes against torso shells (the only cross-pivot overlap:
 * tee hem over the waistband while the torso twists).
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
      const sameOrLinked = inner.parent === pivot || (pivot.name === 'Torso' && inner.parent?.name === 'Pelvis');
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
          if (insideEllipse(v, r, slack)) inside = true;
        }
        if (!spanned) continue;
        checked++;
        if (!inside) pokes++;
      }
    }
  }
  return { pokes, checked };
}
