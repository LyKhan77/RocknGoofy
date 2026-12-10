import * as THREE from 'three';
import { ART_PALETTE_TINTS } from '../characters/characterSpec';
import { mergeParts, type MergePart } from '../render/utils';
import { buildBassMesh } from './bassBuilder';
import { addGripSockets } from './gripSockets';
export { setFretPos } from './gripSockets';
import type { GuitarSpec } from './guitarSpec';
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

function makeBeveledShape(
  shape: THREE.Shape,
  depth: number,
  bevelThickness = 0.016,
  bevelSize = 0.015,
  bevelSegments = 3,
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);
  normalizePlanarUVs(geo);
  return geo;
}

function makeKnurledKnobGeo(rTop = 0.020, rBot = 0.023, h = 0.025): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(rBot, 0.0),
    new THREE.Vector2(rBot, h * 0.16),
    new THREE.Vector2(rBot * 0.94, h * 0.22),
    new THREE.Vector2(rTop, h * 0.84),
    new THREE.Vector2(rTop * 0.82, h),
    new THREE.Vector2(0.0, h),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

interface BodyLayout {
  bodyGeo: THREE.BufferGeometry;
  accentGeo?: THREE.BufferGeometry;
  guardGeo: THREE.BufferGeometry;
  headstockGeo: THREE.BufferGeometry;
  tunerMode: '6-inline' | '3x3';
  fretCount: number;
  inlayStyle: 'dot' | 'block' | 'bolt';
  knobs: [number, number][];
  togglePos: [number, number];
  hornStrap: [number, number];
  tailStrap: [number, number];
  pickupsY: [number, number];
  bridgeY: number;
  stopbarY: number;
  guardZ: number;
}

