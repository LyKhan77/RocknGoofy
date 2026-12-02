import * as THREE from 'three';
import { mergeParts, type MergePart } from '../render/utils';
import { createHardwareMaterial, createMicGrilleMaterial } from './materialKit';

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

/**
 * High-detail dynamic stage vocal microphone + boom stand modeled from refs/instruments/mic-stand.png.
 * Origin sits on stage deck (y = 0) with mic capsule positioned at (0, 2.38, 0.34).
 */
export function buildMicStandMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MicStand';

  const chromeMat = createHardwareMaterial('chrome');
  const castIronMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.72, metalness: 0.35 });
  const gunmetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x20242e,
    roughness: 0.30,
    metalness: 0.78,
    clearcoat: 0.35,
  });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x0e1015, roughness: 0.68, metalness: 0.10 });
  const grilleMat = createMicGrilleMaterial();

  const chrome: MergePart[] = [];
  const castIron: MergePart[] = [];
  const micBody: MergePart[] = [];

  // 1. Heavy stepped cast-iron weighted round base (LatheGeometry)
  const basePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.275, 0.0),
    new THREE.Vector2(0.275, 0.022),
    new THREE.Vector2(0.255, 0.048),
    new THREE.Vector2(0.185, 0.062),
    new THREE.Vector2(0.062, 0.078),
    new THREE.Vector2(0.042, 0.115),
    new THREE.Vector2(0.0, 0.115),
  ];
  addPart(castIron, new THREE.LatheGeometry(basePts, 28), 0, 0, 0);

  // 2. Telescoping polished chrome vertical shaft + ridged height clutch
  addPart(chrome, new THREE.CylinderGeometry(0.024, 0.026, 1.24, 14), 0, 0.72, 0);
  addPart(castIron, new THREE.CylinderGeometry(0.036, 0.034, 0.14, 14), 0, 1.34, 0);
  // Subtle clutch grip ribs
  for (let i = 0; i < 4; i++) {
    addPart(castIron, new THREE.TorusGeometry(0.036, 0.004, 6, 16), 0, 1.29 + i * 0.032, 0, Math.PI / 2);
  }
  addPart(chrome, new THREE.CylinderGeometry(0.017, 0.018, 0.88, 12), 0, 1.82, 0);

  // 3. Articulated T-bar swivel boom clamp joint + angled boom arm
  addPart(chrome, new THREE.CylinderGeometry(0.034, 0.034, 0.09, 12), 0, 2.22, 0);
  // T-bar tightening crossbar matching refs/instruments/mic-stand.png
  addPart(chrome, new THREE.CylinderGeometry(0.012, 0.012, 0.30, 10), 0, 2.22, 0, 0, 0, Math.PI / 2);
  addPart(chrome, new THREE.SphereGeometry(0.020, 10, 8), -0.155, 2.22, 0);
  addPart(chrome, new THREE.SphereGeometry(0.020, 10, 8), 0.155, 2.22, 0);
  // Boom arm tilted forward toward vocalist (+Z) with rear counterweight cap
  const boomPitch = -Math.PI / 2.6;
  addPart(chrome, new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10), 0, 2.25, 0.10, boomPitch);
  addPart(castIron, new THREE.CylinderGeometry(0.024, 0.024, 0.07, 10), 0, 2.18, -0.09, boomPitch);

  // 4. Mic clip & spider-mount saddle cradling dynamic microphone body
  addPart(castIron, new THREE.BoxGeometry(0.055, 0.075, 0.06), 0, 2.31, 0.22);
  addPart(castIron, new THREE.TorusGeometry(0.044, 0.008, 8, 16), 0, 2.35, 0.24, boomPitch + Math.PI / 2);
  addPart(castIron, new THREE.TorusGeometry(0.042, 0.007, 8, 16), 0, 2.32, 0.18, boomPitch + Math.PI / 2);

  // 5. Tapered dynamic vocal microphone body + chrome XLR tail connector + equatorial ring
  addPart(micBody, new THREE.CylinderGeometry(0.034, 0.024, 0.22, 16), 0, 2.35, 0.25, boomPitch);
  addPart(chrome, new THREE.CylinderGeometry(0.023, 0.022, 0.055, 14), 0, 2.29, 0.14, boomPitch);
  addPart(castIron, new THREE.CylinderGeometry(0.016, 0.012, 0.055, 10), 0, 2.26, 0.095, boomPitch);
  // Equatorial chrome ring around capsule waist
  addPart(chrome, new THREE.TorusGeometry(0.056, 0.008, 10, 22), 0, 2.40, 0.34, boomPitch + Math.PI / 2);

  // Wire-mesh spherical grille capsule
  const grilleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), grilleMat);
  grilleMesh.position.set(0, 2.40, 0.34);
  grilleMesh.scale.set(0.96, 1.06, 0.96);
  grilleMesh.rotation.x = boomPitch;
  grilleMesh.name = 'MicCapsuleGrille';

  // 6. Helical black XLR audio cable coiling smoothly from XLR plug around the shaft to the floor
  const cablePts: THREE.Vector3[] = [
    new THREE.Vector3(0.0, 2.25, 0.08),
    new THREE.Vector3(0.05, 2.12, -0.02),
  ];
  for (let i = 0; i <= 22; i++) {
    const frac = i / 22;
    const y = THREE.MathUtils.lerp(2.05, 0.07, frac);
    const angle = frac * Math.PI * 5.2;
    const rad = 0.058 + Math.sin(frac * Math.PI) * 0.022;
    cablePts.push(new THREE.Vector3(Math.cos(angle) * rad, y, Math.sin(angle) * rad));
  }
  cablePts.push(new THREE.Vector3(0.18, 0.02, -0.14));
  const cableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 64, 0.011, 7, false),
    cableMat,
  );
  cableMesh.name = 'MicXLRCable';

  const baseMesh = new THREE.Mesh(mergeParts(castIron), castIronMat);
  baseMesh.name = 'MicStandBaseAndClip';
  const chromeMesh = new THREE.Mesh(mergeParts(chrome), chromeMat);
  chromeMesh.name = 'MicStandChrome';
  const bodyMesh = new THREE.Mesh(mergeParts(micBody), gunmetalMat);
  bodyMesh.name = 'MicBody';

  group.add(baseMesh, chromeMesh, bodyMesh, grilleMesh, cableMesh);

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return group;
}
