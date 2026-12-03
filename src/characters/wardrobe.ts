import * as THREE from 'three';
import {
  ART_PALETTE_TINTS,
  type AccessoryId,
  type FaceId,
  type HairStyle,
  type LegacyOutfitId,
} from './characterSpec';
import { mergeParts, type MergePart } from '../render/utils';

let cachedToonGradient: THREE.DataTexture | null = null;
let cachedOutlineMat: THREE.MeshBasicMaterial | null = null;

/** Shared 4-band Anime Cel-Shading ramp (Guilty Gear / Hi-Fi RUSH crisp cel steps). */
export function getToonGradient(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  const data = new Uint8Array([74, 138, 212, 255]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

export function makeToonMaterial(
  color: number,
  emissive = 0x000000,
  emissiveIntensity = 0,
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(),
    emissive,
    emissiveIntensity,
  });
}

/** Shared manga ink BackSide material for inverted-hull anime cel outlines on hero band rigs. */
export function getOutlineMaterial(): THREE.MeshBasicMaterial {
  if (!cachedOutlineMat) {
    cachedOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x0b0712,
      side: THREE.BackSide,
    });
  }
  return cachedOutlineMat;
}

/**
 * Create a smooth normal-extruded inverted-hull anime ink outline mesh matching a source BufferGeometry.
 * Keeps outline thickness uniform across complex merged shapes without scale-origin drift.
 */
export function createAnimeOutlineMesh(
  sourceGeo: THREE.BufferGeometry,
  thickness = 0.014,
): THREE.Mesh {
  const g = sourceGeo.clone();
  const pos = g.attributes.position as THREE.BufferAttribute;
  let nor = g.attributes.normal as THREE.BufferAttribute | undefined;
  if (!nor) {
    g.computeVertexNormals();
    nor = g.attributes.normal as THREE.BufferAttribute;
  }
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(
      i,
      pos.getX(i) + nor.getX(i) * thickness,
      pos.getY(i) + nor.getY(i) * thickness,
      pos.getZ(i) + nor.getZ(i) * thickness,
    );
  }
  pos.needsUpdate = true;
  const m = new THREE.Mesh(g, getOutlineMaterial());
  m.castShadow = false;
  m.receiveShadow = false;
  m.name = 'AnimeInkOutline';
  return m;
}

const faceTextureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Procedural Anime-Rock expressive face decal (transparent background) cached per FaceId.
 * Features sharp upper anime lash arches, colored gradient irises, twin specular catchlights,
 * crisp angled brows, manga nose tick, and energetic mouths.
 */
