import * as THREE from 'three';
import { mergeParts, type MergePart } from '../render/utils';
import {
  createCymbalBrassMaterial,
  createDrumShellMaterial,
  createHardwareMaterial,
  createMapleWoodMaterial,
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

/** Revolved hammered cymbal profile with raised bell dome, curved bow, and tapered edge. */
function makeCymbalGeo(radius: number): THREE.BufferGeometry {
  const bellR = radius * 0.24;
  const bellH = radius * 0.11;
  const pts = [
    new THREE.Vector2(0.008, bellH + 0.006),
    new THREE.Vector2(bellR * 0.72, bellH + 0.005),
    new THREE.Vector2(bellR, bellH * 0.35),
    new THREE.Vector2(radius * 0.56, bellH * 0.14),
    new THREE.Vector2(radius * 0.85, 0.002),
    new THREE.Vector2(radius, -0.012),
    new THREE.Vector2(radius * 0.99, -0.017),
    new THREE.Vector2(radius * 0.56, bellH * 0.08),
    new THREE.Vector2(bellR, bellH * 0.26),
    new THREE.Vector2(0.008, bellH - 0.002),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

/** Add a chrome tripod stand base (center column + 3 braced legs + rubber feet) into merge lists. */
function addTripodBase(
  chrome: MergePart[],
  rubber: MergePart[],
  x: number,
  z: number,
  height: number,
  legSpread = 0.38,
): void {
  // Lower + upper telescoping vertical tubes + height clutch collar
  addPart(chrome, new THREE.CylinderGeometry(0.022, 0.024, height * 0.56, 10), x, height * 0.28 + 0.08, z);
  addPart(chrome, new THREE.CylinderGeometry(0.015, 0.017, height * 0.52, 10), x, height * 0.74, z);
  addPart(rubber, new THREE.CylinderGeometry(0.030, 0.030, 0.07, 10), x, height * 0.54, z);
  addPart(chrome, new THREE.CylinderGeometry(0.032, 0.032, 0.055, 10), x, 0.36, z);

  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 + 0.35;
    const fx = x + Math.cos(a) * legSpread;
    const fz = z + Math.sin(a) * legSpread;
    const dx = fx - x;
    const dz = fz - z;
    const legLen = Math.hypot(legSpread, 0.36);
    const tilt = Math.atan2(legSpread, 0.36);
    // Double-braced tripod leg
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-dx, 0.36, -dz).normalize(),
    );
    const e = new THREE.Euler().setFromQuaternion(q);
    addPart(chrome, new THREE.CylinderGeometry(0.012, 0.012, legLen, 7), (x + fx) * 0.5, 0.19, (z + fz) * 0.5, e.x, e.y, e.z);
    // Horizontal cross-strut brace
    const bx = x + dx * 0.58;
    const bz = z + dz * 0.58;
    addPart(
      chrome,
      new THREE.CylinderGeometry(0.008, 0.008, legSpread * 0.58, 6),
      (x + bx) * 0.5,
      0.13,
      (z + bz) * 0.5,
      0,
      -a,
      Math.PI / 2,
    );
    // Molded rubber foot cap
    addPart(rubber, new THREE.CylinderGeometry(0.022, 0.026, 0.045, 8), fx, 0.024, fz, 0, -a, tilt * 0.2);
  }
}

export type DrumTarget = 'hihat' | 'snare' | 'tom1' | 'tom2' | 'floorTom' | 'crashL' | 'crashR' | 'ride';

export interface DrumKitResult {
  group: THREE.Group;
  cymbals: THREE.Mesh[];
  /** Stick strike points on each playing surface (kit space, children of group named DrumTarget_<id>). */
  targets: Record<DrumTarget, THREE.Object3D>;
}

/** Drum stick length from the fist to the tip bead. */
export const STICK_LEN = 0.42;

/** One drum stick held at the origin and pointing down +Z; StickTip marks the bead. */
export function buildDrumStickMesh(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'DrumStick';
  const parts: MergePart[] = [];
  addPart(parts, new THREE.CylinderGeometry(0.009, 0.014, STICK_LEN + 0.06, 8), 0, 0, (STICK_LEN - 0.06) / 2, Math.PI / 2);
  addPart(parts, new THREE.SphereGeometry(0.013, 8, 6), 0, 0, STICK_LEN);
  const mesh = new THREE.Mesh(mergeParts(parts), new THREE.MeshStandardMaterial({ color: 0xd9b77c, roughness: 0.55 }));
  mesh.castShadow = true;
  g.add(mesh);
  const tip = new THREE.Object3D();
  tip.name = 'StickTip';
  tip.position.z = STICK_LEN;
  g.add(tip);
  return g;
}

