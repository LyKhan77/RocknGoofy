import * as THREE from 'three';

export interface MergePart {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
}

/**
 * Bake a list of {geo, matrix} into one BufferGeometry to collapse static draw calls.
 */
export function mergeParts(items: readonly MergePart[]): THREE.BufferGeometry {
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();
  let total = 0;
  let hasUV = true;
  const flat: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];

  for (const it of items) {
    const g = it.geo.index ? it.geo.toNonIndexed() : it.geo;
    if (!g.attributes.uv) hasUV = false;
    total += g.attributes.position.count;
    flat.push({ g, m: it.matrix });
  }

  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uvs = hasUV ? new Float32Array(total * 2) : null;
  let o = 0;
  let u = 0;

  for (const { g, m } of flat) {
    nm.getNormalMatrix(m);
    const P = g.attributes.position as THREE.BufferAttribute;
    const N = g.attributes.normal as THREE.BufferAttribute;
    const U = g.attributes.uv as THREE.BufferAttribute | undefined;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      pos[o] = v.x;
      pos[o + 1] = v.y;
      pos[o + 2] = v.z;
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      nor[o] = v.x;
      nor[o + 1] = v.y;
      nor[o + 2] = v.z;
      o += 3;
      if (uvs && U) {
        uvs[u] = U.getX(i);
        uvs[u + 1] = U.getY(i);
        u += 2;
      }
    }
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  return out;
}

let cachedSparkTexture: THREE.CanvasTexture | null = null;

/** Shared soft round radial sprite for sparks, phones, stars, wheel lamps, and FX. */
export function getSparkTexture(): THREE.CanvasTexture {
  if (cachedSparkTexture) return cachedSparkTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  cachedSparkTexture = new THREE.CanvasTexture(c);
  return cachedSparkTexture;
}