export function getFaceTexture(face: FaceId): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const existing = faceTextureCache.get(face);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, 256, 256);

  // Warm cel blush strokes under eyes
  x.fillStyle = 'rgba(255,46,147,0.20)';
  x.beginPath();
  x.ellipse(68, 158, 22, 10, -0.1, 0, Math.PI * 2);
  x.ellipse(188, 158, 22, 10, 0.1, 0, Math.PI * 2);
  x.fill();

  const irisPalettes: Record<FaceId, [string, string]> = {
    fierce: ['#ff2e93', '#7a0a48'],
    hyped: ['#19e3ff', '#0a4c8a'],
    goofy: ['#ffe600', '#c46a00'],
    cool: ['#9c5cff', '#2d1266'],
    smirk: ['#ff5e3a', '#8c1708'],
  };
  const [irisHi, irisLo] = irisPalettes[face];

  const drawAnimeEye = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    pupilDx = 0,
    tilt = 0,
  ): void => {
    x.save();
    x.translate(cx, cy);
    x.rotate(tilt);

    // Sclera
    x.fillStyle = '#faf7f2';
    x.beginPath();
    x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    x.fill();

    // Subtle cool upper sclera cel shadow
    x.save();
    x.beginPath();
    x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    x.clip();
    x.fillStyle = 'rgba(28, 36, 68, 0.16)';
    x.fillRect(-rx, -ry, rx * 2, ry * 0.52);

    // Colored anime gradient iris
    const ig = x.createLinearGradient(0, -ry * 0.7, 0, ry * 0.75);
    ig.addColorStop(0, irisLo);
    ig.addColorStop(0.55, irisHi);
    ig.addColorStop(1, '#fff3b0');
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(pupilDx, 2, rx * 0.56, ry * 0.74, 0, 0, Math.PI * 2);
    x.fill();

    // Deep pupil
    x.fillStyle = '#0c0814';
    x.beginPath();
    x.ellipse(pupilDx, 1, rx * 0.28, ry * 0.38, 0, 0, Math.PI * 2);
    x.fill();

    // Twin crisp anime specular catchlights
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.ellipse(pupilDx - rx * 0.24, -ry * 0.30, rx * 0.19, ry * 0.17, -0.25, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(pupilDx + rx * 0.20, ry * 0.24, rx * 0.09, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // Bold anime upper eyelash arch & thin lower lid
    x.strokeStyle = '#0c0814';
    x.lineWidth = 7;
    x.lineCap = 'round';
    x.beginPath();
    x.ellipse(0, 0, rx, ry, 0, Math.PI * 1.06, Math.PI * 1.94);
    x.stroke();
    x.lineWidth = 3.2;
    x.beginPath();
    x.ellipse(0, 0, rx * 0.92, ry * 0.96, 0, Math.PI * 0.12, Math.PI * 0.88);
    x.stroke();

    x.restore();
  };

  // Small crisp manga nose tick
  x.strokeStyle = '#0c0814';
  x.lineCap = 'round';
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(128, 138);
  x.lineTo(123, 150);
  x.lineTo(131, 152);
  x.stroke();

  if (face === 'fierce') {
    drawAnimeEye(86, 124, 25, 22, 4, 0.10);
    drawAnimeEye(170, 124, 25, 22, -4, -0.10);
    x.lineWidth = 10;
    x.beginPath();
    x.moveTo(54, 88);
    x.lineTo(116, 108);
    x.moveTo(202, 88);
    x.lineTo(140, 108);
    x.stroke();
    // Fierce clenched anime rock grin
    x.fillStyle = '#faf7f2';
    x.beginPath();
    x.moveTo(94, 182);
    x.quadraticCurveTo(128, 168, 162, 180);
    x.quadraticCurveTo(128, 198, 94, 182);
    x.fill();
    x.lineWidth = 5;
    x.stroke();
  } else if (face === 'hyped') {
    drawAnimeEye(86, 120, 26, 25, 0, 0);
    drawAnimeEye(170, 120, 26, 25, 0, 0);
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(58, 86);
    x.quadraticCurveTo(86, 70, 114, 88);
    x.moveTo(142, 88);
    x.quadraticCurveTo(170, 70, 198, 86);
    x.stroke();
    // Open-mouth rock shout
    x.fillStyle = '#220a1c';
    x.beginPath();
    x.moveTo(92, 168);
    x.quadraticCurveTo(128, 162, 164, 168);
    x.quadraticCurveTo(160, 212, 128, 212);
    x.quadraticCurveTo(96, 212, 92, 168);
    x.fill();
    x.fillStyle = '#faf7f2';
    x.fillRect(100, 167, 56, 11);
    x.fillStyle = '#ff2e93';
    x.beginPath();
    x.ellipse(128, 200, 22, 10, 0, 0, Math.PI * 2);
    x.fill();
    x.lineWidth = 5;
    x.stroke();
  } else if (face === 'goofy') {
    drawAnimeEye(86, 118, 27, 26, 6, -0.06);
    drawAnimeEye(170, 124, 21, 20, -5, 0.08);
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(58, 82);
    x.lineTo(114, 92);
    x.moveTo(144, 100);
    x.lineTo(198, 86);
    x.stroke();
    x.fillStyle = '#1d0a1a';
    x.beginPath();
    x.arc(128, 174, 30, 0, Math.PI);
    x.fill();
    x.fillStyle = '#ff2e93';
    x.beginPath();
    x.ellipse(144, 200, 14, 18, 0.22, 0, Math.PI * 2);
    x.fill();
    x.lineWidth = 5;
    x.stroke();
  } else if (face === 'cool') {
    drawAnimeEye(86, 126, 24, 16, 1, 0.02);
    drawAnimeEye(170, 126, 24, 16, -1, -0.02);
    x.lineWidth = 10;
    x.beginPath();
    x.moveTo(58, 104);
    x.lineTo(116, 106);
    x.moveTo(140, 106);
    x.lineTo(198, 104);
    x.stroke();
    x.lineWidth = 6.5;
    x.beginPath();
    x.moveTo(100, 182);
    x.quadraticCurveTo(134, 192, 164, 174);
    x.stroke();
  } else {
    // smirk
    drawAnimeEye(86, 122, 24, 22, 3, 0.04);
    drawAnimeEye(170, 122, 24, 22, 3, -0.04);
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(60, 92);
    x.lineTo(114, 98);
    x.moveTo(142, 98);
    x.lineTo(196, 88);
    x.stroke();
    x.lineWidth = 6.5;
    x.beginPath();
    x.moveTo(96, 180);
    x.quadraticCurveTo(134, 196, 168, 168);
    x.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  faceTextureCache.set(face, tex);
  return tex;
}

function part(
  list: MergePart[],
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): void {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  list.push({ geo, matrix: m });
}

// ============================================================================
// img2threejs Scalp-Bound (u, v) Anime Hair System — 0% Face / Eye Overlap
// Head ellipsoid center: (0, 0.23, 0), radii: (0.26, 0.265, 0.255)
// ============================================================================
const HEAD_CY = 0.23;
const SCALP_RX = 0.258;
const SCALP_RY = 0.262;
const SCALP_RZ = 0.254;

/**
 * Convert scalp (u, v) spherical coordinates into a head-local root point + outward unit normal.
 * u: azimuth in radians (0 = front +Z, +PI/2 = left +X, -PI/2 = right -X, ±PI = back -Z)
 * v: polar angle from crown top in radians (0 = top pole, PI/2 = equator)
 */
function scalpPoint(u: number, v: number, standProud = 0.008): { pos: THREE.Vector3; normal: THREE.Vector3 } {
  const sv = Math.sin(v);
  const cv = Math.cos(v);
  const su = Math.sin(u);
  const cu = Math.cos(u);
  const normal = new THREE.Vector3(sv * su, cv, sv * cu).normalize();
  const pos = new THREE.Vector3(
    (SCALP_RX + standProud) * sv * su,
    HEAD_CY + (SCALP_RY + standProud) * cv,
    (SCALP_RZ + standProud) * sv * cu,
  );
  return { pos, normal };
}

/**
 * Sculpted volumetric tapered anime ribbon-loft lock along a 3D CatmullRomCurve3.
 * Uses parallel-transport framing (never Frenet-flips) with 6-sided diamond/hex cross-section
 * tapering smoothly to a crisp anime point, per img2threejs stylized_hair_threejs.md §4.
 */
function createTaperedLock(
  points: THREE.Vector3[],
  wStart: number,
  tStart: number,
  steps = 8,
  wMidScale = 0.84,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const rings = steps + 1;
  const sides = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  const tangents: THREE.Vector3[] = [];
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < rings; i++) {
    const f = i / steps;
    pts.push(curve.getPoint(f));
    tangents.push(curve.getTangent(f).normalize());
  }

  // Parallel-transport stable normal/binormal frame
  const refUp = Math.abs(tangents[0].y) > 0.88 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  let B = new THREE.Vector3().crossVectors(tangents[0], refUp).normalize();
  let N = new THREE.Vector3().crossVectors(B, tangents[0]).normalize();

  for (let i = 0; i < rings; i++) {
    const f = i / steps;
    if (i > 0) {
      const axis = new THREE.Vector3().crossVectors(tangents[i - 1], tangents[i]);
      const len = axis.length();
      if (len > 1e-5) {
        const angle = Math.acos(THREE.MathUtils.clamp(tangents[i - 1].dot(tangents[i]), -1, 1));
        const q = new THREE.Quaternion().setFromAxisAngle(axis.divideScalar(len), angle);
        B = B.clone().applyQuaternion(q).normalize();
        N = new THREE.Vector3().crossVectors(B, tangents[i]).normalize();
      }
    }

    // Smooth anime silhouette taper: broad root -> slight fullness mid -> razor tip
    const taper =
      f < 0.35
        ? THREE.MathUtils.lerp(1.0, wMidScale, f / 0.35)
        : Math.pow(Math.max(0.02, 1 - (f - 0.35) / 0.65), 0.92) * wMidScale;
    const rx = wStart * taper;
    const ry = tStart * taper;

    const p = pts[i];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a) * rx;
      const sa = Math.sin(a) * ry;
      positions.push(
        p.x + B.x * ca + N.x * sa,
        p.y + B.y * ca + N.y * sa,
        p.z + B.z * ca + N.z * sa,
      );
    }
  }

  // Stitch quads between rings
  for (let i = 0; i < steps; i++) {
    const r0 = i * sides;
    const r1 = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(r0 + s, r1 + s, r1 + sNext);
      indices.push(r0 + s, r1 + sNext, r0 + sNext);
    }
  }

  // Cap root & tip cleanly
  const tipCenterIdx = positions.length / 3;
  const lastP = pts[rings - 1];
  positions.push(lastP.x, lastP.y, lastP.z);
  const lastRing = steps * sides;
  for (let s = 0; s < sides; s++) {
    indices.push(lastRing + s, tipCenterIdx, lastRing + ((s + 1) % sides));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a clean sculpted scalp cap dome seated strictly above the forehead brow line in front
 * and wrapping naturally down the back of the skull (zero face overlap).
 */
function createScalpCapGeometry(backDrop = 0.14): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.274, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.66);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Keep hairline strictly ABOVE the brows on the front face (+Z), dip deeper on back (-Z)
    if (z > 0.04) {
      const frontFactor = THREE.MathUtils.clamp((z - 0.04) / 0.22, 0, 1);
      const minFrontY = 0.135 * frontFactor;
      if (y < minFrontY) y = minFrontY;
      // Pull front rim slightly back so it hugs forehead cleanly
      z *= 1 - 0.04 * frontFactor;
    } else if (z < -0.04 && y < 0.06) {
      const backFactor = THREE.MathUtils.clamp((-z - 0.04) / 0.22, 0, 1);
      y -= backDrop * backFactor;
    }
    pos.setXYZ(i, x * 1.03, HEAD_CY + y * 1.04, z * 1.02 - 0.012);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Hard safety barrier enforcing 0% hair overlap across the frontal eye zone on all non-beard styles.
 * Gently nudges any vertex entering the eye clearance box upward/outward without breaking topology.
 */
