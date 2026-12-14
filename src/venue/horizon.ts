import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import type { VenueLayout } from './venueSpec';

const SEGMENTS = 256;
/** Integer frequencies keep the ridge seamless where the ring closes. */
const OCTAVES = [3, 7, 13, 23, 41] as const;
const LAYER_COLORS = [
  { base: 0x040309, top: 0x0b0714 }, // front: darkest
  { base: 0x0d0816, top: 0x1d1028 }, // back: hazier
] as const;

/**
 * Ridge height per angular segment (index 0 = toward −z, behind the stage), in [minH, maxH].
 * Taller behind the stage so the dusk glow sits over the biggest silhouette.
 */
export function ridgeHeights(seed: number, segments: number, minH: number, maxH: number): Float32Array {
  const rng = createRng(seed);
  const waves = OCTAVES.map((f) => ({ f, phase: rng() * Math.PI * 2, amp: 1 / Math.pow(f, 0.7) }));
  const raw = new Float32Array(segments);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    let v = 0;
    for (const w of waves) v += Math.sin(th * w.f + w.phase) * w.amp;
    raw[i] = v;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const out = new Float32Array(segments);
  for (let i = 0; i < segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const n = (raw[i] - lo) / Math.max(1e-6, hi - lo);
    const dir = 0.45 + 0.55 * (1 + Math.cos(th)) * 0.5;
    out[i] = minH + (maxH - minH) * n * dir;
  }
  return out;
}

function ridgeMesh(radius: number, heights: Float32Array, groundY: number, base: number, top: number): THREE.Mesh {
  const n = heights.length;
  const pos = new Float32Array((n + 1) * 2 * 3);
  const col = new Float32Array((n + 1) * 2 * 3);
  const cb = new THREE.Color(base);
  const ct = new THREE.Color(top);
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * Math.PI * 2;
    const x = Math.sin(th) * radius;
    const z = -Math.cos(th) * radius;
    const o = i * 6;
    pos.set([x, groundY - 2, z, x, groundY + heights[i % n], z], o);
    col.set([cb.r, cb.g, cb.b, ct.r, ct.g, ct.b], o);
  }
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
  );
  m.frustumCulled = false;
  return m;
}

/** Two rings of mountain silhouettes around the venue: a dark front range and a hazier, taller back range. */
export function buildHorizon(l: VenueLayout): THREE.Group {
  const { seed, radii, minH, maxH } = l.mountains;
  const g = new THREE.Group();
  g.name = 'Horizon';
  const front = ridgeMesh(radii[0], ridgeHeights(seed, SEGMENTS, minH, maxH), l.groundY, LAYER_COLORS[0].base, LAYER_COLORS[0].top);
  const back = ridgeMesh(
    radii[1],
    ridgeHeights(seed + 1, SEGMENTS, minH + 6, maxH + 12),
    l.groundY,
    LAYER_COLORS[1].base,
    LAYER_COLORS[1].top,
  );
  // both ranges share one unfogged vertex-colour material: draw them as one mesh
  const merged = new THREE.Mesh(mergeGeometries([back.geometry, front.geometry])!, front.material);
  merged.name = 'Mountains';
  merged.frustumCulled = false;
  g.add(merged);
  return g;
}
