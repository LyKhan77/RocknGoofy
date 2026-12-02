import * as THREE from 'three';
import { ART_PALETTE_TINTS } from '../characters/characterSpec';
import { mergeParts, type MergePart } from '../render/utils';
import type { GuitarSpec } from './guitarSpec';
import {
  createGuitarFinishMaterial,
  createHardwareMaterial,
  createPickguardMaterial,
} from './materialKit';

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

/**
 * Runtime procedural GuitarSpec mesh builder (Art Bible §5).
 * Always scaled to ~1.3x player torso height regardless of body type.
 */
export function buildGuitarMesh(
  spec: GuitarSpec,
  torsoHeight: number,
  isBass = false,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(0.04, 0.24, 0.34);
  grp.rotation.set(0.14, -0.18, isBass ? 0.52 : 0.44);

  const bodyMat = createGuitarFinishMaterial(
    spec.finish.kind,
    spec.finish.primary,
    spec.finish.secondary,
  );
  const hwMat = createHardwareMaterial(spec.hardware);
  const pgMat = createPickguardMaterial(spec.pickguard);
  const neckMat = new THREE.MeshStandardMaterial({ color: 0x16101c, roughness: 0.65, metalness: 0.15 });
  const strapHex = ART_PALETTE_TINTS[spec.strapColor % ART_PALETTE_TINTS.length];
  const strapMat = new THREE.MeshStandardMaterial({ color: strapHex, roughness: 0.85, metalness: 0.05 });

  const body: MergePart[] = [];
  const guard: MergePart[] = [];
  const neck: MergePart[] = [];
  const hw: MergePart[] = [];
  const strap: MergePart[] = [];

  const disc = new THREE.CylinderGeometry(1, 1, 0.11, 14);
  if (spec.body === 'double-cut') {
    part(body, disc, 0, -0.20, 0, Math.PI / 2, 0, 0, 0.36, 1, 0.36);
    part(body, disc, 0, 0.18, 0, Math.PI / 2, 0, 0, 0.28, 1, 0.28);
    part(body, new THREE.BoxGeometry(0.48, 0.38, 0.11), 0, 0, 0);
    // Double cut horns
    part(body, new THREE.BoxGeometry(0.14, 0.28, 0.11), -0.24, 0.32, 0, 0, 0, 0.28);
    part(body, new THREE.BoxGeometry(0.13, 0.24, 0.11), 0.23, 0.28, 0, 0, 0, -0.26);
    part(guard, new THREE.BoxGeometry(0.32, 0.36, 0.03), 0.04, 0.04, 0.06);
  } else if (spec.body === 'single-cut') {
    // Thick chunky single-cutaway silhouette
    part(body, disc, 0, -0.20, 0, Math.PI / 2, 0, 0, 0.38, 1, 0.38);
    part(body, disc, -0.02, 0.18, 0, Math.PI / 2, 0, 0, 0.31, 1, 0.31);
    part(body, new THREE.BoxGeometry(0.56, 0.42, 0.13), 0, -0.02, 0);
    part(body, new THREE.BoxGeometry(0.16, 0.26, 0.13), 0.24, 0.28, 0, 0, 0, -0.20);
    part(guard, new THREE.BoxGeometry(0.24, 0.38, 0.03), 0.14, 0.02, 0.075);
  } else if (spec.body === 'v-body') {
    // Aggressive flying V silhouette
    part(body, new THREE.BoxGeometry(0.24, 0.96, 0.11), -0.26, -0.14, 0, 0, 0, -0.44);
    part(body, new THREE.BoxGeometry(0.24, 0.96, 0.11), 0.26, -0.14, 0, 0, 0, 0.44);
    part(body, new THREE.BoxGeometry(0.46, 0.36, 0.11), 0, 0.12, 0);
    part(guard, new THREE.BoxGeometry(0.30, 0.30, 0.03), 0, 0.08, 0.062, 0, 0, Math.PI / 4);
  } else {
    // zap: novelty lightning-bolt body!
    part(body, new THREE.BoxGeometry(0.42, 0.56, 0.12), -0.08, 0.18, 0, 0, 0, -0.34);
    part(body, new THREE.BoxGeometry(0.44, 0.62, 0.12), 0.10, -0.22, 0, 0, 0, -0.34);
    part(body, new THREE.BoxGeometry(0.52, 0.22, 0.12), 0.02, 0.0, 0);
    part(guard, new THREE.BoxGeometry(0.22, 0.44, 0.03), 0.02, 0.02, 0.068, 0, 0, -0.34);
  }

  // Neck + chunky oversized headstock
  const neckLen = isBass ? 1.28 : 1.08;
  part(neck, new THREE.BoxGeometry(0.10, neckLen, 0.06), 0, 0.26 + neckLen * 0.5, 0.02);
  part(body, new THREE.BoxGeometry(0.24, 0.32, 0.06), 0.04, 0.28 + neckLen + 0.13, 0.02, 0, 0, -0.14);

  // Pickups, bridge, knobs, tuning pegs
  part(hw, new THREE.BoxGeometry(0.28, 0.08, 0.13), 0, -0.08, 0.06);
  part(hw, new THREE.BoxGeometry(0.24, 0.08, 0.06), 0, 0.08, 0.07);
  part(hw, new THREE.BoxGeometry(0.24, 0.08, 0.06), 0, 0.22, 0.07);
  for (let k = 0; k < 3; k++) {
    part(hw, new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), 0.16 + k * 0.04, -0.22 + k * 0.08, 0.07, Math.PI / 2, 0, 0);
  }
  for (let t = 0; t < 4; t++) {
    part(hw, new THREE.CylinderGeometry(0.022, 0.022, 0.08, 6), -0.10, 0.28 + neckLen + t * 0.065, 0.02, 0, 0, Math.PI / 2);
  }

  // Strap anchor ribbon
  part(strap, new THREE.BoxGeometry(0.09, 0.88, 0.03), -0.16, 0.34, -0.07, 0, 0, -0.32);

  grp.add(new THREE.Mesh(mergeParts(body), bodyMat));
  if (pgMat && guard.length) grp.add(new THREE.Mesh(mergeParts(guard), pgMat));
  grp.add(new THREE.Mesh(mergeParts(neck), neckMat));
  grp.add(new THREE.Mesh(mergeParts(hw), hwMat));
  grp.add(new THREE.Mesh(mergeParts(strap), strapMat));

  const scale = (torsoHeight * 1.32) / 0.85;
  grp.scale.setScalar(scale);
  return grp;
}