function buildBodyLayout(kind: GuitarSpec['body']): BodyLayout {
  if (kind === 'double-cut') {
    // Sleek contoured double-cutaway matching refs/instruments/guitar-double-cut.png
    const body = new THREE.Shape();
    body.moveTo(0.0, -0.40);
    body.bezierCurveTo(0.24, -0.41, 0.36, -0.26, 0.33, -0.08);
    body.bezierCurveTo(0.30, 0.04, 0.19, 0.08, 0.21, 0.16);
    body.bezierCurveTo(0.23, 0.23, 0.29, 0.27, 0.25, 0.33);
    body.bezierCurveTo(0.21, 0.37, 0.14, 0.32, 0.10, 0.24);
    body.lineTo(0.05, 0.26);
    body.lineTo(-0.05, 0.26);
    body.bezierCurveTo(-0.08, 0.32, -0.14, 0.44, -0.21, 0.44);
    body.bezierCurveTo(-0.28, 0.44, -0.28, 0.32, -0.24, 0.21);
    body.bezierCurveTo(-0.20, 0.10, -0.19, 0.03, -0.25, -0.06);
    body.bezierCurveTo(-0.34, -0.18, -0.35, -0.32, -0.21, -0.38);
    body.bezierCurveTo(-0.12, -0.41, -0.06, -0.40, 0.0, -0.40);

    const guard = new THREE.Shape();
    guard.moveTo(-0.06, 0.25);
    guard.bezierCurveTo(-0.14, 0.26, -0.17, 0.14, -0.15, 0.0);
    guard.bezierCurveTo(-0.14, -0.10, -0.12, -0.17, -0.04, -0.19);
    guard.bezierCurveTo(0.08, -0.22, 0.18, -0.28, 0.25, -0.20);
    guard.bezierCurveTo(0.30, -0.12, 0.21, -0.01, 0.19, 0.09);
    guard.bezierCurveTo(0.18, 0.18, 0.23, 0.26, 0.20, 0.29);
    guard.bezierCurveTo(0.15, 0.28, 0.11, 0.21, 0.06, 0.24);
    guard.lineTo(-0.06, 0.25);

    const hs = new THREE.Shape();
    hs.moveTo(-0.034, 0.0);
    hs.lineTo(0.034, 0.0);
    hs.bezierCurveTo(0.044, 0.05, 0.066, 0.08, 0.056, 0.16);
    hs.bezierCurveTo(0.050, 0.23, 0.068, 0.29, 0.072, 0.34);
    hs.lineTo(0.012, 0.36);
    hs.bezierCurveTo(-0.034, 0.31, -0.056, 0.18, -0.048, 0.07);
    hs.lineTo(-0.034, 0.0);

    return {
      bodyGeo: makeBeveledShape(body, 0.064, 0.017, 0.015, 3),
      guardGeo: makeBeveledShape(guard, 0.008, 0.0025, 0.0025, 1),
      headstockGeo: makeBeveledShape(hs, 0.024, 0.004, 0.004, 2),
      tunerMode: '6-inline',
      fretCount: 22,
      inlayStyle: 'dot',
      knobs: [
        [0.145, -0.06],
        [0.195, -0.145],
        [0.175, -0.245],
      ],
      togglePos: [0.22, 0.03],
      hornStrap: [-0.22, 0.44],
      tailStrap: [0.0, -0.415],
      pickupsY: [0.135, -0.055],
      bridgeY: -0.165,
      stopbarY: -0.255,
      guardZ: 0.049,
    };
  }

  if (kind === 'single-cut') {
    // Carved-top chunky single-cutaway matching refs/instruments/guitar-single-cut.png
    const body = new THREE.Shape();
    body.moveTo(0.0, -0.42);
    body.bezierCurveTo(0.28, -0.43, 0.38, -0.26, 0.36, -0.06);
    body.bezierCurveTo(0.34, 0.06, 0.22, 0.10, 0.24, 0.18);
    // Sharp lower single-cutaway horn
    body.bezierCurveTo(0.26, 0.24, 0.31, 0.28, 0.26, 0.33);
    body.bezierCurveTo(0.21, 0.36, 0.14, 0.30, 0.10, 0.22);
    body.lineTo(0.055, 0.24);
    body.lineTo(-0.055, 0.24);
    // Broad rounded upper shoulder (no upper horn)
    body.bezierCurveTo(-0.14, 0.34, -0.27, 0.34, -0.31, 0.20);
    body.bezierCurveTo(-0.33, 0.10, -0.25, 0.04, -0.27, -0.06);
    body.bezierCurveTo(-0.35, -0.20, -0.35, -0.36, -0.20, -0.41);
    body.bezierCurveTo(-0.11, -0.43, -0.05, -0.42, 0.0, -0.42);

    // Subtle cream edge-binding lip around outer contour
    const bindGeo = makeBeveledShape(body, 0.068, 0.012, 0.020, 2);

    const guard = new THREE.Shape();
    guard.moveTo(0.07, 0.20);
    guard.lineTo(0.22, 0.16);
    guard.bezierCurveTo(0.24, 0.06, 0.23, -0.06, 0.21, -0.14);
    guard.bezierCurveTo(0.16, -0.15, 0.11, -0.12, 0.075, -0.10);
    guard.lineTo(0.07, 0.20);

    // Classic symmetrical 3+3 open-book headstock
    const hs = new THREE.Shape();
    hs.moveTo(-0.036, 0.0);
    hs.lineTo(0.036, 0.0);
    hs.lineTo(0.066, 0.06);
    hs.lineTo(0.074, 0.27);
    hs.bezierCurveTo(0.042, 0.30, 0.018, 0.275, 0.0, 0.282);
    hs.bezierCurveTo(-0.018, 0.275, -0.042, 0.30, -0.074, 0.27);
    hs.lineTo(-0.066, 0.06);
    hs.closePath();

    return {
      bodyGeo: makeBeveledShape(body, 0.078, 0.022, 0.016, 4),
      accentGeo: bindGeo,
      guardGeo: makeBeveledShape(guard, 0.008, 0.002, 0.002, 1),
      headstockGeo: makeBeveledShape(hs, 0.025, 0.004, 0.004, 2),
      tunerMode: '3x3',
      fretCount: 22,
      inlayStyle: 'block',
      knobs: [
        [0.14, -0.18],
        [0.24, -0.16],
        [0.13, -0.29],
        [0.23, -0.27],
      ],
      togglePos: [-0.20, 0.21],
      hornStrap: [-0.14, 0.34],
      tailStrap: [0.0, -0.435],
      pickupsY: [0.13, -0.06],
      bridgeY: -0.175,
      stopbarY: -0.265,
      guardZ: 0.062,
    };
  }

  if (kind === 'v-body') {
    // Razor-sharp aggressive V-wing star guitar matching refs/instruments/guitar-v-body.png
    const body = new THREE.Shape();
    body.moveTo(0.0, -0.18);
    body.lineTo(0.42, -0.48); // lower right V spike
    body.lineTo(0.24, -0.06);
    body.lineTo(0.38, 0.24); // upper right wing tip
    body.lineTo(0.11, 0.16);
    body.lineTo(0.055, 0.25);
    body.lineTo(-0.055, 0.25);
    body.lineTo(-0.14, 0.18);
    body.lineTo(-0.38, 0.44); // tall upper left wing spike
    body.lineTo(-0.22, -0.02);
    body.lineTo(-0.44, -0.50); // lower left V spike
    body.closePath();

    // Contrasting beveled accent edge plate
    const accentGeo = makeBeveledShape(body, 0.042, 0.006, 0.022, 1);

    const guard = new THREE.Shape();
    guard.moveTo(-0.07, 0.21);
    guard.lineTo(0.07, 0.21);
    guard.lineTo(0.16, 0.06);
    guard.lineTo(0.24, -0.18);
    guard.lineTo(0.0, -0.16);
    guard.lineTo(-0.16, -0.08);
    guard.closePath();

    // Pointed reverse spearhead headstock
    const hs = new THREE.Shape();
    hs.moveTo(-0.034, 0.0);
    hs.lineTo(0.034, 0.0);
    hs.lineTo(0.068, 0.08);
    hs.lineTo(0.048, 0.36);
    hs.lineTo(-0.010, 0.30);
    hs.lineTo(-0.056, 0.10);
    hs.closePath();

    return {
      bodyGeo: makeBeveledShape(body, 0.060, 0.016, 0.014, 2),
      accentGeo,
      guardGeo: makeBeveledShape(guard, 0.008, 0.002, 0.002, 1),
      headstockGeo: makeBeveledShape(hs, 0.024, 0.004, 0.004, 2),
      tunerMode: '6-inline',
      fretCount: 24,
      inlayStyle: 'bolt',
      knobs: [
        [0.14, -0.04],
        [0.19, -0.125],
        [0.24, -0.21],
      ],
      togglePos: [0.16, 0.09],
      hornStrap: [-0.36, 0.42],
      tailStrap: [0.0, -0.20],
      pickupsY: [0.11, -0.04],
      bridgeY: -0.145,
      stopbarY: -0.20,
      guardZ: 0.046,
    };
  }

  // 'zap' — Sculpted jagged lightning-bolt body matching refs/instruments/guitar-zap.png
  const body = new THREE.Shape();
  body.moveTo(-0.08, -0.52); // bottom bolt tip
  body.lineTo(0.24, -0.34);
  body.lineTo(0.18, -0.14);
  body.lineTo(0.40, 0.24); // right upper bolt spike
  body.lineTo(0.10, 0.16);
  body.lineTo(0.055, 0.25);
  body.lineTo(-0.055, 0.25);
  body.lineTo(-0.10, 0.46); // top left bolt tip
  body.lineTo(-0.34, 0.10);
  body.lineTo(-0.18, 0.12);
  body.lineTo(-0.38, -0.38); // lower left bolt wing
  body.lineTo(-0.12, -0.22);
  body.closePath();

  const accentGeo = makeBeveledShape(body, 0.046, 0.008, 0.022, 1);

  const guard = new THREE.Shape();
  guard.moveTo(-0.06, 0.23);
  guard.lineTo(0.08, 0.15);
  guard.lineTo(0.32, 0.18);
  guard.lineTo(0.14, -0.10);
  guard.lineTo(0.20, -0.30);
  guard.lineTo(0.04, -0.24);
  guard.lineTo(-0.12, -0.14);
  guard.lineTo(-0.10, 0.10);
  guard.closePath();

  // Jagged bolt-tip headstock
  const hs = new THREE.Shape();
  hs.moveTo(-0.034, 0.0);
  hs.lineTo(0.034, 0.0);
  hs.lineTo(0.065, 0.07);
  hs.lineTo(0.052, 0.22);
  hs.lineTo(0.095, 0.37);
  hs.lineTo(-0.005, 0.30);
  hs.lineTo(-0.058, 0.09);
  hs.closePath();

  return {
    bodyGeo: makeBeveledShape(body, 0.062, 0.018, 0.015, 2),
    accentGeo,
    guardGeo: makeBeveledShape(guard, 0.008, 0.002, 0.002, 1),
    headstockGeo: makeBeveledShape(hs, 0.024, 0.004, 0.004, 2),
    tunerMode: '6-inline',
    fretCount: 22,
    inlayStyle: 'bolt',
    knobs: [
      [0.12, -0.09],
      [0.15, -0.18],
      [0.18, -0.27],
    ],
    togglePos: [0.19, 0.12],
    hornStrap: [-0.11, 0.44],
    tailStrap: [-0.08, -0.50],
    pickupsY: [0.12, -0.04],
    bridgeY: -0.16,
    stopbarY: -0.24,
    guardZ: 0.048,
  };
}