function enforceFaceClearance(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Eye & upper-face box: |x| < 0.22, y in [0.10, 0.34], z > 0.205
    if (z > 0.205 && Math.abs(x) < 0.22 && y > 0.10 && y < 0.345) {
      if (y >= 0.27) {
        // Bang tip: lift cleanly above brow line
        pos.setY(i, 0.348);
      } else {
        // Side lock drifting inward: flare gracefully outside cheek/eye
        const sx = x >= 0 ? 1 : -1;
        pos.setX(i, sx * 0.235);
      }
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

/** Push a lock anchored at scalp (u, v) extending along explicit local offsets from the root. */
function pushScalpLock(
  parts: MergePart[],
  u: number,
  v: number,
  offsets: [number, number, number][],
  width: number,
  thickness: number,
  steps = 7,
): void {
  const { pos, normal } = scalpPoint(u, v, -0.015);
  const pts = [pos.clone()];
  for (const [ox, oy, oz] of offsets) {
    pts.push(new THREE.Vector3(pos.x + ox, pos.y + oy, pos.z + oz));
  }
  // Embed root slightly deeper along -normal so zero seams appear at orbit angles
  pts[0].addScaledVector(normal, -0.02);
  const geo = createTaperedLock(pts, width, thickness, steps);
  parts.push({ geo, matrix: new THREE.Matrix4() });
}

/**
 * Build one of 12 Anime/Rock HairStyles anchored to scalp (u, v) coordinates with strict 0% face overlap.
 */
export function buildHairMesh(style: HairStyle, colorIndex: number, includeOutline = false): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `Hair_${style}`;
  const hex = ART_PALETTE_TINTS[colorIndex % ART_PALETTE_TINTS.length];
  const mat = makeToonMaterial(hex);
  const parts: MergePart[] = [];
  const accentParts: MergePart[] = [];
  let accentHex = ART_PALETTE_TINTS[(colorIndex + 2) % ART_PALETTE_TINTS.length];

  const I = new THREE.Matrix4();

  if (style === 'spiky') {
    // 1. Spiky Shonen (matches refs/characters/anime-guitarist-kiki.png)
    parts.push({ geo: createScalpCapGeometry(0.10), matrix: I });
    // Crown hero spikes sweeping upward & radially with deliberate asymmetry
    pushScalpLock(parts, 0.0, 0.14, [[0.02, 0.14, -0.02], [0.06, 0.30, -0.08]], 0.095, 0.062);
    pushScalpLock(parts, -0.55, 0.34, [[-0.12, 0.14, -0.02], [-0.28, 0.26, -0.06]], 0.09, 0.058);
    pushScalpLock(parts, 0.55, 0.34, [[0.12, 0.14, -0.02], [0.28, 0.25, -0.06]], 0.09, 0.058);
    pushScalpLock(parts, -1.25, 0.62, [[-0.16, 0.08, -0.03], [-0.34, 0.12, -0.08]], 0.085, 0.052);
    pushScalpLock(parts, 1.25, 0.62, [[0.16, 0.08, -0.03], [0.34, 0.12, -0.08]], 0.085, 0.052);
    pushScalpLock(parts, -1.55, 0.96, [[-0.14, -0.03, -0.04], [-0.26, -0.08, -0.08]], 0.072, 0.044);
    pushScalpLock(parts, 1.55, 0.96, [[0.14, -0.03, -0.04], [0.26, -0.08, -0.08]], 0.072, 0.044);
    // Rear dramatic swept spikes
    for (const u of [-2.4, -2.9, Math.PI, 2.9, 2.4]) {
      const s = Math.sin(u);
      pushScalpLock(parts, u, 0.65, [[s * 0.12, 0.08, -0.14], [s * 0.22, 0.14, -0.28]], 0.082, 0.052);
    }
    // Crisp short high-forehead bangs strictly ABOVE brow line
    pushScalpLock(parts, -0.45, 0.84, [[-0.04, -0.03, 0.05], [-0.08, -0.05, 0.06]], 0.052, 0.030);
    pushScalpLock(parts, 0.0, 0.74, [[0.01, -0.02, 0.06], [0.02, -0.04, 0.07]], 0.050, 0.030);
    pushScalpLock(parts, 0.45, 0.84, [[0.04, -0.03, 0.05], [0.08, -0.05, 0.06]], 0.052, 0.030);
  } else if (style === 'twintails') {
    // 2. Electric Anime Twin-Tails (matches refs/characters/anime-band-hairstyles.png #2)
    parts.push({ geo: createScalpCapGeometry(0.08), matrix: I });
    // High forehead tidy framing bangs + cheek sideburns outside eyes
    for (const sx of [-1, 1]) {
      pushScalpLock(parts, sx * 0.35, 0.78, [[sx * 0.02, -0.03, 0.05], [sx * 0.04, -0.05, 0.06]], 0.048, 0.028);
      pushScalpLock(parts, sx * 1.18, 0.96, [[sx * 0.05, -0.12, 0.03], [sx * 0.04, -0.24, 0.02]], 0.048, 0.030);
      // Hair-tie cuff accents
      const tie = scalpPoint(sx * 1.38, 0.56, 0.03);
      part(accentParts, new THREE.TorusGeometry(0.052, 0.016, 8, 14), tie.pos.x, tie.pos.y, tie.pos.z, 0, Math.PI / 2, sx * 0.55);
      // Giant cascading sweeping twin-tail main + secondary locks
      pushScalpLock(
        parts,
        sx * 1.38,
        0.56,
        [
          [sx * 0.18, 0.10, -0.04],
          [sx * 0.32, -0.08, -0.08],
          [sx * 0.30, -0.34, -0.06],
          [sx * 0.18, -0.52, -0.02],
        ],
        0.105,
        0.072,
        10,
      );
      pushScalpLock(
        parts,
        sx * 1.50,
        0.64,
        [
          [sx * 0.22, 0.04, -0.09],
          [sx * 0.38, -0.16, -0.14],
          [sx * 0.34, -0.44, -0.10],
        ],
        0.076,
        0.052,
        9,
      );
    }
    accentHex = 0xff2e93;
  } else if (style === 'wolfcut') {
    // 3. Layered Anime Wolf-Cut with cute crown tufts & feathered nape flare (matches ref #3)
    parts.push({ geo: createScalpCapGeometry(0.18), matrix: I });
    for (const sx of [-1, 1]) {
      // Iconic twin ear-like top shag tufts
      pushScalpLock(parts, sx * 0.92, 0.44, [[sx * 0.08, 0.13, 0.0], [sx * 0.15, 0.20, -0.04]], 0.075, 0.048);
      // Feathered cheek-framing layers strictly outside eyes
      pushScalpLock(parts, sx * 1.16, 0.92, [[sx * 0.08, -0.08, 0.02], [sx * 0.12, -0.20, -0.02]], 0.065, 0.040);
      pushScalpLock(parts, sx * 1.55, 0.88, [[sx * 0.14, -0.06, -0.04], [sx * 0.24, -0.16, -0.08]], 0.072, 0.044);
      // Flared mullet nape tails
      pushScalpLock(parts, sx * 2.25, 0.96, [[sx * 0.12, -0.14, -0.08], [sx * 0.22, -0.28, -0.12]], 0.082, 0.046);
    }
    pushScalpLock(parts, Math.PI, 0.92, [[0, -0.16, -0.10], [0, -0.32, -0.16]], 0.10, 0.055);
    pushScalpLock(parts, 0.0, 0.72, [[0, -0.02, 0.06], [0.02, -0.04, 0.07]], 0.052, 0.030);
  } else if (style === 'pompadour') {
    // 4. Rockabilly Anime Pompadour (matches ref #4)
    parts.push({ geo: createScalpCapGeometry(0.10), matrix: I });
    // Sculpted rolling front crest arching high above forehead
    pushScalpLock(
      parts,
      0.0,
      0.72,
      [
        [0, 0.14, 0.14],
        [0, 0.26, 0.10],
        [0, 0.26, -0.08],
        [0, 0.16, -0.24],
      ],
      0.145,
      0.115,
      10,
    );
    // Side slick-back fenders sweeping cleanly back behind ears
    for (const sx of [-1, 1]) {
      pushScalpLock(parts, sx * 0.85, 0.74, [[sx * 0.05, 0.08, 0.02], [sx * 0.06, 0.04, -0.16], [sx * 0.02, -0.06, -0.26]], 0.072, 0.048);
    }
    // Flicked nape ducktail
    pushScalpLock(parts, Math.PI, 1.15, [[0, -0.08, -0.08], [0, -0.12, -0.18]], 0.085, 0.048);
  } else if (style === 'vkei') {
    // 5. Visual-Kei Center-Part Swept (matches ref #5)
    parts.push({ geo: createScalpCapGeometry(0.16), matrix: I });
    for (const sx of [-1, 1]) {
      // Sweeping dramatic curtains parting wide around temples (zero eye overlap)
      pushScalpLock(
        parts,
        sx * 0.28,
        0.58,
        [
          [sx * 0.16, 0.04, 0.07],
          [sx * 0.26, -0.10, 0.06],
          [sx * 0.24, -0.28, 0.0],
        ],
        0.078,
        0.046,
        9,
      );
      pushScalpLock(
        parts,
        sx * 1.10,
        0.78,
        [
          [sx * 0.14, -0.06, -0.02],
          [sx * 0.22, -0.24, -0.08],
          [sx * 0.18, -0.38, -0.10],
        ],
        0.080,
        0.048,
        8,
      );
      pushScalpLock(parts, sx * 2.15, 0.84, [[sx * 0.10, -0.16, -0.10], [sx * 0.16, -0.34, -0.16]], 0.088, 0.050);
    }
    pushScalpLock(parts, Math.PI, 0.84, [[0, -0.18, -0.12], [0, -0.38, -0.18]], 0.105, 0.056);
  } else if (style === 'ponytail') {
    // 6. Fiery High Ponytail (matches ref #6)
    parts.push({ geo: createScalpCapGeometry(0.06), matrix: I });
    // High forehead wispy framing side locks
    for (const sx of [-1, 1]) {
      pushScalpLock(parts, sx * 0.44, 0.80, [[sx * 0.04, -0.03, 0.04], [sx * 0.07, -0.05, 0.05]], 0.046, 0.026);
      pushScalpLock(parts, sx * 1.15, 0.96, [[sx * 0.05, -0.12, 0.02], [sx * 0.03, -0.24, 0.0]], 0.046, 0.028);
    }
    // Hair tie band at high crown-back
    const tie = scalpPoint(Math.PI, 0.56, 0.03);
    part(accentParts, new THREE.TorusGeometry(0.062, 0.018, 8, 14), tie.pos.x, tie.pos.y, tie.pos.z, 0.65, 0, 0);
    // Cascading S-wave high ponytail locks
    pushScalpLock(
      parts,
      Math.PI,
      0.56,
      [
        [0, 0.12, -0.16],
        [0, -0.02, -0.34],
        [0.04, -0.28, -0.38],
        [0.02, -0.52, -0.32],
      ],
      0.125,
      0.082,
      10,
    );
    for (const sx of [-1, 1]) {
      pushScalpLock(
        parts,
        Math.PI - sx * 0.25,
        0.62,
        [
          [sx * 0.10, 0.06, -0.16],
          [sx * 0.16, -0.14, -0.32],
          [sx * 0.12, -0.40, -0.34],
        ],
        0.078,
        0.054,
        9,
      );
    }
    accentHex = 0xffe600;
  } else if (style === 'mohawk') {
    // 7. Punk Sculpted Curved Mohawk Crest Blades
    for (let i = 0; i < 6; i++) {
      const v = 0.22 + i * 0.20;
      const u = i === 0 ? 0.0 : Math.PI;
      const useV = i === 0 ? 0.58 : v - 0.18;
      const { normal } = scalpPoint(u, useV);
      pushScalpLock(
        parts,
        u,
        useV,
        [
          [0, normal.y * 0.16 + 0.04, normal.z * 0.16 - 0.03],
          [0, normal.y * 0.32 + 0.06, normal.z * 0.30 - 0.08],
        ],
        0.042,
        0.095,
        7,
      );
    }
  } else if (style === 'longMetal') {
    // 8. Long Heavy-Metal Flowing Mane (clean center part outside face)
    parts.push({ geo: createScalpCapGeometry(0.16), matrix: I });
    for (let i = -3; i <= 3; i++) {
      const u = Math.PI + i * 0.36;
      const sx = Math.sin(u);
      const cz = Math.cos(u);
      pushScalpLock(
        parts,
        u,
        0.62,
        [
          [sx * 0.08, -0.16, cz * 0.09 - 0.04],
          [sx * 0.12, -0.42, cz * 0.10 - 0.08],
          [sx * 0.16, -0.64, cz * 0.08 - 0.06],
        ],
        0.088,
        0.056,
        9,
      );
    }
    for (const sx of [-1, 1]) {
      pushScalpLock(
        parts,
        sx * 1.08,
        0.76,
        [
          [sx * 0.08, -0.14, 0.0],
          [sx * 0.10, -0.36, -0.04],
          [sx * 0.08, -0.54, -0.06],
        ],
        0.068,
        0.042,
        8,
      );
    }
  } else if (style === 'afro') {
    // 9. Sculpted Stylized Multi-Lobe Rock Afro sitting high above brow line
    parts.push({ geo: createScalpCapGeometry(0.08), matrix: I });
    const puffs: [number, number, number, number][] = [
      [0, 0.44, -0.06, 0.34],
      [-0.22, 0.39, -0.05, 0.24],
      [0.22, 0.39, -0.05, 0.24],
      [0, 0.36, -0.22, 0.26],
      [-0.18, 0.26, -0.18, 0.21],
      [0.18, 0.26, -0.18, 0.21],
      [0, 0.50, 0.03, 0.22],
    ];
    for (const [px, py, pz, r] of puffs) {
      part(parts, new THREE.IcosahedronGeometry(r, 2), px, py, pz);
    }
  } else if (style === 'bob') {
    // 10. Tidy Anime Chin-Framing Bob with clean brow-clearance bangs
    parts.push({ geo: createScalpCapGeometry(0.14), matrix: I });
    for (let i = -3; i <= 3; i++) {
      const u = Math.PI + i * 0.42;
      const sx = Math.sin(u);
      const cz = Math.cos(u);
      pushScalpLock(
        parts,
        u,
        0.64,
        [
          [sx * 0.07, -0.14, cz * 0.08],
          [sx * 0.04, -0.32, cz * 0.04],
        ],
        0.095,
        0.054,
        7,
      );
    }
    for (const sx of [-1, 1]) {
      pushScalpLock(parts, sx * 1.12, 0.80, [[sx * 0.06, -0.12, 0.02], [sx * 0.02, -0.26, 0.01]], 0.068, 0.040);
      pushScalpLock(parts, sx * 0.34, 0.78, [[sx * 0.02, -0.03, 0.05], [sx * 0.04, -0.04, 0.06]], 0.052, 0.028);
    }
    pushScalpLock(parts, 0.0, 0.72, [[0, -0.02, 0.06], [0, -0.04, 0.07]], 0.056, 0.028);
  } else if (style === 'flame') {
    // 11. Undercut Flame — upward-licking stylized flame locks with glowing volt/cyan tips!
    parts.push({ geo: createScalpCapGeometry(0.02), matrix: I });
    const flameLocks: [number, number, number, number][] = [
      [0.0, 0.22, 0.02, 0.36],
      [-0.55, 0.36, -0.14, 0.32],
      [0.55, 0.36, 0.14, 0.32],
      [-1.1, 0.50, -0.22, 0.26],
      [1.1, 0.50, 0.22, 0.26],
      [Math.PI, 0.42, 0.0, 0.30],
    ];
    for (const [u, v, ox, h] of flameLocks) {
      pushScalpLock(parts, u, v, [[ox * 0.5, h * 0.55, -0.02], [ox, h, -0.08]], 0.082, 0.054, 8);
      // Inner hot-flame core accent tongues
      pushScalpLock(accentParts, u, v, [[ox * 0.45, h * 0.60, 0.01], [ox * 0.9, h * 1.06, -0.05]], 0.042, 0.030, 7);
    }
    accentHex = 0xffe600;
  } else {
    // 12. baldBeard: sculpted angular rock beard + handlebar mustache strictly below mouth/jawline
    pushScalpLock(parts, 0.0, 2.38, [[0, -0.12, 0.05], [0, -0.26, 0.02]], 0.135, 0.072, 7);
    for (const sx of [-1, 1]) {
      pushScalpLock(parts, sx * 0.55, 2.25, [[sx * 0.03, -0.10, 0.04], [sx * 0.01, -0.20, 0.02]], 0.075, 0.048, 6);
      // Sculpted rock mustache wings
      part(parts, new THREE.CapsuleGeometry(0.026, 0.10, 4, 7), sx * 0.075, 0.075, 0.255, 0, 0, sx * 1.25);
    }
  }

  if (parts.length) {
    const merged = mergeParts(parts);
    if (style !== 'baldBeard') enforceFaceClearance(merged);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'HairMain';
    grp.add(mesh);
    if (includeOutline) {
      grp.add(createAnimeOutlineMesh(merged, 0.012));
    }
  }
  if (accentParts.length) {
    const accGeo = mergeParts(accentParts);
    if (style !== 'baldBeard') enforceFaceClearance(accGeo);
    const accMat = makeToonMaterial(accentHex, accentHex, style === 'flame' ? 0.45 : 0.18);
    const accMesh = new THREE.Mesh(accGeo, accMat);
    accMesh.name = 'HairAccent';
    grp.add(accMesh);
  }
  return grp;
}

/** Build one of the 3 Art Bible accessories anchored on the head pivot. */
export function buildAccessoryMesh(accessory: AccessoryId | null, accentIndex: number): THREE.Group | null {
  if (!accessory) return null;
  const grp = new THREE.Group();
  grp.name = `Accessory_${accessory}`;
  const accent = ART_PALETTE_TINTS[accentIndex % ART_PALETTE_TINTS.length];
  const darkMat = makeToonMaterial(0x0e0a14);
  const accentMat = makeToonMaterial(accent, accent, 0.35);

  if (accessory === 'sunglasses') {
    const lenses: MergePart[] = [];
    const rims: MergePart[] = [];
    part(lenses, new THREE.BoxGeometry(0.18, 0.10, 0.04), -0.11, 0.23, 0.275);
    part(lenses, new THREE.BoxGeometry(0.18, 0.10, 0.04), 0.11, 0.23, 0.275);
    part(rims, new THREE.BoxGeometry(0.42, 0.032, 0.048), 0, 0.26, 0.275);
    part(rims, new THREE.BoxGeometry(0.03, 0.03, 0.26), -0.22, 0.24, 0.14);
    part(rims, new THREE.BoxGeometry(0.03, 0.03, 0.26), 0.22, 0.24, 0.14);
    grp.add(new THREE.Mesh(mergeParts(lenses), darkMat));
    grp.add(new THREE.Mesh(mergeParts(rims), accentMat));
  } else if (accessory === 'headband') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.034, 8, 18), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.365, 0);
    grp.add(band);
    const tails: MergePart[] = [];
    part(tails, new THREE.BoxGeometry(0.06, 0.24, 0.02), -0.05, 0.26, -0.29, 0.3, 0, 0.22);
    part(tails, new THREE.BoxGeometry(0.06, 0.28, 0.02), 0.06, 0.24, -0.29, 0.35, 0, -0.24);
    grp.add(new THREE.Mesh(mergeParts(tails), accentMat));
  } else {
    // hat: chunky festival bucket hat seated cleanly above brow line
    const parts: MergePart[] = [];
    part(parts, new THREE.CylinderGeometry(0.24, 0.28, 0.20, 12), 0, 0.50, -0.01);
    part(parts, new THREE.CylinderGeometry(0.38, 0.36, 0.04, 14), 0, 0.41, 0.02);
    grp.add(new THREE.Mesh(mergeParts(parts), accentMat));
  }
  return grp;
}

