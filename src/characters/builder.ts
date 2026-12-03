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
import { BODY_FRAMES, type BodyFrame } from './body/bodyFrame';
import { buildBodyGeometries, HEAD_Y_FRAC, mirrorX, NO_COVERAGE, SHOULDER_Y_FRAC, type BodyCoverage } from './body/bodyMesh';
import type { CharacterLod, GarmentMaterialTier } from './garments/types';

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

export interface CharacterRigOptions {
  seated?: boolean;
  attachInstrument?: boolean;
  guitar?: GuitarSpec;
  lod?: CharacterLod;
  garmentTier?: GarmentMaterialTier;
}

/** Drum-throne pose keeps the old fixed seat geometry so the kit lines up for every body type. */
const SEATED_HIP_Y = 0.86;
const SEATED_THIGH = 0.56;
const SEATED_SHIN = 0.66;
/** Instrument sits a little proud of the torso so fret/strum hands meet it (grid-searched with ARM_POSE_OFFSET). */
const STRAP_FORWARD = 0.1;

/** Legacy torso outfit boxes were authored in torso-scaled space; until garment shells land they keep that scale. */
// shortcut: interim coverage + materials for the v1 torso outfit; replaced by buildGarments in Task 8.
const LEGACY_COVERAGE: BodyCoverage = { ...NO_COVERAGE, torso: [0, 0.86], upperArm: [0, 0.55] };

/**
 * Unified CharacterSpec -> articulated Hybrid character rig (spec §5.2).
 * Body = elliptical ring lofts from BodyFrame on the existing pivot hierarchy (no torso.scale),
 * so animation.ts drives the same pelvis / torso / head / arms[].sh,el / legs[].hip,knee groups.
 */
