import * as THREE from 'three';

/** Elliptical cross-section in the XZ plane at height y (pivot space). */
export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
}

/** Finite-difference derivative of a ring field along y. */
function slope(rings: readonly LoftRing[], i: number, f: (r: LoftRing) => number): number {
  const a = rings[Math.max(0, i - 1)];
  const b = rings[Math.min(rings.length - 1, i + 1)];
  const dy = b.y - a.y;
  return Math.abs(dy) < 1e-9 ? 0 : (f(b) - f(a)) / dy;
}

/**
 * Loft elliptical rings into a tube. Each ring gets radial + 1 vertices (duplicated UV seam),
 * u around the ring, v along the ring order. Normals are analytic ellipse-surface gradients so
 * the seam stays invisible under the toon ramp. Optional caps add one center vertex each.
 */
export function loftGeometry(
  rings: readonly LoftRing[],
  radial: number,
  caps: { start?: boolean; end?: boolean } = {},
  /** Optional partial ring [from, to] as fractions of a full turn (open jackets); caps need a full ring. */
  arc: [number, number] = [0, 1],
): THREE.BufferGeometry {
  const cols = radial + 1;
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const n = new THREE.Vector3();

  rings.forEach((r, i) => {
    const cx = r.cx ?? 0;
    const cz = r.cz ?? 0;
    const drx = slope(rings, i, (q) => q.rx);
    const drz = slope(rings, i, (q) => q.rz);
    const dcx = slope(rings, i, (q) => q.cx ?? 0);
    const dcz = slope(rings, i, (q) => q.cz ?? 0);
    for (let j = 0; j < cols; j++) {
      const th = (arc[0] + ((arc[1] - arc[0]) * j) / radial) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      pos.push(cx + r.rx * c, r.y, cz + r.rz * s);
      // gradient of sqrt(((x-cx)/rx)^2 + ((z-cz)/rz)^2) - 1 with rx, rz, cx, cz varying along y
      n.set(c / r.rx, -(c * c * drx / r.rx + s * s * drz / r.rz + c * dcx / r.rx + s * dcz / r.rz), s / r.rz).normalize();
      nrm.push(n.x, n.y, n.z);
      uv.push(j / radial, rings.length > 1 ? i / (rings.length - 1) : 0);
    }
  });

  const tri = (a: number, b: number, c: number, out: THREE.Vector3): void => {
    // keep CCW-front faces pointing along `out`
    const pa = new THREE.Vector3(pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]);
    const pb = new THREE.Vector3(pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]);
    const pc = new THREE.Vector3(pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]);
    const face = pb.sub(pa).cross(pc.sub(pa));
    if (face.dot(out) >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };

  const dir = new THREE.Vector3();
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const th = (arc[0] + ((arc[1] - arc[0]) * (j + 0.5)) / radial) * Math.PI * 2;
      dir.set(Math.cos(th) * (r0.rz + r1.rz), 0, Math.sin(th) * (r0.rx + r1.rx));
      tri(a, b, a + 1, dir);
      tri(a + 1, b, b + 1, dir);
    }
  }

  const cap = (ringIndex: number, away: number): void => {
    const r = rings[ringIndex];
    const center = pos.length / 3;
    pos.push(r.cx ?? 0, r.y, r.cz ?? 0);
    nrm.push(0, Math.sign(away) || 1, 0);
    uv.push(0.5, rings.length > 1 ? ringIndex / (rings.length - 1) : 0);
    const out = new THREE.Vector3(0, away, 0);
    for (let j = 0; j < radial; j++) tri(center, ringIndex * cols + j, ringIndex * cols + j + 1, out);
  };
  if (rings.length > 1) {
    const goingUp = rings[rings.length - 1].y > rings[0].y;
    if (caps.start) cap(0, goingUp ? -1 : 1);
    if (caps.end) cap(rings.length - 1, goingUp ? 1 : -1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Inflate rings: rx' = rx * (1 + fit) + offset (same for rz). */
export function offsetRings(rings: readonly LoftRing[], offset: number, fit = 0): LoftRing[] {
  return rings.map((r) => ({ ...r, rx: r.rx * (1 + fit) + offset, rz: r.rz * (1 + fit) + offset }));
}

/** Linearly interpolated ring at height y; null when y lies outside the ring span. */
export function ringAt(rings: readonly LoftRing[], y: number): LoftRing | null {
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    const lo = Math.min(a.y, b.y);
    const hi = Math.max(a.y, b.y);
    if (y < lo - 1e-9 || y > hi + 1e-9) continue; // tolerate float rounding at the span ends
    const t = hi === lo ? 0 : (y - a.y) / (b.y - a.y);
    const lerp = (p: number, q: number): number => p + (q - p) * t;
    return {
      y,
      rx: lerp(a.rx, b.rx),
      rz: lerp(a.rz, b.rz),
      cx: lerp(a.cx ?? 0, b.cx ?? 0),
      cz: lerp(a.cz ?? 0, b.cz ?? 0),
    };
  }
  return null;
}
