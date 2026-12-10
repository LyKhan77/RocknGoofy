import * as THREE from 'three';
import { ART_PALETTE_TINTS } from '../characters/characterSpec';
import { mergeParts, type MergePart } from '../render/utils';
import { addGripSockets } from './gripSockets';
import { DEFAULT_GUITAR_SPEC, type GuitarSpec } from './guitarSpec';
import {
  createGuitarFinishMaterial,
  createHardwareMaterial,
  createMapleWoodMaterial,
  createPickguardMaterial,
  createRosewoodMaterial,
} from './materialKit';

function addPart(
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
  list.push({
    geo,
    matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(sx, sy, sz),
    ),
  });
}

function normalizePlanarUVs(geo: THREE.BufferGeometry): void {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  if (!uv) return;
  const dx = Math.max(1e-5, bb.max.x - bb.min.x);
  const dy = Math.max(1e-5, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - bb.min.x) / dx, (pos.getY(i) - bb.min.y) / dy);
  }
  uv.needsUpdate = true;
}

function makeBeveledShape(shape: THREE.Shape, depth: number, bevel = 0.016, segments = 3): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelSegments: segments,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);
  normalizePlanarUVs(geo);
  return geo;
}

function makeKnurledKnobGeo(rTop = 0.022, rBot = 0.024, h = 0.026): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(rBot, 0.0),
    new THREE.Vector2(rBot, h * 0.14),
    new THREE.Vector2(rBot * 0.96, h * 0.18),
    new THREE.Vector2(rTop * 0.98, h * 0.86),
    new THREE.Vector2(rTop * 0.84, h),
    new THREE.Vector2(0.0, h),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

/**
 * High-detail procedural 4-string offset electric bass modeled from refs/instruments/bass-guitar.png.
 * Upright local space (+Y neck, +Z front face, origin near bridge/waist) suitable for direct GLB inspection.
 */