/**
 * High-detail 5-piece rock stage drum kit modeled from refs/instruments/drum-kit.png.
 * Includes crimson clearcoat wood shells, chrome counterhoops, tension lugs & rods,
 * kick mic port, spurs, kick pedal, double tom mount, braced tripod boom stands,
 * and lathed hammered bronze/brass cymbals.
 */
export function buildDrumKitMesh(): DrumKitResult {
  const group = new THREE.Group();
  group.name = 'DrumKit';

  const shellMat = createDrumShellMaterial();
  const chromeMat = createHardwareMaterial('chrome');
  const brassMat = createCymbalBrassMaterial();
  const mapleMat = createMapleWoodMaterial();
  const batterHeadMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.56, metalness: 0.04 });
  const kickFrontMat = new THREE.MeshStandardMaterial({ color: 0x101116, roughness: 0.62, metalness: 0.08 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x121318, roughness: 0.85, metalness: 0.12 });

  const shells: MergePart[] = [];
  const batterHeads: MergePart[] = [];
  const kickHeads: MergePart[] = [];
  const woodHoops: MergePart[] = [];
  const chrome: MergePart[] = [];
  const rubber: MergePart[] = [];

  const unitShellGeo = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true);
  const unitHeadGeo = new THREE.CircleGeometry(0.99, 18);
  const lugGeo = new THREE.CapsuleGeometry(0.018, 0.045, 2, 5);

  const addDrum = (
    px: number,
    py: number,
    pz: number,
    r: number,
    h: number,
    rx: number,
    lugCount: number,
    isKick = false,
  ): void => {
    const drumM = new THREE.Matrix4().compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    const localPush = (list: MergePart[], geo: THREE.BufferGeometry, lx: number, ly: number, lz: number, lrx = 0, lry = 0, lrz = 0, sx = 1, sy = 1, sz = 1): void => {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(lrx, lry, lrz)),
        new THREE.Vector3(sx, sy, sz),
      );
      list.push({ geo, matrix: drumM.clone().multiply(m) });
    };

    // Cylindrical lacquered wood shell
    localPush(shells, unitShellGeo, 0, 0, 0, 0, 0, 0, r, h, r);

    // Top & bottom drum heads
    localPush(isKick ? kickHeads : batterHeads, unitHeadGeo, 0, h * 0.49, 0, -Math.PI / 2, 0, 0, r, r, r);
    localPush(batterHeads, unitHeadGeo, 0, -h * 0.49, 0, Math.PI / 2, 0, 0, r, r, r);

    // Top & bottom counterhoops (natural maple wood hoops on kick, chrome flanged hoops on toms/snare)
    const hoopTarget = isKick ? woodHoops : chrome;
    const hoopGeo = new THREE.TorusGeometry(r * 1.015, isKick ? 0.024 : 0.016, 6, 20);
    localPush(hoopTarget, hoopGeo, 0, h * 0.49, 0, Math.PI / 2);
    localPush(hoopTarget, hoopGeo, 0, -h * 0.49, 0, Math.PI / 2);

    // Radial chrome tension lugs & vertical tension rods around the shell
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      const lx = Math.cos(a) * (r + 0.018);
      const lz = Math.sin(a) * (r + 0.018);
      localPush(chrome, lugGeo, lx, h * 0.24, lz, 0, -a, 0);
      localPush(chrome, lugGeo, lx, -h * 0.24, lz, 0, -a, 0);
      // Full-length tension rod linking hoop claws through lugs
      localPush(chrome, new THREE.CylinderGeometry(0.0055, 0.0055, h * 0.96, 5), Math.cos(a) * (r + 0.028), 0, Math.sin(a) * (r + 0.028));
    }

    if (isKick) {
      // Off-center front bass mic port cutout ring (chrome rim + dark interior cavity)
      localPush(chrome, new THREE.TorusGeometry(r * 0.21, 0.012, 8, 20), r * 0.34, h * 0.498, r * 0.24, Math.PI / 2);
      localPush(rubber, new THREE.CircleGeometry(r * 0.20, 18), r * 0.34, h * 0.502, r * 0.24, -Math.PI / 2);
    }
  };

  // 1. Central Bass Kick Drum (rotated so resonant front head faces -Z/audience when mounted)
  addDrum(0, 0.66, 0.32, 0.62, 0.58, -Math.PI / 2, 10, true);
  // Dual angled kick drum chrome spurs + rubber feet
  for (const sx of [-1, 1]) {
    addPart(chrome, new THREE.CylinderGeometry(0.014, 0.012, 0.56, 8), sx * 0.64, 0.26, 0.14, 0.22, 0, sx * 0.34);
    addPart(rubber, new THREE.CylinderGeometry(0.022, 0.026, 0.045, 8), sx * 0.72, 0.024, 0.08);
  }
  // Rear Kick Pedal (drummer side +Z of kick)
  addPart(chrome, new THREE.BoxGeometry(0.14, 0.025, 0.36), 0, 0.02, 0.80);
  addPart(chrome, new THREE.BoxGeometry(0.10, 0.02, 0.28), 0, 0.09, 0.80, -0.32);
  addPart(chrome, new THREE.CylinderGeometry(0.009, 0.009, 0.36, 7), 0, 0.24, 0.66, -0.18);
  addPart(batterHeads, new THREE.CylinderGeometry(0.036, 0.036, 0.048, 10), 0, 0.40, 0.63, Math.PI / 2);

  // Double Tom Mounting Post + Twin L-Arms atop Kick Drum
  addPart(chrome, new THREE.CylinderGeometry(0.045, 0.052, 0.06, 12), 0, 1.29, 0.22);
  addPart(chrome, new THREE.CylinderGeometry(0.022, 0.022, 0.34, 10), 0, 1.44, 0.22);
  addPart(chrome, new THREE.BoxGeometry(0.14, 0.07, 0.08), 0, 1.54, 0.22);
  addPart(chrome, new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), -0.14, 1.38, -0.02, 0.72, 0, 0.55);
  addPart(chrome, new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8), 0.15, 1.38, -0.03, 0.72, 0, -0.55);

  // 2. Twin Rack Toms angled toward drummer
  addDrum(-0.27, 1.24, -0.26, 0.28, 0.28, 0.42, 6);
  addDrum(0.31, 1.25, -0.28, 0.31, 0.30, 0.42, 6);

  // 3. Snare Drum on chrome tripod basket stand
  addDrum(-0.50, 0.82, 0.05, 0.34, 0.19, 0.10, 8);
  addTripodBase(chrome, rubber, -0.50, 0.05, 0.64, 0.30);
  // Snare basket arms cradling shell
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 + 0.5;
    addPart(chrome, new THREE.CylinderGeometry(0.009, 0.009, 0.36, 6), -0.50 + Math.cos(a) * 0.16, 0.69, 0.05 + Math.sin(a) * 0.16, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }

  // 4. Floor Tom on 3 braced chrome legs with rubber tips
  addDrum(0.92, 0.68, -0.06, 0.40, 0.48, 0.05, 8);
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 + 0.2;
    const lx = 0.92 + Math.cos(a) * 0.43;
    const lz = -0.06 + Math.sin(a) * 0.43;
    addPart(chrome, new THREE.CylinderGeometry(0.011, 0.011, 0.68, 7), lx, 0.35, lz);
    addPart(rubber, new THREE.CylinderGeometry(0.020, 0.024, 0.04, 8), lx, 0.02, lz);
  }

  // 5. Hi-Hat Stand + Clutch + Footboard
  addTripodBase(chrome, rubber, -1.04, 0.05, 1.22, 0.34);
  addPart(chrome, new THREE.CylinderGeometry(0.007, 0.007, 0.46, 8), -1.04, 1.38, 0.05);
  addPart(chrome, new THREE.CylinderGeometry(0.024, 0.024, 0.06, 10), -1.04, 1.33, 0.05); // hi-hat clutch
  addPart(chrome, new THREE.BoxGeometry(0.11, 0.02, 0.28), -1.04, 0.08, 0.22, -0.28); // hi-hat pedal

  // 6. Three Boom Cymbal Stands (Left Crash, Right Crash, Right Ride) with boom arms & tilter joints
  const boomSpecs: { sx: number; sz: number; sh: number; cx: number; cy: number; cz: number; r: number; tilt: number }[] = [
    { sx: -1.16, sz: -0.58, sh: 1.46, cx: -1.08, cy: 1.78, cz: -0.66, r: 0.44, tilt: 0.18 },
    { sx: 1.22, sz: -0.56, sh: 1.54, cx: 1.12, cy: 1.86, cz: -0.64, r: 0.42, tilt: -0.16 },
    { sx: 1.34, sz: 0.04, sh: 1.28, cx: 1.24, cy: 1.50, cz: -0.04, r: 0.52, tilt: -0.11 },
  ];

  for (const b of boomSpecs) {
    addTripodBase(chrome, rubber, b.sx, b.sz, b.sh, 0.40);
    // Boom clamp knuckle
    addPart(chrome, new THREE.SphereGeometry(0.032, 10, 8), b.sx, b.sh, b.sz);
    // Angled boom arm from stand top toward cymbal center + counterweight tail
    const start = new THREE.Vector3(b.sx, b.sh, b.sz);
    const end = new THREE.Vector3(b.cx, b.cy - 0.04, b.cz);
    const dir = end.clone().sub(start);
    const len = dir.length() + 0.24;
    const mid = start.clone().lerp(end, 0.42);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    addPart(chrome, new THREE.CylinderGeometry(0.011, 0.011, len, 8), mid.x, mid.y, mid.z, e.x, e.y, e.z);
    // Tilter joint + wingnut above cymbal bell
    addPart(chrome, new THREE.CylinderGeometry(0.016, 0.016, 0.06, 8), b.cx, b.cy - 0.03, b.cz);
    addPart(chrome, new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), b.cx, b.cy + 0.045, b.cz);
  }

  // Merge static sub-meshes with semantic names for clean GLB inspection
  const addMerged = (name: string, parts: MergePart[], mat: THREE.Material): void => {
    const m = new THREE.Mesh(mergeParts(parts), mat);
    m.name = name;
    group.add(m);
  };
  addMerged('DrumShells', shells, shellMat);
  addMerged('DrumBatterHeads', batterHeads, batterHeadMat);
  addMerged('KickFrontHead', kickHeads, kickFrontMat);
  addMerged('KickWoodHoops', woodHoops, mapleMat);
  addMerged('DrumChromeHardware', chrome, chromeMat);
  addMerged('DrumRubberFeet', rubber, rubberMat);

  // 7. Individual animated hammered brass cymbals (hi-hat top/bottom + 2 crashes + ride)
  const cymbals: THREE.Mesh[] = [];
  const addCymbal = (name: string, px: number, py: number, pz: number, r: number, tilt: number, flip = false): void => {
    const c = new THREE.Mesh(makeCymbalGeo(r), brassMat);
    c.name = name;
    c.position.set(px, py, pz);
    c.rotation.z = tilt;
    if (flip) c.rotation.x = Math.PI;
    c.userData.tilt = tilt;
    group.add(c);
    cymbals.push(c);
  };

  addCymbal('HiHatTop', -1.04, 1.25, 0.05, 0.32, 0.04, false);
  addCymbal('HiHatBottom', -1.04, 1.21, 0.05, 0.32, 0.0, true);
  addCymbal('CrashLeft', boomSpecs[0].cx, boomSpecs[0].cy, boomSpecs[0].cz, boomSpecs[0].r, boomSpecs[0].tilt);
  addCymbal('CrashRight', boomSpecs[1].cx, boomSpecs[1].cy, boomSpecs[1].cz, boomSpecs[1].r, boomSpecs[1].tilt);
  addCymbal('RideCymbal', boomSpecs[2].cx, boomSpecs[2].cy, boomSpecs[2].cz, boomSpecs[2].r, boomSpecs[2].tilt);

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // 8. Strike points: on each head / bow, pulled toward the throne (kit faces the drummer along +Z)
  const throne = new THREE.Vector3(0, 0, 0.75);
  const targets = {} as Record<DrumTarget, THREE.Object3D>;
  const addTarget = (id: DrumTarget, x: number, y: number, z: number, reach: number): void => {
    const p = new THREE.Vector3(x, y, z);
    const toward = new THREE.Vector3(throne.x - x, 0, throne.z - z).normalize();
    const o = new THREE.Object3D();
    o.name = `DrumTarget_${id}`;
    o.position.copy(p.addScaledVector(toward, reach));
    group.add(o);
    targets[id] = o;
  };
  const drumTop = (id: DrumTarget, px: number, py: number, pz: number, r: number, h: number, rx: number): void =>
    addTarget(id, px, py + (h / 2) * Math.cos(rx), pz + (h / 2) * Math.sin(rx), r * 0.35);
  drumTop('snare', -0.5, 0.82, 0.05, 0.34, 0.19, 0.1);
  drumTop('tom1', -0.27, 1.24, -0.26, 0.28, 0.28, 0.42);
  drumTop('tom2', 0.31, 1.25, -0.28, 0.31, 0.3, 0.42);
  drumTop('floorTom', 0.92, 0.68, -0.06, 0.4, 0.48, 0.05);
  addTarget('hihat', -1.04, 1.26, 0.05, 0.32 * 0.6);
  addTarget('crashL', boomSpecs[0].cx, boomSpecs[0].cy + 0.01, boomSpecs[0].cz, boomSpecs[0].r * 0.6);
  addTarget('crashR', boomSpecs[1].cx, boomSpecs[1].cy + 0.01, boomSpecs[1].cz, boomSpecs[1].r * 0.6);
  addTarget('ride', boomSpecs[2].cx, boomSpecs[2].cy + 0.01, boomSpecs[2].cz, boomSpecs[2].r * 0.6);

  return { group, cymbals, targets };
}

export function buildStandaloneDrumKitMesh(): THREE.Group {
  const { group } = buildDrumKitMesh();
  group.rotation.y = Math.PI; // audience-facing front 3/4 default for GLB inspection
  return group;
}
