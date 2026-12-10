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

/** Boom arm direction (local +Z = toward the singer, rising slightly) and the mic's own tilt up to the mouth. */
const BOOM_DIR = new THREE.Vector3(0, 0.2, 1).normalize();
const BOOM_LEN = 0.38;
const MIC_DIR = new THREE.Vector3(0, 0.25, 1).normalize();
/** Capsule (grille centre) distance from the grip along the mic axis. */
const CAPSULE_OFFSET = 0.195;

export interface MicStandOptions {
  /** Capsule height above the deck (the singer's mouth height). */
  capsuleY: number;
}

export interface MicStandParts {
  /** Stand (base, shafts, boom, clip). Local +Z faces the singer; holds the MicClip socket. */
  stand: THREE.Group;
  /** Hand-held mic: origin = MicGrip, axis +Y, MicCapsule at the grille. Starts seated in MicClip. */
  mic: THREE.Group;
  /** Horizontal distance from the stand shaft to the capsule. */
  reach: number;
}

/**
 * Stage vocal mic on a boom stand modelled from refs/instruments/mic-stand.png. The stand stands at the
 * origin on the deck; the boom reaches toward local +Z so the capsule ends at (0, capsuleY, reach).
 */
export function buildMicStandMesh(opts: MicStandOptions): MicStandParts {
  const stand = new THREE.Group();
  stand.name = 'MicStand';

  const chromeMat = createHardwareMaterial('chrome');
  const castIronMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.72, metalness: 0.35 });
  const gunmetalMat = new THREE.MeshPhysicalMaterial({ color: 0x20242e, roughness: 0.3, metalness: 0.78, clearcoat: 0.35 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x0e1015, roughness: 0.68, metalness: 0.1 });
  const grilleMat = createMicGrilleMaterial();

  const chrome: MergePart[] = [];
  const castIron: MergePart[] = [];

  // Geometry chain: capsule <- grip (clip) <- boom <- clamp on the shaft
  const clipPos = new THREE.Vector3(0, 0, 0);
  const clampY = Math.max(1.5, opts.capsuleY - BOOM_LEN * BOOM_DIR.y - CAPSULE_OFFSET * MIC_DIR.y);
  const clamp = new THREE.Vector3(0, clampY, 0);
  clipPos.copy(clamp).addScaledVector(BOOM_DIR, BOOM_LEN);
  const boomPitch = Math.atan2(BOOM_DIR.z, BOOM_DIR.y);
  const micPitch = Math.atan2(MIC_DIR.z, MIC_DIR.y);

  // 1. Heavy stepped cast-iron round base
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

  // 2. Telescoping shaft: fixed lower tube + clutch, upper tube up to the clamp
  addPart(chrome, new THREE.CylinderGeometry(0.024, 0.026, 1.24, 14), 0, 0.72, 0);
  addPart(castIron, new THREE.CylinderGeometry(0.036, 0.034, 0.14, 14), 0, 1.34, 0);
  for (let i = 0; i < 4; i++) addPart(castIron, new THREE.TorusGeometry(0.036, 0.004, 6, 16), 0, 1.29 + i * 0.032, 0, Math.PI / 2);
  const upper = Math.max(0.1, clampY - 1.38);
  addPart(chrome, new THREE.CylinderGeometry(0.017, 0.018, upper, 12), 0, 1.38 + upper / 2, 0);

  // 3. T-bar swivel clamp, boom toward the singer, counterweight behind
  addPart(chrome, new THREE.CylinderGeometry(0.034, 0.034, 0.09, 12), 0, clampY, 0);
  addPart(chrome, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10), 0, clampY, 0, 0, 0, Math.PI / 2);
  addPart(chrome, new THREE.SphereGeometry(0.02, 10, 8), -0.155, clampY, 0);
  addPart(chrome, new THREE.SphereGeometry(0.02, 10, 8), 0.155, clampY, 0);
  const boomMid = clamp.clone().addScaledVector(BOOM_DIR, BOOM_LEN / 2);
  addPart(chrome, new THREE.CylinderGeometry(0.014, 0.014, BOOM_LEN, 10), boomMid.x, boomMid.y, boomMid.z, boomPitch);
  const weight = clamp.clone().addScaledVector(BOOM_DIR, -0.09);
  addPart(castIron, new THREE.CylinderGeometry(0.026, 0.026, 0.08, 10), weight.x, weight.y, weight.z, boomPitch);

  // 4. Mic clip at the boom end, cradling the mic body along the mic axis
  const clipBack = clipPos.clone().addScaledVector(MIC_DIR, -0.02);
  addPart(castIron, new THREE.BoxGeometry(0.05, 0.06, 0.07), clipBack.x, clipBack.y - 0.035, clipBack.z, micPitch - Math.PI / 2);
  addPart(castIron, new THREE.TorusGeometry(0.03, 0.007, 8, 16), clipPos.x, clipPos.y, clipPos.z, micPitch - Math.PI / 2);

  // 5. XLR cable from the mic tail along the boom, coiled down the shaft to the floor
  const tail = clipPos.clone().addScaledVector(MIC_DIR, -0.12);
  const cablePts: THREE.Vector3[] = [tail, clamp.clone().add(new THREE.Vector3(0.03, -0.04, 0.04))];
  for (let i = 0; i <= 22; i++) {
    const frac = i / 22;
    const y = THREE.MathUtils.lerp(clampY - 0.15, 0.07, frac);
    const angle = frac * Math.PI * 5.2;
    const rad = 0.058 + Math.sin(frac * Math.PI) * 0.022;
    cablePts.push(new THREE.Vector3(Math.cos(angle) * rad, y, Math.sin(angle) * rad));
  }
  cablePts.push(new THREE.Vector3(0.18, 0.02, -0.14));
  const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 64, 0.011, 7, false), cableMat);
  cableMesh.name = 'MicXLRCable';

  const baseMesh = new THREE.Mesh(mergeParts(castIron), castIronMat);
  baseMesh.name = 'MicStandBaseAndClip';
  const chromeMesh = new THREE.Mesh(mergeParts(chrome), chromeMat);
  chromeMesh.name = 'MicStandChrome';
  stand.add(baseMesh, chromeMesh, cableMesh);

  const clip = new THREE.Object3D();
  clip.name = 'MicClip';
  clip.position.copy(clipPos);
  clip.rotation.x = micPitch;
  stand.add(clip);

  // 6. The hand-held mic (axis +Y, grip at origin): tapered body widening toward the grille
  const mic = new THREE.Group();
  mic.name = 'Mic';
  const micChrome: MergePart[] = [];
  const micBody: MergePart[] = [];
  addPart(micBody, new THREE.CylinderGeometry(0.034, 0.022, 0.22, 16), 0, 0.03, 0);
  addPart(micChrome, new THREE.CylinderGeometry(0.022, 0.021, 0.05, 14), 0, -0.1, 0);
  addPart(micChrome, new THREE.TorusGeometry(0.05, 0.008, 10, 22), 0, 0.15, 0, Math.PI / 2);
  const bodyMesh = new THREE.Mesh(mergeParts(micBody), gunmetalMat);
  bodyMesh.name = 'MicBody';
  const micChromeMesh = new THREE.Mesh(mergeParts(micChrome), chromeMat);
  micChromeMesh.name = 'MicChrome';
  const grilleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.056, 18, 14), grilleMat);
  grilleMesh.position.set(0, CAPSULE_OFFSET, 0);
  grilleMesh.scale.set(0.96, 1.06, 0.96);
  grilleMesh.name = 'MicCapsuleGrille';
  const capsule = new THREE.Object3D();
  capsule.name = 'MicCapsule';
  capsule.position.set(0, CAPSULE_OFFSET, 0);
  const grip = new THREE.Object3D();
  grip.name = 'MicGrip';
  mic.add(bodyMesh, micChromeMesh, grilleMesh, capsule, grip);
  clip.add(mic);

  for (const root of [stand, mic]) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  const reach = clipPos.z + CAPSULE_OFFSET * MIC_DIR.z;
  return { stand, mic, reach };
}
