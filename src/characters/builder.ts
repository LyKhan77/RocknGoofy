import * as THREE from 'three';
import {
  ART_PALETTE_TINTS,
  BODY_PROPORTIONS,
  SKIN_PALETTE,
  type CharacterSpec,
} from './characterSpec';
import {
  buildAccessoryMesh,
  buildHairMesh,
  buildOutfitMeshes,
  getFaceTexture,
  makeToonMaterial,
} from './wardrobe';
import { mergeParts, type MergePart } from '../render/utils';

export interface ArmJoint {
  sh: THREE.Group;
  el: THREE.Group;
}

export interface CharacterRig {
  spec: CharacterSpec;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: [ArmJoint, ArmJoint];
  instrument: THREE.Group | null;
  baseY: number;
  speed: number;
  phase: number;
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

/**
 * Build an oversized stylized guitar or bass (~1.3x torso height per Art Bible §3).
 */
function buildSlungInstrument(
  isBass: boolean,
  tintIndex: number,
  torsoHeight: number,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(0.04, 0.24, 0.34);
  grp.rotation.set(0.14, -0.18, isBass ? 0.52 : 0.44);

  const primary = isBass ? 0x19e3ff : ART_PALETTE_TINTS[tintIndex % ART_PALETTE_TINTS.length];
  const bodyMat = makeToonMaterial(primary, primary, 0.18);
  const darkMat = makeToonMaterial(0x0e0a14);
  const paperMat = makeToonMaterial(0xf4efe6);
  const chromeMat = makeToonMaterial(0xcfd8e3);

  const scale = (torsoHeight * 1.32) / 0.85;
  const body: MergePart[] = [];
  const guard: MergePart[] = [];
  const neck: MergePart[] = [];
  const hw: MergePart[] = [];

  const disc = new THREE.CylinderGeometry(1, 1, 0.11, 12);
  part(body, disc, 0, -0.18, 0, Math.PI / 2, 0, 0, 0.34, 1, 0.34);
  part(body, disc, 0, 0.18, 0, Math.PI / 2, 0, 0, 0.27, 1, 0.27);
  part(body, new THREE.BoxGeometry(0.48, 0.38, 0.11), 0, 0, 0);
  // Stylized off-white pickguard
  part(guard, new THREE.BoxGeometry(0.32, 0.34, 0.03), 0.05, 0.04, 0.06);

  const neckLen = isBass ? 1.28 : 1.08;
  part(neck, new THREE.BoxGeometry(0.10, neckLen, 0.06), 0, 0.26 + neckLen * 0.5, 0.02);
  // Chunky oversized headstock
  part(body, new THREE.BoxGeometry(0.22, 0.30, 0.06), 0.03, 0.28 + neckLen + 0.12, 0.02, 0, 0, -0.12);
  part(hw, new THREE.BoxGeometry(0.28, 0.07, 0.13), 0, -0.06, 0.06);

  grp.add(new THREE.Mesh(mergeParts(body), bodyMat));
  grp.add(new THREE.Mesh(mergeParts(guard), paperMat));
  grp.add(new THREE.Mesh(mergeParts(neck), darkMat));
  grp.add(new THREE.Mesh(mergeParts(hw), chromeMat));
  grp.scale.setScalar(scale);
  return grp;
}

/**
 * Unified CharacterSpec -> Three.js pivot rig builder (ADR-0003 & Art Bible §3-4).
 * Used for Guitarist (Kiki Voltage), NPC band members, and Crowd Tier A.
 */
export function buildCharacterRig(
  spec: CharacterSpec,
  options: { seated?: boolean; attachInstrument?: boolean } = {},
): CharacterRig {
  const prop = BODY_PROPORTIONS[spec.body];
  const seated = Boolean(options.seated || spec.role === 'drummer');
  const root = new THREE.Group();
  root.name = `char_${spec.role}_${spec.seed}`;

  const skinHex = SKIN_PALETTE[spec.skinTone % SKIN_PALETTE.length];
  const accentHex = ART_PALETTE_TINTS[spec.outfit.tint % ART_PALETTE_TINTS.length];
  const skinMat = makeToonMaterial(skinHex, skinHex, 0.20);
  const pantsMat = makeToonMaterial(0x161124);
  const shoeMat = makeToonMaterial(0xf4efe6, 0xf4efe6, 0.12);
  const shoeTrimMat = makeToonMaterial(accentHex, accentHex, 0.18);
  const cuffMat = makeToonMaterial(0x3a4152);
  const darkMat = makeToonMaterial(0x0e0a14);
  const chromeMat = makeToonMaterial(0xcfd8e3);

  const pelvis = new THREE.Group();
  root.add(pelvis);

  // Legs + rolled jean cuffs + chunky caricature sneakers (matching kiki-turnaround-v1.png)
  const pants: MergePart[] = [];
  const cuffs: MergePart[] = [];
  const shoes: MergePart[] = [];
  const shoeTrim: MergePart[] = [];
  const stoolDark: MergePart[] = [];
  const stoolChrome: MergePart[] = [];

  const legH = 0.88 * prop.height;
  const hipW = 0.20 * prop.width;

  if (seated) {
    part(stoolDark, new THREE.CylinderGeometry(0.36, 0.32, 0.14, 10), 0, 0.88, 0);
    part(stoolChrome, new THREE.CylinderGeometry(0.05, 0.05, 0.88, 6), 0, 0.44, 0);
    for (const sx of [-1, 1]) {
      part(pants, new THREE.BoxGeometry(0.24 * prop.width, 0.24, 0.68), sx * hipW, 0.84, 0.32);
      part(pants, new THREE.CylinderGeometry(0.13, 0.11, 0.68, 6), sx * hipW, 0.38, 0.64);
      part(cuffs, new THREE.CylinderGeometry(0.145, 0.145, 0.10, 7), sx * hipW, 0.25, 0.64);
      part(shoes, new THREE.BoxGeometry(0.32, 0.22, 0.56), sx * hipW, 0.11, 0.80);
      part(shoeTrim, new THREE.BoxGeometry(0.34, 0.07, 0.58), sx * hipW, 0.04, 0.80);
    }
  } else {
    for (const sx of [-1, 1]) {
      part(
        pants,
        new THREE.CylinderGeometry(0.15 * prop.width, 0.13 * prop.width, legH, 7),
        sx * hipW,
        0.18 + legH * 0.5,
        0,
      );
      part(cuffs, new THREE.CylinderGeometry(0.155 * prop.width, 0.155 * prop.width, 0.11, 7), sx * hipW, 0.25, 0);
      part(shoes, new THREE.BoxGeometry(0.34, 0.22, 0.58), sx * hipW, 0.11, 0.10);
      part(shoeTrim, new THREE.BoxGeometry(0.36, 0.08, 0.60), sx * hipW, 0.04, 0.10);
    }
  }

  const hipY = seated ? 1.00 : 0.18 + legH;
  part(pants, new THREE.BoxGeometry(0.62 * prop.width, 0.28, 0.38), 0, hipY, seated ? 0.04 : 0);

  if (stoolDark.length) root.add(new THREE.Mesh(mergeParts(stoolDark), darkMat));
  if (stoolChrome.length) root.add(new THREE.Mesh(mergeParts(stoolChrome), chromeMat));
  pelvis.add(new THREE.Mesh(mergeParts(pants), pantsMat));
  pelvis.add(new THREE.Mesh(mergeParts(cuffs), cuffMat));
  pelvis.add(new THREE.Mesh(mergeParts(shoes), shoeMat));
  pelvis.add(new THREE.Mesh(mergeParts(shoeTrim), shoeTrimMat));

  // Torso pivot
  const torso = new THREE.Group();
  torso.position.set(0, hipY + 0.08, 0);
  torso.scale.set(prop.width, prop.height, Math.max(0.85, prop.width * 0.92));
  pelvis.add(torso);

  const { baseMesh, accentMesh } = buildOutfitMeshes(spec.outfit.id, spec.outfit.tint);
  torso.add(baseMesh);
  if (accentMesh) torso.add(accentMesh);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.16, 7), skinMat);
  neck.position.set(0, 0.84, 0);
  torso.add(neck);

  // Oversized caricature head (~1/3.5 total height) compensated for torso non-uniform scale
  const head = new THREE.Group();
  head.position.set(0, 0.90, 0);
  const headScale = 1.18 * prop.head;
  head.scale.set(headScale / prop.width, headScale / prop.height, headScale / Math.max(0.85, prop.width * 0.92));
  torso.add(head);

  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 14, 12),
    skinMat,
  );
  headSphere.scale.set(1.04, 1.06, 1.02);
  headSphere.position.set(0, 0.23, 0);
  head.add(headSphere);

  // Curved transparent face decal hugging the front of the rounded head sphere
  const faceMat = new THREE.MeshBasicMaterial({
    map: getFaceTexture(spec.face),
    transparent: true,
    depthWrite: false,
  });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.258, 12, 10, Math.PI * 0.26, Math.PI * 0.48, Math.PI * 0.24, Math.PI * 0.50),
    faceMat,
  );
  facePatch.scale.set(1.04, 1.06, 1.02);
  facePatch.position.set(0, 0.23, 0);
  head.add(facePatch);

  // Chunky ears
  const earGeo = new THREE.SphereGeometry(0.065, 6, 5);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(sx * 0.25, 0.21, -0.01);
    head.add(ear);
  }

  head.add(buildHairMesh(spec.hair.style, spec.hair.color));
  const acc = buildAccessoryMesh(spec.accessory, spec.outfit.tint);
  if (acc) head.add(acc);

  // Arms with big chunky hands
  const sleeveMat = makeToonMaterial(
    spec.outfit.id === 'hawaiian' || spec.outfit.id === 'hoodie' || spec.outfit.id === 'dino'
      ? accentHex
      : 0x141020,
  );
  const arms: ArmJoint[] = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.48, 0.66, 0);
    torso.add(sh);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.42, 7), sleeveMat);
    upper.position.set(0, -0.21, 0);
    sh.add(upper);

    const el = new THREE.Group();
    el.position.set(0, -0.42, 0);
    sh.add(el);

    const fore: MergePart[] = [];
    part(fore, new THREE.CylinderGeometry(0.09, 0.085, 0.38, 7), 0, -0.19, 0);
    // Oversized chunky hand
    part(fore, new THREE.SphereGeometry(0.135, 8, 6), 0, -0.42, 0, 0, 0, 0, 1.1, 1.0, 1.15);
    el.add(new THREE.Mesh(mergeParts(fore), skinMat));
    arms.push({ sh, el });
  }

  let instrument: THREE.Group | null = null;
  if (options.attachInstrument && (spec.role === 'guitarist' || spec.role === 'bassist')) {
    instrument = buildSlungInstrument(spec.role === 'bassist', spec.outfit.tint, 0.85 * prop.height);
    torso.add(instrument);
  }

  return {
    spec,
    root,
    pelvis,
    torso,
    head,
    arms: [arms[0], arms[1]],
    instrument,
    baseY: 0,
    speed: spec.role === 'guitarist' ? 3.2 : spec.role === 'bassist' ? 2.3 : 2.6,
    phase: (spec.seed % 1000) / 159,
  };
}
