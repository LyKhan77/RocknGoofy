import * as THREE from 'three';
import {
  ART_PALETTE_TINTS,
  SKIN_PALETTE,
  type CharacterSpec,
} from './characterSpec';
import { buildDrumStickMesh } from '../instruments/drumKitBuilder';
import { buildGuitarMesh } from '../instruments/guitarBuilder';
import { DEFAULT_GUITAR_SPEC, type GuitarSpec } from '../instruments/guitarSpec';
import {
  buildAccessoryMesh,
  buildHairLowLod,
  buildHairMesh,
  createAnimeOutlineMesh,
  getFaceTexture,
  makeToonMaterial,
} from './wardrobe';
import { mergeParts, type MergePart } from '../render/utils';
import { buildGarments } from './garments/build';
import { createFabricMaterial } from './garments/fabricKit';
import { FABRIC_PRESETS } from './garments/fabricKit';
import type { LoftRing } from './body/loft';
import type { RigPivot } from './garments/types';
import { BODY_FRAMES, type BodyFrame } from './body/bodyFrame';
import { buildBodyGeometries, HAND_CENTER, HEAD_Y_FRAC, mirrorX, SHOULDER_Y_FRAC } from './body/bodyMesh';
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
/** Gap from the chest/belly surface to the instrument origin (clears the instrument back plate). */
const STRAP_GAP = 0.06;

/** Strap mount in torso space: centred like the 0.3.0 mount, pushed out by chest depth and belly. */
export function strapOffset(frame: BodyFrame): THREE.Vector3 {
  const width = frame.shoulderHalfW / 0.48;
  const height = frame.torsoLen / 0.84;
  return new THREE.Vector3(0.04 * width, 0.24 * height, frame.chest[1] + frame.belly + STRAP_GAP);
}

/**
 * Unified CharacterSpec -> articulated Hybrid character rig (spec §5.2–5.3).
 * Body = elliptical ring lofts from BodyFrame on the existing pivot hierarchy (no torso.scale);
 * garments are offset shells of the same rings, merged per (pivot, layer, material).
 * animation.ts drives the same pelvis / torso / head / arms[].sh,el / legs[].hip,knee groups.
 */
/** World-space mouth (front of the face) of a built rig; the head sphere sits 0.23 up the head pivot. */
export function mouthPoint(rig: CharacterRig, out = new THREE.Vector3()): THREE.Vector3 {
  return rig.head.localToWorld(out.set(0, 0.15, 0.22));
}

