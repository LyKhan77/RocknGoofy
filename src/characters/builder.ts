import * as THREE from 'three';
import {
  ART_PALETTE_TINTS,
  BODY_PROPORTIONS,
  legacyOutfitOfTop,
  SKIN_PALETTE,
  type CharacterSpec,
} from './characterSpec';
import { buildGuitarMesh } from '../instruments/guitarBuilder';
import { DEFAULT_GUITAR_SPEC, type GuitarSpec } from '../instruments/guitarSpec';
import {
  buildAccessoryMesh,
  buildHairMesh,
  buildOutfitMeshes,
  createAnimeOutlineMesh,
  getFaceTexture,
  makeToonMaterial,
} from './wardrobe';
import { mergeParts, type MergePart } from '../render/utils';

export interface ArmJoint {
  sh: THREE.Group;
  el: THREE.Group;
}

export interface LegJoint {
  hip: THREE.Group;
  knee: THREE.Group;
}

export interface CharacterRig {
  spec: CharacterSpec;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: [ArmJoint, ArmJoint];
  legs: [LegJoint, LegJoint];
  /** Unscaled anchor holding the instrument so guitar/bass size stays constant across body types. */
  strap: THREE.Group | null;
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
 * Unified CharacterSpec -> articulated Anime Cel Three.js pivot rig builder (ADR-0003 & Slice 3).
 * Standing band characters have articulated hip + knee joints for explosive power-slides,
 * wide stances, jump-splits, and jump-kicks, plus clean inverted-hull manga ink outlines.
 */
export function buildCharacterRig(
  spec: CharacterSpec,
  options: { seated?: boolean; attachInstrument?: boolean; guitar?: GuitarSpec } = {},
): CharacterRig {
  const prop = BODY_PROPORTIONS[spec.body];
  const legacyOutfit = legacyOutfitOfTop(spec.top.id); // shortcut: old torso outfit until garment shells land (Task 8)
  const seated = Boolean(options.seated || spec.role === 'drummer');
  const isHero = spec.role !== 'crowd';
  const root = new THREE.Group();
  root.name = `char_${spec.role}_${spec.seed}`;

  const skinHex = SKIN_PALETTE[spec.skinTone % SKIN_PALETTE.length];
  const accentHex = ART_PALETTE_TINTS[spec.top.color % ART_PALETTE_TINTS.length];
  const skinMat = makeToonMaterial(skinHex, skinHex, 0.16);
  const pantsMat = makeToonMaterial(0x161124);
  const shoeMat = makeToonMaterial(0xf4efe6, 0xf4efe6, 0.10);
  const shoeTrimMat = makeToonMaterial(accentHex, accentHex, 0.22);
  const cuffMat = makeToonMaterial(0x3a4152);
  const darkMat = makeToonMaterial(0x0e0a14);
  const chromeMat = makeToonMaterial(0xcfd8e3);

  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  root.add(pelvis);

  const legH = 0.88 * prop.height;
  const hipW = 0.20 * prop.width;
  const hipY = seated ? 1.00 : 0.18 + legH;

  // Pelvis hip block
  const hipGeo = new THREE.BoxGeometry(0.62 * prop.width, 0.28, 0.38);
  const hipMesh = new THREE.Mesh(hipGeo, pantsMat);
  hipMesh.position.set(0, hipY, seated ? 0.04 : 0);
  hipMesh.name = 'Hips';
  pelvis.add(hipMesh);

  const legs: LegJoint[] = [];

  if (seated) {
    // Drum throne + articulated seated legs
    const stoolDark: MergePart[] = [];
    const stoolChrome: MergePart[] = [];
    part(stoolDark, new THREE.CylinderGeometry(0.36, 0.32, 0.14, 12), 0, 0.88, 0);
    part(stoolChrome, new THREE.CylinderGeometry(0.05, 0.05, 0.88, 8), 0, 0.44, 0);
    root.add(new THREE.Mesh(mergeParts(stoolDark), darkMat));
    root.add(new THREE.Mesh(mergeParts(stoolChrome), chromeMat));

    for (const sx of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(sx * hipW, 0.86, 0.06);
      pelvis.add(hip);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24 * prop.width, 0.24, 0.62), pantsMat);
      thigh.position.set(0, 0, 0.28);
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.02, 0.56);
      hip.add(knee);