export function buildStandaloneBassMesh(specInput?: GuitarSpec): THREE.Group {
  const spec: GuitarSpec = specInput ?? {
    ...DEFAULT_GUITAR_SPEC,
    body: 'double-cut',
    finish: { kind: 'solid', primary: 4, secondary: 1 },
    hardware: 'chrome',
    pickguard: 'black',
    strapColor: 0,
  };

  const root = new THREE.Group();
  root.name = 'BassGuitar';

  const bodyMat = createGuitarFinishMaterial(spec.finish.kind, spec.finish.primary, spec.finish.secondary);
  const hwMat = createHardwareMaterial(spec.hardware);
  const pgMat = createPickguardMaterial(spec.pickguard === 'none' ? 'black' : spec.pickguard)!;
  const mapleMat = createMapleWoodMaterial();
  const rosewoodMat = createRosewoodMaterial();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x101118, roughness: 0.45, metalness: 0.25 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.35, metalness: 0.05 });
  const stringMat = new THREE.MeshPhysicalMaterial({ color: 0xd9e1ec, roughness: 0.16, metalness: 0.96 });
  const strapHex = ART_PALETTE_TINTS[spec.strapColor % ART_PALETTE_TINTS.length];
  const strapMat = new THREE.MeshStandardMaterial({ color: strapHex, roughness: 0.84, metalness: 0.05 });

  // 1. Sculpted offset bass body (long upper horn, generous curved lower bout, sleek waist)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.0, -0.44);
  bodyShape.bezierCurveTo(0.24, -0.45, 0.38, -0.30, 0.35, -0.10);
  bodyShape.bezierCurveTo(0.32, 0.02, 0.21, 0.06, 0.22, 0.14);
  // Lower treble horn
  bodyShape.bezierCurveTo(0.23, 0.21, 0.30, 0.26, 0.27, 0.33);
  bodyShape.bezierCurveTo(0.24, 0.37, 0.16, 0.33, 0.11, 0.25);
  bodyShape.bezierCurveTo(0.09, 0.22, 0.06, 0.24, 0.05, 0.29);
  // Neck pocket bridge
  bodyShape.lineTo(-0.05, 0.29);
  // Long bass upper horn (reaches toward 12th fret for strap balance)
  bodyShape.bezierCurveTo(-0.08, 0.33, -0.12, 0.46, -0.19, 0.48);
  bodyShape.bezierCurveTo(-0.26, 0.50, -0.29, 0.40, -0.26, 0.28);
  bodyShape.bezierCurveTo(-0.23, 0.16, -0.20, 0.08, -0.25, -0.02);
  bodyShape.bezierCurveTo(-0.34, -0.16, -0.37, -0.32, -0.24, -0.41);
  bodyShape.bezierCurveTo(-0.15, -0.46, -0.08, -0.44, 0.0, -0.44);

  const bodyMesh = new THREE.Mesh(makeBeveledShape(bodyShape, 0.068, 0.018, 3), bodyMat);
  bodyMesh.name = 'BassBody';
  root.add(bodyMesh);

  // 2. Full-face contoured offset pickguard sweeping into control wing
  const pgShape = new THREE.Shape();
  pgShape.moveTo(-0.06, 0.28);
  pgShape.bezierCurveTo(-0.13, 0.32, -0.16, 0.22, -0.16, 0.10);
  pgShape.bezierCurveTo(-0.17, -0.04, -0.22, -0.16, -0.14, -0.20);
  pgShape.bezierCurveTo(-0.02, -0.24, 0.09, -0.22, 0.14, -0.33);
  pgShape.bezierCurveTo(0.18, -0.40, 0.28, -0.38, 0.30, -0.26);
  pgShape.bezierCurveTo(0.32, -0.14, 0.23, -0.02, 0.20, 0.08);
  pgShape.bezierCurveTo(0.18, 0.17, 0.25, 0.26, 0.22, 0.30);
  pgShape.bezierCurveTo(0.17, 0.30, 0.12, 0.22, 0.06, 0.26);
  pgShape.lineTo(-0.06, 0.28);

  const pgMesh = new THREE.Mesh(makeBeveledShape(pgShape, 0.008, 0.003, 1), pgMat);
  pgMesh.position.z = 0.052;
  pgMesh.name = 'BassPickguard';
  root.add(pgMesh);

  // 3. Long-scale satin maple neck + dark rosewood fretboard + rounded bass paddle headstock
  const neckLen = 1.24;
  const neckStartY = 0.24;
  const neckEndY = neckStartY + neckLen;

  const neckParts: MergePart[] = [];
  // Tapered D-profile neck back (trapezoid via 2 overlapping tapered cylinders/boxes)
  const neckBackGeo = new THREE.CylinderGeometry(0.036, 0.052, neckLen + 0.06, 10, 1, false, Math.PI, Math.PI);
  addPart(neckParts, neckBackGeo, 0, neckStartY + neckLen * 0.5 - 0.02, 0.015, 0, Math.PI / 2, 0, 0.62, 1, 1.0);
  // Neck heel pocket block
  addPart(neckParts, new THREE.BoxGeometry(0.096, 0.14, 0.046), 0, neckStartY + 0.04, 0.012);

  // Classic rounded 4-inline bass paddle headstock (maple)
  const hsShape = new THREE.Shape();
  hsShape.moveTo(-0.036, 0.0);
  hsShape.lineTo(0.036, 0.0);
  hsShape.bezierCurveTo(0.048, 0.05, 0.072, 0.08, 0.068, 0.14);
  hsShape.bezierCurveTo(0.064, 0.20, 0.052, 0.25, 0.064, 0.30);
  hsShape.bezierCurveTo(0.074, 0.34, 0.042, 0.38, 0.005, 0.365);
  hsShape.bezierCurveTo(-0.038, 0.345, -0.054, 0.28, -0.062, 0.20);
  hsShape.bezierCurveTo(-0.068, 0.12, -0.052, 0.04, -0.036, 0.0);
  const hsGeo = makeBeveledShape(hsShape, 0.026, 0.004, 2);
  addPart(neckParts, hsGeo, 0.004, neckEndY - 0.01, 0.018, -0.08, 0, 0);

  const neckMesh = new THREE.Mesh(mergeParts(neckParts), mapleMat);
  neckMesh.name = 'BassNeck';
  root.add(neckMesh);

  // Tapered rosewood fretboard overlapping neck pocket cleanly
  const fbShape = new THREE.Shape();
  fbShape.moveTo(-0.049, 0);
  fbShape.lineTo(0.049, 0);
  fbShape.lineTo(0.036, neckLen);
  fbShape.lineTo(-0.036, neckLen);
  fbShape.closePath();
  const fbMesh = new THREE.Mesh(makeBeveledShape(fbShape, 0.012, 0.002, 1), rosewoodMat);
  fbMesh.position.set(0, neckStartY, 0.042);
  fbMesh.name = 'BassFretboard';
  root.add(fbMesh);
  addGripSockets(root, neckEndY - 0.06, neckStartY + 0.1, -0.06);

  // 4. 20 nickel fretwires + pearl dot inlays + bone nut
  const fretParts: MergePart[] = [];
  const inlayParts: MergePart[] = [];
  const inlayFrets = new Set([3, 5, 7, 9, 12, 15, 17, 19]);
  let prevFretY = neckEndY;
  for (let f = 1; f <= 20; f++) {
    // Logarithmic 12-TET fret spacing
    const frac = 1 - Math.pow(2, -f / 12);
    const y = neckEndY - frac * (neckLen * 1.44);
    if (y < neckStartY + 0.02) break;
    const t = (y - neckStartY) / neckLen;
    const halfW = THREE.MathUtils.lerp(0.048, 0.036, t);
    addPart(fretParts, new THREE.BoxGeometry(halfW * 2, 0.0045, 0.005), 0, y, 0.051);
    if (inlayFrets.has(f)) {
      const midY = (y + prevFretY) * 0.5;
      if (f === 12) {
        addPart(inlayParts, new THREE.CylinderGeometry(0.006, 0.006, 0.003, 8), -0.014, midY, 0.050, Math.PI / 2);
        addPart(inlayParts, new THREE.CylinderGeometry(0.006, 0.006, 0.003, 8), 0.014, midY, 0.050, Math.PI / 2);
      } else {
        addPart(inlayParts, new THREE.CylinderGeometry(0.0065, 0.0065, 0.003, 8), 0, midY, 0.050, Math.PI / 2);
      }
    }
    prevFretY = y;
  }
  // Bone nut at top of fretboard
  addPart(inlayParts, new THREE.BoxGeometry(0.074, 0.010, 0.012), 0, neckEndY, 0.050);

  const fretsMesh = new THREE.Mesh(mergeParts(fretParts), hwMat);
  fretsMesh.name = 'BassFrets';
  const inlaysMesh = new THREE.Mesh(mergeParts(inlayParts), boneMat);
  inlaysMesh.name = 'BassInlaysAndNut';
  root.add(fretsMesh, inlaysMesh);

  // 5. Pickups (mid neck/middle J-bar + staggered split-coil + bridge bar matching bass ref)
  const pickupParts: MergePart[] = [];
  const hwParts: MergePart[] = [];
  const pickupY = [0.11, -0.06, -0.22];
  for (const py of pickupY) {
    addPart(pickupParts, new THREE.BoxGeometry(0.165, 0.036, 0.022), 0, py, 0.059);
    // 8 oversized chrome bass pole pieces (2 per string)
    for (let s = 0; s < 4; s++) {
      const sx = -0.042 + s * 0.028;
      addPart(hwParts, new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 8), sx - 0.005, py, 0.071, Math.PI / 2);
      addPart(hwParts, new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 8), sx + 0.005, py, 0.071, Math.PI / 2);
    }
  }
  const pickupsMesh = new THREE.Mesh(mergeParts(pickupParts), darkMat);
  pickupsMesh.name = 'BassPickups';
  root.add(pickupsMesh);

  // 6. Heavy chunky 4-saddle bass bridge, 4 knurled knobs, jack, strap buttons, 4 cloverleaf bass tuners
  const bridgeY = -0.33;
  addPart(hwParts, new THREE.BoxGeometry(0.155, 0.095, 0.020), 0, bridgeY, 0.056);
  addPart(hwParts, new THREE.BoxGeometry(0.155, 0.022, 0.032), 0, bridgeY - 0.038, 0.064);
  for (let s = 0; s < 4; s++) {
    const sx = -0.042 + s * 0.028;
    addPart(hwParts, new THREE.CylinderGeometry(0.009, 0.009, 0.024, 10), sx, bridgeY + 0.008, 0.070, 0, 0, Math.PI / 2);
  }

  // 4 knurled chrome knobs sweeping cleanly along lower bout pickguard
  const knobGeo = makeKnurledKnobGeo(0.021, 0.023, 0.026);
  const knobPos: [number, number][] = [
    [0.145, -0.05],
    [0.195, -0.135],
    [0.232, -0.225],
    [0.215, -0.320],
  ];
  for (const [kx, ky] of knobPos) {
    addPart(hwParts, knobGeo, kx, ky, 0.056, Math.PI / 2);
  }

  // Output jack + strap buttons
  addPart(hwParts, new THREE.CylinderGeometry(0.011, 0.011, 0.016, 10), 0.165, -0.365, 0.056, Math.PI / 2);
  addPart(hwParts, new THREE.CylinderGeometry(0.010, 0.008, 0.018, 10), -0.20, 0.485, 0.0, 0, 0, 0.45);
  addPart(hwParts, new THREE.CylinderGeometry(0.011, 0.008, 0.018, 10), 0.0, -0.452, 0.0);

  // 4 oversized cloverleaf chrome bass tuners on treble/bass side of paddle headstock
  for (let t = 0; t < 4; t++) {
    const ty = neckEndY + 0.065 + t * 0.068;
    const tx = -0.026 + t * 0.009;
    // Tuning post on front face
    addPart(hwParts, new THREE.CylinderGeometry(0.0085, 0.0085, 0.032, 10), tx, ty, 0.040, Math.PI / 2 - 0.08);
    // Shaft + cloverleaf paddle extending left (-X)
    addPart(hwParts, new THREE.CylinderGeometry(0.0045, 0.0045, 0.048, 8), tx - 0.030, ty, 0.014, 0, 0, Math.PI / 2);
    addPart(hwParts, new THREE.CylinderGeometry(0.018, 0.018, 0.008, 12), tx - 0.056, ty, 0.014, Math.PI / 2);
  }

  const hwMesh = new THREE.Mesh(mergeParts(hwParts), hwMat);
  hwMesh.name = 'BassHardware';
  root.add(hwMesh);

  // 7. 4 thick wound steel bass strings running taut from bridge saddles -> nut -> tuner posts
  const stringParts: MergePart[] = [];
  for (let s = 0; s < 4; s++) {
    const rad = 0.0038 - s * 0.00055; // E-A-D-G gauge taper
    const bx = -0.042 + s * 0.028;
    const nx = -0.024 + s * 0.016;
    const len1 = Math.hypot(nx - bx, neckEndY - bridgeY);
    const ang1 = -Math.atan2(nx - bx, neckEndY - bridgeY);
    addPart(
      stringParts,
      new THREE.CylinderGeometry(rad, rad, len1, 6),
      (bx + nx) * 0.5,
      (bridgeY + neckEndY) * 0.5,
      0.069,
      0,
      0,
      ang1,
    );
    // Nut to tuner post
    const py = neckEndY + 0.065 + s * 0.068;
    const px = -0.026 + s * 0.009;
    const len2 = Math.hypot(px - nx, py - neckEndY);
    const ang2 = -Math.atan2(px - nx, py - neckEndY);
    addPart(
      stringParts,
      new THREE.CylinderGeometry(rad * 0.92, rad * 0.92, len2, 6),
      (nx + px) * 0.5,
      (neckEndY + py) * 0.5,
      0.054,
      -0.08,
      0,
      ang2,
    );
  }
  const stringsMesh = new THREE.Mesh(mergeParts(stringParts), stringMat);
  stringsMesh.name = 'BassStrings';
  root.add(stringsMesh);

  // 8. Contoured guitar strap tucked neatly behind the offset bass body
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.44, -0.025),
    new THREE.Vector3(-0.15, 0.28, -0.085),
    new THREE.Vector3(-0.08, 0.08, -0.10),
    new THREE.Vector3(-0.03, -0.20, -0.085),
    new THREE.Vector3(0.0, -0.41, -0.025),
  ]);
  const strapMesh = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 14, 0.018, 6, false), strapMat);
  strapMesh.scale.set(1.4, 1, 0.4);
  strapMesh.name = 'BassStrap';
  root.add(strapMesh);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return root;
}

/**
 * Runtime attached bass guitar scaled proportionally to the bassist's torso height.
 */
export function buildBassMesh(spec: GuitarSpec, torsoHeight: number): THREE.Group {
  const grp = buildStandaloneBassMesh(spec);
  grp.position.set(0.04, 0.24, 0.34);
  grp.rotation.set(0.14, -0.18, 0.52);
  const scale = (torsoHeight * 1.32) / 0.85;
  grp.scale.setScalar(scale);
  return grp;
}