export function buildCharacterRig(spec: CharacterSpec, options: CharacterRigOptions = {}): CharacterRig {
  const seated = Boolean(options.seated || spec.role === 'drummer');
  const isHero = spec.role !== 'crowd';
  const lod: CharacterLod = options.lod ?? 'hero';
  const tier: GarmentMaterialTier = options.garmentTier ?? 'pbr';
  const base = BODY_FRAMES[spec.body];
  const frame: BodyFrame = seated ? { ...base, thighLen: SEATED_THIGH, shinLen: SEATED_SHIN } : base;
  const hipY = seated ? SEATED_HIP_Y + 0.14 : frame.hipY;
  const kneeDeckY = seated ? -(SEATED_HIP_Y - 0.02) : -(frame.shinLen + 0.14);
  const root = new THREE.Group();
  root.name = `char_${spec.role}_${spec.seed}`;

  const skinHex = SKIN_PALETTE[spec.skinTone % SKIN_PALETTE.length];
  const skinMat = makeToonMaterial(skinHex, skinHex, 0.16);
  const darkMat = makeToonMaterial(0x0e0a14);
  const chromeMat = makeToonMaterial(0xcfd8e3);

  const { pieces, coverage } = buildGarments(spec, { frame, lod, seated, hipY, kneeDeckY });
  const skin = buildBodyGeometries(frame, coverage, lod, hipY);

  // (pivot, layer, material) buckets → one merged mesh each, tagged for the clipping harness
  const pivots: Partial<Record<RigPivot, THREE.Object3D>> = {};
  interface Bucket { mat: THREE.Material; layer: number; geos: THREE.BufferGeometry[]; outline: THREE.BufferGeometry[]; shells: LoftRing[][]; drape: boolean; enclosesThighs: boolean }
  const buckets = new Map<THREE.Object3D, Map<string, Bucket>>();
  const bucket = (pivot: THREE.Object3D, layer: number, mat: THREE.Material): Bucket => {
    let m = buckets.get(pivot);
    if (!m) buckets.set(pivot, (m = new Map()));
    const key = `${layer}|${mat.uuid}`;
    let b = m.get(key);
    if (!b) m.set(key, (b = { mat, layer, geos: [], outline: [], shells: [], drape: false, enclosesThighs: false }));
    return b;
  };
  const addSkin = (pivot: THREE.Object3D, geo: THREE.BufferGeometry | undefined): void => {
    if (geo) bucket(pivot, 0, skinMat).geos.push(geo);
  };
  const emitGarmentMeshes = (): void => {
    for (const p of pieces) {
      const pivot = pivots[p.pivot];
      if (!pivot) continue;
      const pick = p.pick;
      const hex =
        p.paint === 'color' ? ART_PALETTE_TINTS[pick.color % ART_PALETTE_TINTS.length]
        : p.paint === 'accent' ? ART_PALETTE_TINTS[pick.accent % ART_PALETTE_TINTS.length]
        : (p.fixedHex ?? FABRIC_PRESETS[p.fabric].baseHex);
      const mat = p.paint === 'skin' ? skinMat : createFabricMaterial(p.fabric, hex, tier, p.paint === 'fixed' && p.fixedHex !== undefined);
      const b = bucket(pivot, p.layer, mat);
      b.geos.push(p.geo);
      if (p.rings) b.shells.push(p.rings);
      if (p.drape) b.drape = true;
      if (p.enclosesThighs) b.enclosesThighs = true;
      if (p.outline && isHero) b.outline.push(p.geo); // band members keep ink outlines on every tier
    }
    const ident = new THREE.Matrix4();
    for (const [pivot, m] of buckets) {
      for (const b of m.values()) {
        const merged = mergeParts(b.geos.map((geo) => ({ geo, matrix: ident })));
        const meshObj = new THREE.Mesh(merged, b.mat);
        meshObj.name = b.layer === 0 ? 'Skin' : `Garment_L${b.layer}`;
        meshObj.userData.layer = b.layer;
        if (b.shells.length) meshObj.userData.shells = b.shells;
        if (b.drape) meshObj.userData.drape = true;
        if (b.enclosesThighs) meshObj.userData.enclosesThighs = true;
        pivot.add(meshObj);
        if (b.outline.length) pivot.add(createAnimeOutlineMesh(mergeParts(b.outline.map((geo) => ({ geo, matrix: ident }))), 0.014));
      }
    }
  };

  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  root.add(pelvis);
  pivots.pelvis = pelvis;
  addSkin(pelvis, skin.pelvis);

  // Legs: hip + knee pivots (seated thighs ride a mount rotated to point forward)
  const hipW = frame.hips[0] * 0.56;
  const legs: LegJoint[] = [];
  for (const sx of [-1, 1]) {
    const side = sx < 0 ? 'R' : 'L';
    const hip = new THREE.Group();
    hip.position.set(sx * hipW, seated ? SEATED_HIP_Y : hipY - 0.04, seated ? 0.06 : 0);
    pelvis.add(hip);
    const thighMount = new THREE.Group();
    thighMount.name = 'ThighMount';
    if (seated) thighMount.rotation.x = -Math.PI / 2;
    hip.add(thighMount);
    const knee = new THREE.Group();
    knee.position.set(0, seated ? -0.02 : -frame.thighLen, seated ? frame.thighLen : 0);
    hip.add(knee);
    pivots[`hip${side}`] = thighMount;
    pivots[`knee${side}`] = knee;
    addSkin(thighMount, skin.thigh);
    addSkin(knee, skin.shin);
    addSkin(knee, skin.foot);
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
  pivots.torso = torso;
  addSkin(torso, skin.torso);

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
    new THREE.SphereGeometry(0.259, lod === 'hero' ? 14 : 8, lod === 'hero' ? 12 : 6, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.26, Math.PI * 0.5),
    faceMat,
  );
  facePatch.scale.set(1.04, 1.06, 1.02);
  facePatch.position.set(0, 0.23, 0);
  facePatch.name = 'FaceDecal';
  head.add(facePatch);

  const ears: MergePart[] = [];
  for (const sx of [-1, 1]) part(ears, new THREE.SphereGeometry(0.062, 7, 6), sx * 0.25, 0.21, -0.01);
  head.add(new THREE.Mesh(mergeParts(ears), skinMat));

  // crowd low LOD gets the hair cap; band members always keep their full hairstyle
  head.add(lod === 'low' && !isHero ? buildHairLowLod(spec.hair.style, spec.hair.color) : buildHairMesh(spec.hair.style, spec.hair.color, isHero));
  const acc = buildAccessoryMesh(spec.accessory, spec.top.accent);
  if (acc) head.add(acc);

  // Arms: shoulder + elbow pivots, mitten hands (thumb mirrored medially)
  const arms: ArmJoint[] = [];
  for (const sx of [-1, 1]) {
    const side = sx < 0 ? 'R' : 'L';
    const flip = (g: THREE.BufferGeometry | undefined): THREE.BufferGeometry | undefined => (g && sx > 0 ? mirrorX(g) : g);
    const sh = new THREE.Group();
    sh.position.set(sx * frame.shoulderHalfW, frame.torsoLen * SHOULDER_Y_FRAC, 0);
    torso.add(sh);
    const el = new THREE.Group();
    el.position.set(0, -frame.upperArmLen, 0);
    sh.add(el);
    pivots[`sh${side}`] = sh;
    pivots[`el${side}`] = el;
    addSkin(sh, flip(skin.upperArm));
    addSkin(el, flip(skin.foreArm));
    addSkin(el, flip(skin.hand)); // merged with the forearm skin: one draw call per arm
    const hand = new THREE.Object3D(); // palm-centre marker for instrument grip checks
    hand.name = 'Hand';
    hand.position.set(0, -HAND_CENTER, 0);
    el.add(hand);
    if (spec.role === 'drummer' && isHero) {
      const stick = buildDrumStickMesh();
      stick.rotation.x = 0.34; // rest: out of the fist, forward and a little down
      hand.add(stick);
    }
    arms.push({ sh, el });
  }
  emitGarmentMeshes();

  let strap: THREE.Group | null = null;
  let instrument: THREE.Group | null = null;
  if (options.attachInstrument && (spec.role === 'guitarist' || spec.role === 'bassist')) {
    const isBass = spec.role === 'bassist';
    const gSpec: GuitarSpec = options.guitar ?? {
      ...DEFAULT_GUITAR_SPEC,
      finish: { kind: 'solid', primary: isBass ? 4 : spec.top.color },
    };
    instrument = buildGuitarMesh(gSpec, 0.85, isBass);
    // Strap mount follows the body (chest depth + belly); the instrument itself keeps one real size
    strap = new THREE.Group();
    strap.name = 'Strap';
    strap.position.copy(strapOffset(frame));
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
