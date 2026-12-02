import * as THREE from 'three';
import {
  ART_PALETTE_TINTS,
  type AccessoryId,
  type FaceId,
  type HairStyle,
  type OutfitId,
} from './characterSpec';
import { mergeParts, type MergePart } from '../render/utils';

let cachedToonGradient: THREE.DataTexture | null = null;

/** Shared 3-band toon shading ramp (Art Bible §1). */
export function getToonGradient(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  const data = new Uint8Array([80, 165, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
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

const faceTextureCache = new Map<string, THREE.CanvasTexture>();

/** Procedural stylized caricature face decal (transparent background) cached per FaceId. */
export function getFaceTexture(face: FaceId): THREE.CanvasTexture {
  const existing = faceTextureCache.get(face);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, 256, 256);

  // Subtle caricature cheek blush
  x.fillStyle = 'rgba(255,46,147,0.22)';
  x.beginPath();
  x.ellipse(70, 154, 24, 13, 0, 0, Math.PI * 2);
  x.ellipse(186, 154, 24, 13, 0, 0, Math.PI * 2);
  x.fill();

  const drawEye = (cx: number, cy: number, r: number, pupilDx = 0): void => {
    x.fillStyle = '#f4efe6';
    x.beginPath();
    x.ellipse(cx, cy, r, r * 0.92, 0, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = '#0e0a14';
    x.lineWidth = 5;
    x.stroke();
    x.fillStyle = '#0e0a14';
    x.beginPath();
    x.arc(cx + pupilDx, cy + 2, r * 0.48, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(cx + pupilDx - 4, cy - 4, r * 0.17, 0, Math.PI * 2);
    x.fill();
  };

  x.strokeStyle = '#0e0a14';
  x.lineCap = 'round';
  if (face === 'fierce') {
    drawEye(88, 118, 22, 4);
    drawEye(168, 118, 22, -4);
    x.lineWidth = 14;
    x.beginPath();
    x.moveTo(56, 86);
    x.lineTo(116, 106);
    x.moveTo(200, 86);
    x.lineTo(140, 106);
    x.stroke();
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(96, 180);
    x.quadraticCurveTo(128, 162, 160, 178);
    x.stroke();
  } else if (face === 'hyped') {
    drawEye(88, 112, 23, 0);
    drawEye(168, 112, 23, 0);
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(62, 82);
    x.quadraticCurveTo(88, 68, 114, 84);
    x.moveTo(142, 84);
    x.quadraticCurveTo(168, 68, 194, 82);
    x.stroke();
    x.fillStyle = '#0e0a14';
    x.beginPath();
    x.ellipse(128, 178, 38, 26, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#f4efe6';
    x.fillRect(102, 158, 52, 13);
    x.fillStyle = '#ff2e93';
    x.beginPath();
    x.ellipse(128, 194, 20, 10, 0, 0, Math.PI * 2);
    x.fill();
  } else if (face === 'goofy') {
    drawEye(88, 112, 25, 6);
    drawEye(168, 120, 19, -5);
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(60, 78);
    x.lineTo(114, 88);
    x.moveTo(144, 96);
    x.lineTo(196, 82);
    x.stroke();
    x.fillStyle = '#0e0a14';
    x.beginPath();
    x.arc(128, 168, 32, 0, Math.PI);
    x.fill();
    x.fillStyle = '#ff2e93';
    x.beginPath();
    x.ellipse(144, 194, 14, 18, 0.25, 0, Math.PI * 2);
    x.fill();
  } else if (face === 'cool') {
    drawEye(88, 122, 18, 0);
    drawEye(168, 122, 18, 0);
    x.lineWidth = 14;
    x.beginPath();
    x.moveTo(62, 108);
    x.lineTo(116, 108);
    x.moveTo(140, 108);
    x.lineTo(194, 108);
    x.stroke();
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(98, 176);
    x.quadraticCurveTo(132, 188, 164, 168);
    x.stroke();
  } else {
    drawEye(88, 116, 21, 3);
    drawEye(168, 116, 21, 3);
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(64, 88);
    x.lineTo(114, 94);
    x.moveTo(142, 94);
    x.lineTo(192, 84);
    x.stroke();
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(96, 174);
    x.quadraticCurveTo(134, 190, 168, 164);
    x.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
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

/** Build one of the 6 Art Bible hair styles anchored on the head pivot (center ~ y=0.22). */
export function buildHairMesh(style: HairStyle, colorIndex: number): THREE.Group {
  const grp = new THREE.Group();
  const hex = ART_PALETTE_TINTS[colorIndex % ART_PALETTE_TINTS.length];
  const mat = makeToonMaterial(hex);
  const parts: MergePart[] = [];

  if (style === 'spiky') {
    // Kiki's giant caricature spiky hair crown
    part(parts, new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, 2.0), 0, 0.25, -0.02);
    const spike = new THREE.ConeGeometry(0.11, 0.44, 5);
    const placements: readonly [number, number, number, number, number, number][] = [
      [0, 0.56, -0.02, -0.15, 0, 0],
      [-0.18, 0.52, -0.04, -0.12, 0, 0.55],
      [0.18, 0.52, -0.04, -0.12, 0, -0.55],
      [-0.28, 0.36, -0.08, -0.10, 0, 1.05],
      [0.28, 0.36, -0.08, -0.10, 0, -1.05],
      [-0.16, 0.40, -0.22, -0.78, 0, 0.42],
      [0.16, 0.40, -0.22, -0.78, 0, -0.42],
      [0, 0.46, -0.24, -0.95, 0, 0],
      [0, 0.46, 0.14, 0.55, 0, 0],
    ];
    for (const [x, y, z, rx, ry, rz] of placements) part(parts, spike, x, y, z, rx, ry, rz);
  } else if (style === 'mohawk') {
    const fin = new THREE.ConeGeometry(0.08, 0.42, 4);
    for (let i = 0; i < 6; i++) {
      const a = -0.7 + i * 0.34;
      part(parts, fin, 0, 0.26 + Math.cos(a) * 0.30, Math.sin(a) * 0.30, a, 0, 0, 0.7, 1, 1.3);
    }
  } else if (style === 'longMetal') {
    part(parts, new THREE.SphereGeometry(0.29, 10, 8, 0, Math.PI * 2, 0, 2.0), 0, 0.25, -0.02);
    part(parts, new THREE.BoxGeometry(0.52, 0.62, 0.22), 0, -0.04, -0.20);
    part(parts, new THREE.BoxGeometry(0.14, 0.44, 0.18), -0.24, 0.04, 0.02, 0, 0, 0.12);
    part(parts, new THREE.BoxGeometry(0.14, 0.44, 0.18), 0.24, 0.04, 0.02, 0, 0, -0.12);
  } else if (style === 'afro') {
    part(parts, new THREE.IcosahedronGeometry(0.42, 1), 0, 0.38, -0.05);
  } else if (style === 'bob') {
    part(parts, new THREE.SphereGeometry(0.30, 10, 8, 0, Math.PI * 2, 0, 2.15), 0, 0.25, -0.02);
    part(parts, new THREE.CylinderGeometry(0.28, 0.33, 0.26, 10, 1, true), 0, 0.10, -0.03);
  } else {
    // baldBeard: chunky rock beard + mustache
    part(parts, new THREE.ConeGeometry(0.22, 0.34, 6), 0, -0.04, 0.15, Math.PI, 0, 0, 1.0, 1.0, 0.65);
    part(parts, new THREE.BoxGeometry(0.26, 0.07, 0.08), 0, 0.10, 0.25);
  }

  if (parts.length) grp.add(new THREE.Mesh(mergeParts(parts), mat));
  return grp;
}

/** Build one of the 3 Art Bible accessories anchored on the head pivot. */
export function buildAccessoryMesh(accessory: AccessoryId | null, accentIndex: number): THREE.Group | null {
  if (!accessory) return null;
  const grp = new THREE.Group();
  const accent = ART_PALETTE_TINTS[accentIndex % ART_PALETTE_TINTS.length];
  const darkMat = makeToonMaterial(0x0e0a14);
  const accentMat = makeToonMaterial(accent, accent, 0.35);

  if (accessory === 'sunglasses') {
    const lenses: MergePart[] = [];
    const rims: MergePart[] = [];
    part(lenses, new THREE.BoxGeometry(0.18, 0.11, 0.04), -0.11, 0.23, 0.27);
    part(lenses, new THREE.BoxGeometry(0.18, 0.11, 0.04), 0.11, 0.23, 0.27);
    part(rims, new THREE.BoxGeometry(0.42, 0.035, 0.05), 0, 0.26, 0.27);
    part(rims, new THREE.BoxGeometry(0.03, 0.03, 0.26), -0.22, 0.24, 0.14);
    part(rims, new THREE.BoxGeometry(0.03, 0.03, 0.26), 0.22, 0.24, 0.14);
    grp.add(new THREE.Mesh(mergeParts(lenses), darkMat));
    grp.add(new THREE.Mesh(mergeParts(rims), accentMat));
  } else if (accessory === 'headband') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.038, 6, 16), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.34, 0);
    grp.add(band);
    const tails: MergePart[] = [];
    part(tails, new THREE.BoxGeometry(0.06, 0.24, 0.02), -0.05, 0.24, -0.29, 0.3, 0, 0.22);
    part(tails, new THREE.BoxGeometry(0.06, 0.28, 0.02), 0.06, 0.22, -0.29, 0.35, 0, -0.24);
    grp.add(new THREE.Mesh(mergeParts(tails), accentMat));
  } else {
    // hat: chunky festival bucket hat / cap
    const parts: MergePart[] = [];
    part(parts, new THREE.CylinderGeometry(0.24, 0.28, 0.20, 10), 0, 0.48, -0.01);
    part(parts, new THREE.CylinderGeometry(0.38, 0.36, 0.04, 12), 0, 0.39, 0.02);
    grp.add(new THREE.Mesh(mergeParts(parts), accentMat));
  }
  return grp;
}

/** Build stylized torso outfit geometry (base + accent parts) per OutfitId. */
export function buildOutfitMeshes(
  outfitId: OutfitId,
  tintIndex: number,
): { baseMesh: THREE.Mesh; accentMesh: THREE.Mesh | null } {
  const accentHex = ART_PALETTE_TINTS[tintIndex % ART_PALETTE_TINTS.length];
  const baseParts: MergePart[] = [];
  const accentParts: MergePart[] = [];

  // Core chunky caricature torso
  part(baseParts, new THREE.BoxGeometry(0.74, 0.74, 0.42), 0, 0.37, 0);
  part(baseParts, new THREE.BoxGeometry(0.88, 0.22, 0.44), 0, 0.68, 0);

  let baseColor = 0x141020;
  let accentEmissive = 0;

  if (outfitId === 'metalhead') {
    // Band tee with lightning bolt chest emblem
    part(accentParts, new THREE.BoxGeometry(0.14, 0.26, 0.04), -0.03, 0.46, 0.22, 0, 0, -0.35);
    part(accentParts, new THREE.BoxGeometry(0.14, 0.26, 0.04), 0.05, 0.30, 0.22, 0, 0, -0.35);
    accentEmissive = 0.35;
  } else if (outfitId === 'punk') {
    // Sleeveless vest lapels + shoulder spikes
    baseColor = 0x0e0a14;
    part(accentParts, new THREE.BoxGeometry(0.24, 0.68, 0.46), -0.24, 0.36, 0);
    part(accentParts, new THREE.BoxGeometry(0.24, 0.68, 0.46), 0.24, 0.36, 0);
    const spike = new THREE.ConeGeometry(0.055, 0.16, 4);
    for (const sx of [-1, 1]) {
      part(accentParts, spike, sx * 0.42, 0.84, 0, 0, 0, -sx * 0.35);
      part(accentParts, spike, sx * 0.32, 0.86, 0, 0, 0, -sx * 0.15);
    }
  } else if (outfitId === 'raver') {
    // Glowing neon chest strips
    baseColor = 0x1a1326;
    part(accentParts, new THREE.BoxGeometry(0.68, 0.08, 0.46), 0, 0.56, 0);
    part(accentParts, new THREE.BoxGeometry(0.68, 0.08, 0.46), 0, 0.32, 0);
    part(accentParts, new THREE.BoxGeometry(0.10, 0.68, 0.46), 0, 0.38, 0);
    accentEmissive = 0.75;
  } else if (outfitId === 'hawaiian') {
    // Vibrant open shirt + bright collar
    baseColor = accentHex;
    part(accentParts, new THREE.BoxGeometry(0.22, 0.72, 0.44), 0, 0.36, 0.01);
    part(accentParts, new THREE.BoxGeometry(0.46, 0.10, 0.46), 0, 0.75, 0.02);
  } else if (outfitId === 'hoodie') {
    // Oversized blocky hoodie + hood bunched at back of neck + front pocket
    baseColor = accentHex;
    part(baseParts, new THREE.BoxGeometry(0.84, 0.78, 0.48), 0, 0.37, 0);
    part(accentParts, new THREE.TorusGeometry(0.22, 0.08, 6, 10), 0, 0.78, -0.08, Math.PI / 2.4, 0, 0);
    part(accentParts, new THREE.BoxGeometry(0.44, 0.22, 0.08), 0, 0.18, 0.24);
  } else {
    // dino mascot onesie: dorsal spikes + tail!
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
  const accentMesh = accentParts.length ? new THREE.Mesh(mergeParts(accentParts), accentMat) : null;
  return { baseMesh, accentMesh };
}