      const shinParts: MergePart[] = [];
      const cuffParts: MergePart[] = [];
      const shoeParts: MergePart[] = [];
      const trimParts: MergePart[] = [];
      part(shinParts, new THREE.CylinderGeometry(0.13, 0.11, 0.66, 8), 0, -0.34, 0);
      part(cuffParts, new THREE.CylinderGeometry(0.145, 0.145, 0.10, 8), 0, -0.58, 0);
      part(shoeParts, new THREE.BoxGeometry(0.32, 0.22, 0.56), 0, -0.73, 0.16);
      part(trimParts, new THREE.BoxGeometry(0.34, 0.07, 0.58), 0, -0.80, 0.16);
      knee.add(
        new THREE.Mesh(mergeParts(shinParts), pantsMat),
        new THREE.Mesh(mergeParts(cuffParts), cuffMat),
        new THREE.Mesh(mergeParts(shoeParts), shoeMat),
        new THREE.Mesh(mergeParts(trimParts), shoeTrimMat),
      );
      legs.push({ hip, knee });
    }
  } else {
    // Articulated standing hip + knee joints for power-slides, wide stances, jump-splits & kicks
    const thighLen = legH * 0.52;
    const shinLen = legH * 0.48;
    for (const sx of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(sx * hipW, hipY - 0.04, 0);
      pelvis.add(hip);

      const thighGeo = new THREE.CylinderGeometry(0.155 * prop.width, 0.14 * prop.width, thighLen + 0.04, 8);
      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.set(0, -thighLen * 0.5, 0);
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -thighLen, 0);
      hip.add(knee);

      const shinParts: MergePart[] = [];
      const cuffParts: MergePart[] = [];
      const shoeParts: MergePart[] = [];
      const trimParts: MergePart[] = [];
      part(shinParts, new THREE.CylinderGeometry(0.14 * prop.width, 0.125 * prop.width, shinLen + 0.04, 8), 0, -shinLen * 0.5, 0);
      part(cuffParts, new THREE.CylinderGeometry(0.155 * prop.width, 0.155 * prop.width, 0.11, 8), 0, -shinLen + 0.09, 0);
      part(shoeParts, new THREE.BoxGeometry(0.34, 0.22, 0.58), 0, -shinLen - 0.03, 0.10);
      part(trimParts, new THREE.BoxGeometry(0.36, 0.08, 0.60), 0, -shinLen - 0.10, 0.10);
      knee.add(
        new THREE.Mesh(mergeParts(shinParts), pantsMat),
        new THREE.Mesh(mergeParts(cuffParts), cuffMat),
        new THREE.Mesh(mergeParts(shoeParts), shoeMat),
        new THREE.Mesh(mergeParts(trimParts), shoeTrimMat),
      );
      legs.push({ hip, knee });
    }
  }

  // Torso pivot
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, hipY + 0.08, 0);
  torso.scale.set(prop.width, prop.height, Math.max(0.85, prop.width * 0.92));
  pelvis.add(torso);

  const { baseMesh, accentMesh } = buildOutfitMeshes(legacyOutfit, spec.top.color);
  torso.add(baseMesh);
  if (isHero) torso.add(createAnimeOutlineMesh(baseMesh.geometry, 0.015));
  if (accentMesh) torso.add(accentMesh);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.16, 8), skinMat);
  neck.position.set(0, 0.84, 0);
  torso.add(neck);

  // Oversized Anime Head (~1/3.5 total height) compensated for torso non-uniform scale
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.90, 0);
  const headScale = 1.18 * prop.head;
  head.scale.set(headScale / prop.width, headScale / prop.height, headScale / Math.max(0.85, prop.width * 0.92));
  torso.add(head);

  const headGeo = new THREE.SphereGeometry(0.25, 16, 14);
  const headSphere = new THREE.Mesh(headGeo, skinMat);
  headSphere.scale.set(1.04, 1.06, 1.02);
  headSphere.position.set(0, 0.23, 0);
  headSphere.name = 'HeadSphere';
  head.add(headSphere);
  if (isHero) {
    const headOutline = createAnimeOutlineMesh(headGeo, 0.012);
    headOutline.scale.copy(headSphere.scale);
    headOutline.position.copy(headSphere.position);
    head.add(headOutline);
  }

  // Curved transparent Anime face decal hugging the front of the head sphere cleanly below the hairline
  const faceTex = getFaceTexture(spec.face);
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    transparent: true,
    depthWrite: false,
  });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.259, 14, 12, Math.PI * 0.25, Math.PI * 0.50, Math.PI * 0.26, Math.PI * 0.50),
    faceMat,
  );
  facePatch.scale.set(1.04, 1.06, 1.02);
  facePatch.position.set(0, 0.23, 0);
  facePatch.name = 'FaceDecal';
  head.add(facePatch);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.062, 7, 6);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(sx * 0.25, 0.21, -0.01);
    head.add(ear);
  }

  head.add(buildHairMesh(spec.hair.style, spec.hair.color, isHero));
  const acc = buildAccessoryMesh(spec.accessory, spec.top.color);
  if (acc) head.add(acc);

  // Arms with shoulder + elbow + oversized stylized hands
  const sleeveMat = makeToonMaterial(
    legacyOutfit === 'hawaiian' || legacyOutfit === 'hoodie' || legacyOutfit === 'dino'
      ? accentHex
      : 0x141020,
  );
  const arms: ArmJoint[] = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.48, 0.66, 0);
    torso.add(sh);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.42, 8), sleeveMat);
    upper.position.set(0, -0.21, 0);
    sh.add(upper);

    const el = new THREE.Group();
    el.position.set(0, -0.42, 0);
    sh.add(el);

    const fore: MergePart[] = [];
    part(fore, new THREE.CylinderGeometry(0.09, 0.085, 0.38, 8), 0, -0.19, 0);
    // Stylized cuff bracelet on hero band members
    if (isHero) {
      part(fore, new THREE.CylinderGeometry(0.105, 0.105, 0.07, 8), 0, -0.32, 0);
    }
    part(fore, new THREE.SphereGeometry(0.135, 9, 7), 0, -0.42, 0, 0, 0, 0, 1.1, 1.0, 1.15);
    el.add(new THREE.Mesh(mergeParts(fore), skinMat));
    arms.push({ sh, el });
  }

  let strap: THREE.Group | null = null;
  let instrument: THREE.Group | null = null;
  if (options.attachInstrument && (spec.role === 'guitarist' || spec.role === 'bassist')) {
    const isBass = spec.role === 'bassist';
    const gSpec: GuitarSpec = options.guitar ?? {
      ...DEFAULT_GUITAR_SPEC,
      finish: { kind: 'solid', primary: isBass ? 4 : spec.top.color },
    };
    // Cancel the torso's non-uniform body scale so the instrument keeps one real-world size
    strap = new THREE.Group();
    strap.name = 'Strap';
    strap.scale.set(1 / torso.scale.x, 1 / torso.scale.y, 1 / torso.scale.z);
    torso.add(strap);
    instrument = buildGuitarMesh(gSpec, 0.85, isBass);
    // Strap sits at the body-proportional mount point; the instrument pivots around it unscaled
    strap.position.copy(instrument.position);
    instrument.position.set(0, 0, 0);
    strap.add(instrument);
  }

  if (isHero) {
    root.traverse((child) => {
      if (child instanceof THREE.Mesh && child.name !== 'AnimeInkOutline' && child.name !== 'FaceDecal') {
        child.castShadow = true;
      }
    });
  }

  return {
    spec,
    root,
    pelvis,
    torso,
    head,
    arms: [arms[0], arms[1]],
    legs: [legs[0], legs[1]],
    strap,
    instrument,
    baseY: 0,
    speed: spec.role === 'guitarist' ? 3.2 : spec.role === 'bassist' ? 2.3 : 2.6,
    phase: (spec.seed % 1000) / 159,
  };
}