/** Build stylized torso outfit geometry (base + accent parts) per LegacyOutfitId (replaced by garment shells in Task 8). */
export function buildOutfitMeshes(
  outfitId: LegacyOutfitId,
  tintIndex: number,
): { baseMesh: THREE.Mesh; accentMesh: THREE.Mesh | null } {
  const accentHex = ART_PALETTE_TINTS[tintIndex % ART_PALETTE_TINTS.length];
  const baseParts: MergePart[] = [];
  const accentParts: MergePart[] = [];

  // Core stylized anime torso
  part(baseParts, new THREE.BoxGeometry(0.74, 0.74, 0.42), 0, 0.37, 0);
  part(baseParts, new THREE.BoxGeometry(0.88, 0.22, 0.44), 0, 0.68, 0);

  let baseColor = 0x141020;
  let accentEmissive = 0;

  if (outfitId === 'metalhead') {
    part(accentParts, new THREE.BoxGeometry(0.14, 0.26, 0.04), -0.03, 0.46, 0.22, 0, 0, -0.35);
    part(accentParts, new THREE.BoxGeometry(0.14, 0.26, 0.04), 0.05, 0.30, 0.22, 0, 0, -0.35);
    accentEmissive = 0.35;
  } else if (outfitId === 'punk') {
    baseColor = 0x0e0a14;
    part(accentParts, new THREE.BoxGeometry(0.24, 0.68, 0.46), -0.24, 0.36, 0);
    part(accentParts, new THREE.BoxGeometry(0.24, 0.68, 0.46), 0.24, 0.36, 0);
    const spike = new THREE.ConeGeometry(0.055, 0.16, 4);
    for (const sx of [-1, 1]) {
      part(accentParts, spike, sx * 0.42, 0.84, 0, 0, 0, -sx * 0.35);
      part(accentParts, spike, sx * 0.32, 0.86, 0, 0, 0, -sx * 0.15);
    }
  } else if (outfitId === 'raver') {
    baseColor = 0x1a1326;
    part(accentParts, new THREE.BoxGeometry(0.68, 0.08, 0.46), 0, 0.56, 0);
    part(accentParts, new THREE.BoxGeometry(0.68, 0.08, 0.46), 0, 0.32, 0);
    part(accentParts, new THREE.BoxGeometry(0.10, 0.68, 0.46), 0, 0.38, 0);
    accentEmissive = 0.75;
  } else if (outfitId === 'hawaiian') {
    baseColor = accentHex;
    part(accentParts, new THREE.BoxGeometry(0.22, 0.72, 0.44), 0, 0.36, 0.01);
    part(accentParts, new THREE.BoxGeometry(0.46, 0.10, 0.46), 0, 0.75, 0.02);
  } else if (outfitId === 'hoodie') {
    baseColor = accentHex;
    part(baseParts, new THREE.BoxGeometry(0.84, 0.78, 0.48), 0, 0.37, 0);
    part(accentParts, new THREE.TorusGeometry(0.22, 0.08, 6, 10), 0, 0.78, -0.08, Math.PI / 2.4, 0, 0);
    part(accentParts, new THREE.BoxGeometry(0.44, 0.22, 0.08), 0, 0.18, 0.24);
  } else {
    baseColor = accentHex;
    const fin = new THREE.ConeGeometry(0.09, 0.22, 4);
    for (let k = 0; k < 4; k++) {
      part(accentParts, fin, 0, 0.16 + k * 0.18, -0.26, -Math.PI / 2, 0, 0);
    }
    part(baseParts, new THREE.ConeGeometry(0.16, 0.54, 6), 0, 0.08, -0.44, -Math.PI / 1.7, 0, 0);
  }

  const baseMat = makeToonMaterial(baseColor);
  const accentMat =
    outfitId === 'hawaiian'
      ? makeToonMaterial(0xf4efe6)
      : makeToonMaterial(accentHex, accentEmissive > 0 ? accentHex : 0x000000, accentEmissive);

  const baseMesh = new THREE.Mesh(mergeParts(baseParts), baseMat);
  baseMesh.name = 'OutfitBase';
  const accentMesh = accentParts.length ? new THREE.Mesh(mergeParts(accentParts), accentMat) : null;
  if (accentMesh) accentMesh.name = 'OutfitAccent';
  return { baseMesh, accentMesh };
}