export function buildCharacterRig(spec: CharacterSpec, options: CharacterRigOptions = {}): CharacterRig {
  const prop = BODY_PROPORTIONS[spec.body];
  const legacyOutfit = legacyOutfitOfTop(spec.top.id); // shortcut: old torso outfit until garment shells land (Task 8)
  const seated = Boolean(options.seated || spec.role === 'drummer');
  const isHero = spec.role !== 'crowd';
  const lod: CharacterLod = options.lod ?? 'hero';
  const base = BODY_FRAMES[spec.body];
  const frame: BodyFrame = seated ? { ...base, thighLen: SEATED_THIGH, shinLen: SEATED_SHIN } : base;
  const hipY = seated ? SEATED_HIP_Y + 0.14 : frame.hipY;
  const root = new THREE.Group();
  root.name = `char_${spec.role}_${spec.seed}`;

  const skinHex = SKIN_PALETTE[spec.skinTone % SKIN_PALETTE.length];
  const accentHex = ART_PALETTE_TINTS[spec.top.color % ART_PALETTE_TINTS.length];
  const skinMat = makeToonMaterial(skinHex, skinHex, 0.16);
  const pantsMat = makeToonMaterial(0x161124);
  const shoeMat = makeToonMaterial(0xf4efe6, 0xf4efe6, 0.1);
  const darkMat = makeToonMaterial(0x0e0a14);
  const chromeMat = makeToonMaterial(0xcfd8e3);
  const sleeveMat = makeToonMaterial(
    legacyOutfit === 'hawaiian' || legacyOutfit === 'hoodie' || legacyOutfit === 'dino' ? accentHex : 0x141020,
  );

  const skin = buildBodyGeometries(frame, NO_COVERAGE, lod, hipY);
  const covered = buildBodyGeometries(frame, LEGACY_COVERAGE, lod, hipY);
  const sleeveGeo = buildBodyGeometries(frame, { ...NO_COVERAGE, upperArm: [0.55, 1] }, lod, hipY).upperArm?.scale(1.08, 1, 1.08);
  const mesh = (geo: THREE.BufferGeometry | undefined, mat: THREE.Material, name: string): THREE.Mesh | null => {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    return m;
  };
  const addAll = (parent: THREE.Object3D, ...ms: (THREE.Mesh | null)[]): void => {
    for (const m of ms) if (m) parent.add(m);
  };

  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  root.add(pelvis);
  addAll(pelvis, mesh(skin.pelvis, pantsMat, 'Hips'));

  // Legs: hip + knee pivots
  const hipW = frame.hips[0] * 0.56;
  const legs: LegJoint[] = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * hipW, seated ? SEATED_HIP_Y : hipY - 0.04, seated ? 0.06 : 0);
    pelvis.add(hip);
    const knee = new THREE.Group();
    hip.add(knee);
    const thigh = skin.thigh?.clone();
    if (thigh && seated) thigh.rotateX(-Math.PI / 2); // seated thigh runs forward along +Z
    knee.position.set(0, seated ? -0.02 : -frame.thighLen, seated ? frame.thighLen : 0);
    addAll(hip, mesh(thigh, pantsMat, 'Thigh'));
    addAll(
      knee,
      mesh(skin.shin, pantsMat, 'Shin'),
      mesh(skin.foot, shoeMat, 'Foot'),
    );
    legs.push({ hip, knee });
  }

  if (seated) {
    const stoolDark: MergePart[] = [];
    const stoolChrome: MergePart[] = [];
    part(stoolDark, new THREE.CylinderGeometry(0.36, 0.32, 0.14, 12), 0, 0.88, 0);
    part(stoolChrome, new THREE.CylinderGeometry(0.05, 0.05, 0.88, 8), 0, 0.44, 0);
    root.add(new THREE.Mesh(mergeParts(stoolDark), darkMat));
    root.add(new THREE.Mesh(mergeParts(stoolChrome), chromeMat));
  }

  // Torso pivot — identity scale; dimensions come from the frame
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, hipY + 0.08, 0);
  pelvis.add(torso);
  addAll(torso, mesh(covered.torso, skinMat, 'Neck'));

  const outfit = new THREE.Group();
  outfit.name = 'LegacyOutfit';
  outfit.scale.set(prop.width, prop.height, Math.max(0.85, prop.width * 0.92));
  torso.add(outfit);
  const { baseMesh, accentMesh } = buildOutfitMeshes(legacyOutfit, spec.top.color);
  outfit.add(baseMesh);
  if (isHero) outfit.add(createAnimeOutlineMesh(baseMesh.geometry, 0.015));
  if (accentMesh) outfit.add(accentMesh);

  // Oversized anime head (~1/3.5 total height), uniform scale
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, frame.neckY * HEAD_Y_FRAC, 0);
  head.scale.setScalar(frame.headScale);
  torso.add(head);

  const headGeo = new THREE.SphereGeometry(0.25, lod === 'hero' ? 16 : 10, lod === 'hero' ? 14 : 8);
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

  // Curved transparent anime face decal hugging the front of the head sphere below the hairline
  const faceMat = new THREE.MeshBasicMaterial({ map: getFaceTexture(spec.face), transparent: true, depthWrite: false });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.259, 14, 12, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.26, Math.PI * 0.5),
    faceMat,
  );
  facePatch.scale.set(1.04, 1.06, 1.02);
  facePatch.position.set(0, 0.23, 0);
  facePatch.name = 'FaceDecal';
  head.add(facePatch);

  const ears: MergePart[] = [];
  for (const sx of [-1, 1]) part(ears, new THREE.SphereGeometry(0.062, 7, 6), sx * 0.25, 0.21, -0.01);
  head.add(new THREE.Mesh(mergeParts(ears), skinMat));

  head.add(buildHairMesh(spec.hair.style, spec.hair.color, isHero));
  const acc = buildAccessoryMesh(spec.accessory, spec.top.color);
  if (acc) head.add(acc);

  // Arms: shoulder + elbow pivots, mitten hands (thumb mirrored medially)
  const arms: ArmJoint[] = [];
  for (const sx of [-1, 1]) {
    const flip = (g: THREE.BufferGeometry | undefined): THREE.BufferGeometry | undefined => (g && sx > 0 ? mirrorX(g) : g);
    const sh = new THREE.Group();
    sh.position.set(sx * frame.shoulderHalfW, frame.torsoLen * SHOULDER_Y_FRAC, 0);
    torso.add(sh);
    const el = new THREE.Group();
    el.position.set(0, -frame.upperArmLen, 0);
    sh.add(el);
    addAll(sh, mesh(flip(sleeveGeo), sleeveMat, 'Sleeve'), mesh(flip(covered.upperArm), skinMat, 'UpperArm'));
    addAll(el, mesh(flip(skin.foreArm), skinMat, 'ForeArm'), mesh(flip(skin.hand), skinMat, 'Hand'));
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
    instrument = buildGuitarMesh(gSpec, 0.85, isBass);
    // Strap mount follows the body (old torso-scaled mount point); the instrument itself keeps one real size
    strap = new THREE.Group();
    strap.name = 'Strap';
    strap.position.set(
      instrument.position.x * prop.width,
      instrument.position.y * prop.height,
      instrument.position.z * Math.max(0.85, prop.width * 0.92) + STRAP_FORWARD,
    );
    instrument.position.set(0, 0, 0);
    strap.add(instrument);
    torso.add(strap);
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