/**
 * Upright standalone procedural lead guitar (1:1 inspection orientation for GLTFExporter & Gear Shop).
 * Built following img2threejs principles from refs/instruments/guitar-*.png.
 */
export function buildStandaloneGuitarMesh(spec: GuitarSpec): THREE.Group {
  const root = new THREE.Group();
  root.name = `Guitar_${spec.body}`;

  const layout = buildBodyLayout(spec.body);
  const bodyMat = createGuitarFinishMaterial(spec.finish.kind, spec.finish.primary, spec.finish.secondary);
  const hwMat = createHardwareMaterial(spec.hardware);
  const pgMat = createPickguardMaterial(spec.pickguard);
  const mapleMat = createMapleWoodMaterial();
  const rosewoodMat = createRosewoodMaterial();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x101118, roughness: 0.44, metalness: 0.25 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.34, metalness: 0.05 });
  const stringMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f2, roughness: 0.14, metalness: 0.96 });
  const strapHex = ART_PALETTE_TINTS[spec.strapColor % ART_PALETTE_TINTS.length];
  const strapMat = new THREE.MeshStandardMaterial({ color: strapHex, roughness: 0.84, metalness: 0.05 });

  // 1. Contoured beveled body + optional secondary trim/binding
  const bodyMesh = new THREE.Mesh(layout.bodyGeo, bodyMat);
  bodyMesh.name = 'GuitarBody';
  root.add(bodyMesh);

  if (layout.accentGeo) {
    const secIdx = spec.finish.secondary ?? (spec.finish.primary + 2) % ART_PALETTE_TINTS.length;
    const accentCol = spec.body === 'single-cut' ? 0xf2ead7 : ART_PALETTE_TINTS[secIdx % ART_PALETTE_TINTS.length];
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: accentCol,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.85,
    });
    const accentMesh = new THREE.Mesh(layout.accentGeo, accentMat);
    accentMesh.position.z = -0.004;
    accentMesh.name = 'BodyBindingAccent';
    root.add(accentMesh);
  }

  // 2. Layered beveled pickguard
  if (pgMat) {
    const pgMesh = new THREE.Mesh(layout.guardGeo, pgMat);
    pgMesh.position.z = layout.guardZ;
    pgMesh.name = 'Pickguard';
    root.add(pgMesh);
  }

  // 3. Maple neck + rosewood fretboard + matching headstock
  const neckLen = 1.04;
  const neckStartY = 0.22;
  const neckEndY = neckStartY + neckLen;

  const neckParts: MergePart[] = [];
  const neckBackGeo = new THREE.CylinderGeometry(0.036, 0.048, neckLen + 0.04, 10, 1, false, Math.PI, Math.PI);
  addPart(neckParts, neckBackGeo, 0, neckStartY + neckLen * 0.5 - 0.01, 0.016, 0, Math.PI / 2, 0, 0.62, 1, 1.0);
  addPart(neckParts, new THREE.BoxGeometry(0.092, 0.12, 0.044), 0, neckStartY + 0.03, 0.012);
  const neckMesh = new THREE.Mesh(mergeParts(neckParts), mapleMat);
  neckMesh.name = 'GuitarNeck';
  root.add(neckMesh);
  addGripSockets(root, neckEndY - 0.06, neckStartY + 0.1, (layout.pickupsY[0] + layout.pickupsY[1]) / 2);

  // Matching painted headstock (or dark face on single-cut)
  const hsMesh = new THREE.Mesh(
    layout.headstockGeo,
    spec.body === 'single-cut' ? darkMat : bodyMat,
  );
  hsMesh.position.set(0, neckEndY - 0.01, 0.019);
  hsMesh.rotation.x = -0.10;
  hsMesh.name = 'Headstock';
  root.add(hsMesh);

  const fbShape = new THREE.Shape();
  fbShape.moveTo(-0.046, 0);
  fbShape.lineTo(0.046, 0);
  fbShape.lineTo(0.035, neckLen);
  fbShape.lineTo(-0.035, neckLen);
  fbShape.closePath();
  const fbMesh = new THREE.Mesh(makeBeveledShape(fbShape, 0.011, 0.002, 0.002, 1), rosewoodMat);
  fbMesh.position.set(0, neckStartY, 0.041);
  fbMesh.name = 'Fretboard';
  root.add(fbMesh);

  // 4. Nickel fretwires + inlays + bone nut
  const fretParts: MergePart[] = [];
  const inlayParts: MergePart[] = [];
  const inlayFrets = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21]);
  let prevFretY = neckEndY;
  for (let f = 1; f <= layout.fretCount; f++) {
    const frac = 1 - Math.pow(2, -f / 12);
    const y = neckEndY - frac * (neckLen * 1.42);
    if (y < neckStartY + 0.015) break;
    const t = (y - neckStartY) / neckLen;
    const halfW = THREE.MathUtils.lerp(0.045, 0.035, t);
    addPart(fretParts, new THREE.BoxGeometry(halfW * 2, 0.004, 0.0045), 0, y, 0.049);
    if (inlayFrets.has(f)) {
      const midY = (y + prevFretY) * 0.5;
      if (layout.inlayStyle === 'block') {
        addPart(inlayParts, new THREE.BoxGeometry(halfW * 1.15, 0.014, 0.003), 0, midY, 0.0485);
      } else if (layout.inlayStyle === 'bolt') {
        addPart(inlayParts, new THREE.BoxGeometry(0.018, 0.009, 0.003), 0, midY, 0.0485, 0, 0, 0.55);
      } else if (f === 12) {
        addPart(inlayParts, new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 8), -0.013, midY, 0.0485, Math.PI / 2);
        addPart(inlayParts, new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 8), 0.013, midY, 0.0485, Math.PI / 2);
      } else {
        addPart(inlayParts, new THREE.CylinderGeometry(0.006, 0.006, 0.003, 8), 0, midY, 0.0485, Math.PI / 2);
      }
    }
    prevFretY = y;
  }
  addPart(inlayParts, new THREE.BoxGeometry(0.072, 0.009, 0.012), 0, neckEndY, 0.049);

  const fretsMesh = new THREE.Mesh(mergeParts(fretParts), hwMat);
  fretsMesh.name = 'Frets';
  const inlaysMesh = new THREE.Mesh(mergeParts(inlayParts), boneMat);
  inlaysMesh.name = 'InlaysAndNut';
  root.add(fretsMesh, inlaysMesh);

  // 5. Dual humbucker pickups (mounting rings + covered/open bobbins + 12 pole pieces each)
  const bezelParts: MergePart[] = [];
  const hwParts: MergePart[] = [];
  const topZ = spec.body === 'single-cut' ? 0.062 : 0.052;
  for (const py of layout.pickupsY) {
    // Mounting bezel
    addPart(bezelParts, new THREE.BoxGeometry(0.172, 0.088, 0.016), 0, py, topZ + 0.004);
    if (spec.body === 'v-body') {
      // Open-coil dual bobbins with double chrome pole-pieces
      addPart(bezelParts, new THREE.BoxGeometry(0.146, 0.032, 0.022), 0, py + 0.018, topZ + 0.009);
      addPart(bezelParts, new THREE.BoxGeometry(0.146, 0.032, 0.022), 0, py - 0.018, topZ + 0.009);
    } else {
      // Metallic humbucker cover
      addPart(hwParts, new THREE.BoxGeometry(0.148, 0.068, 0.022), 0, py, topZ + 0.009);
    }
    // 6 pole screws per coil
    for (let s = 0; s < 6; s++) {
      const sx = -0.050 + s * 0.020;
      addPart(hwParts, new THREE.CylinderGeometry(0.0036, 0.0036, 0.007, 7), sx, py + 0.016, topZ + 0.021, Math.PI / 2);
      addPart(hwParts, new THREE.CylinderGeometry(0.0036, 0.0036, 0.007, 7), sx, py - 0.016, topZ + 0.021, Math.PI / 2);
    }
  }
  const pickupsMesh = new THREE.Mesh(mergeParts(bezelParts), darkMat);
  pickupsMesh.name = 'PickupBezels';
  root.add(pickupsMesh);

  // 6. Tune-o-matic bridge with 6 saddles + stopbar tailpiece + knurled knobs + toggle switch + jack + 6 tuners
  // Bridge bar + posts + saddles
  addPart(hwParts, new THREE.BoxGeometry(0.162, 0.024, 0.022), 0, layout.bridgeY, topZ + 0.008);
  addPart(hwParts, new THREE.CylinderGeometry(0.010, 0.010, 0.022, 8), -0.072, layout.bridgeY, topZ + 0.008, Math.PI / 2);
  addPart(hwParts, new THREE.CylinderGeometry(0.010, 0.010, 0.022, 8), 0.072, layout.bridgeY, topZ + 0.008, Math.PI / 2);
  for (let s = 0; s < 6; s++) {
    const sx = -0.050 + s * 0.020;
    addPart(hwParts, new THREE.BoxGeometry(0.012, 0.014, 0.012), sx, layout.bridgeY, topZ + 0.020);
  }
  // Stopbar tailpiece
  addPart(hwParts, new THREE.CylinderGeometry(0.013, 0.013, 0.165, 10), 0, layout.stopbarY, topZ + 0.009, 0, 0, Math.PI / 2);
  addPart(hwParts, new THREE.CylinderGeometry(0.012, 0.012, 0.022, 8), -0.076, layout.stopbarY, topZ + 0.007, Math.PI / 2);
  addPart(hwParts, new THREE.CylinderGeometry(0.012, 0.012, 0.022, 8), 0.076, layout.stopbarY, topZ + 0.007, Math.PI / 2);

  // Knurled dome/speed knobs
  const knobGeo = makeKnurledKnobGeo();
  for (const [kx, ky] of layout.knobs) {
    addPart(hwParts, knobGeo, kx, ky, topZ + 0.004, Math.PI / 2);
  }

  // Selector toggle switch + washer
  const [tx, ty] = layout.togglePos;
  addPart(hwParts, new THREE.CylinderGeometry(0.020, 0.020, 0.005, 12), tx, ty, topZ + 0.004, Math.PI / 2);
  addPart(hwParts, new THREE.CylinderGeometry(0.005, 0.004, 0.028, 8), tx, ty, topZ + 0.018, Math.PI / 2 + 0.25);

  // Strap buttons
  addPart(hwParts, new THREE.CylinderGeometry(0.010, 0.008, 0.018, 10), layout.hornStrap[0], layout.hornStrap[1], 0, 0, 0, 0.4);
  addPart(hwParts, new THREE.CylinderGeometry(0.010, 0.008, 0.018, 10), layout.tailStrap[0], layout.tailStrap[1], 0);

  // 6 Tuning machines (6-inline or 3+3)
  const tunerPosts: [number, number][] = [];
  if (layout.tunerMode === '3x3') {
    for (let i = 0; i < 3; i++) {
      const py = neckEndY + 0.08 + i * 0.075;
      for (const side of [-1, 1]) {
        const px = side * 0.044;
        tunerPosts.push([px, py]);
        addPart(hwParts, new THREE.CylinderGeometry(0.006, 0.006, 0.026, 8), px, py, 0.036, Math.PI / 2 - 0.10);
        addPart(hwParts, new THREE.CylinderGeometry(0.004, 0.004, 0.038, 6), px + side * 0.024, py, 0.012, 0, 0, Math.PI / 2);
        addPart(hwParts, new THREE.BoxGeometry(0.016, 0.026, 0.008), px + side * 0.046, py, 0.012);
      }
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const py = neckEndY + 0.065 + i * 0.045;
      const px = -0.026 + i * 0.0105;
      tunerPosts.push([px, py]);
      addPart(hwParts, new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 8), px, py, 0.036, Math.PI / 2 - 0.10);
      addPart(hwParts, new THREE.CylinderGeometry(0.0038, 0.0038, 0.038, 6), px - 0.024, py, 0.012, 0, 0, Math.PI / 2);
      addPart(hwParts, new THREE.BoxGeometry(0.015, 0.024, 0.008), px - 0.045, py, 0.012);
    }
  }

  const hwMesh = new THREE.Mesh(mergeParts(hwParts), hwMat);
  hwMesh.name = 'GuitarHardware';
  root.add(hwMesh);

  // 7. 6 taut steel strings running from stopbar -> bridge -> nut -> each tuning post
  const stringParts: MergePart[] = [];
  for (let s = 0; s < 6; s++) {
    const rad = 0.0024 - s * 0.00024;
    const bx = -0.050 + s * 0.020;
    const nx = -0.025 + s * 0.010;
    const len1 = Math.hypot(nx - bx, neckEndY - layout.stopbarY);
    const ang1 = -Math.atan2(nx - bx, neckEndY - layout.stopbarY);
    addPart(
      stringParts,
      new THREE.CylinderGeometry(rad, rad, len1, 5),
      (bx + nx) * 0.5,
      (layout.stopbarY + neckEndY) * 0.5,
      topZ + 0.019,
      0,
      0,
      ang1,
    );
    const post = tunerPosts[s];
    const len2 = Math.hypot(post[0] - nx, post[1] - neckEndY);
    const ang2 = -Math.atan2(post[0] - nx, post[1] - neckEndY);
    addPart(
      stringParts,
      new THREE.CylinderGeometry(rad * 0.9, rad * 0.9, len2, 5),
      (nx + post[0]) * 0.5,
      (neckEndY + post[1]) * 0.5,
      0.048,
      -0.10,
      0,
      ang2,
    );
  }
  const stringsMesh = new THREE.Mesh(mergeParts(stringParts), stringMat);
  stringsMesh.name = 'GuitarStrings';
  root.add(stringsMesh);

  // 8. Contoured strap ribbon tucked neatly behind the body between horn & tail strap buttons
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(layout.hornStrap[0] * 0.92, layout.hornStrap[1] * 0.94, -0.025),
    new THREE.Vector3(layout.hornStrap[0] * 0.68, layout.hornStrap[1] * 0.60, -0.085),
    new THREE.Vector3(-0.08, 0.08, -0.10),
    new THREE.Vector3(-0.03, -0.18, -0.085),
    new THREE.Vector3(layout.tailStrap[0], layout.tailStrap[1] * 0.92, -0.025),
  ]);
  const strapMesh = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 14, 0.018, 6, false), strapMat);
  strapMesh.scale.set(1.4, 1, 0.4);
  strapMesh.name = 'GuitarStrap';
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
 * Runtime procedural GuitarSpec mesh builder (Art Bible §5).
 * Always scaled to ~1.3x player torso height regardless of body type.
 */
export function buildGuitarMesh(
  spec: GuitarSpec,
  torsoHeight: number,
  isBass = false,
): THREE.Group {
  if (isBass) {
    return buildBassMesh(spec, torsoHeight);
  }
  const grp = buildStandaloneGuitarMesh(spec);
  grp.position.set(0.04, 0.24, 0.34);
  grp.rotation.set(0.14, -0.18, 0.44);
  const scale = (torsoHeight * 1.32) / 0.85;
  grp.scale.setScalar(scale);
  return grp;
}
