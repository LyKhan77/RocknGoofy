import * as THREE from 'three';
import { mergeParts, type MergePart } from '../render/utils';
import type { PropKind } from './venueSpec';

// Shared materials: festival grounds props are dark silhouettes with static emissive accents (no lights, no flashing).
const std = (color: number, roughness = 0.8, metalness = 0.1): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const glow = (color: number, intensity: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.5 });

const M = {
  dark: std(0x15121d, 0.75, 0.25),
  body: std(0x22202c, 0.6, 0.3),
  steel: std(0x6c7a90, 0.35, 0.8),
  scrim: new THREE.MeshStandardMaterial({ color: 0x0c0b12, roughness: 0.95, side: THREE.DoubleSide }),
  canvas: new THREE.MeshStandardMaterial({ color: 0x8e8578, roughness: 0.9, side: THREE.DoubleSide }),
  tyre: std(0x07070a, 0.9, 0),
  glass: std(0x0a1018, 0.2, 0.6),
  warning: std(0xc9a227, 0.6, 0.1),
  bulb: glow(0xffd28a, 1.8),
  warm: glow(0xffb35c, 1.2),
  magenta: glow(0xff2e93, 1.4),
  cyan: glow(0x19e3ff, 1.2),
  volt: glow(0xffe600, 1.5),
  orange: glow(0xff5212, 1.3),
  sky: glow(0x3ad7ff, 1.3),
  dimCyan: glow(0x19e3ff, 0.35),
};

/**
 * Hero GLB material names (scripts/blender) mapped onto this palette, so GLB and procedural grounds props
 * share materials and merge into the same field-wide batches.
 */
export const GROUNDS_MATERIALS: Readonly<Record<string, THREE.Material>> = {
  steel: M.steel,
  dark: M.dark,
  metal: M.dark,
  body: M.body,
  'knob-body': M.tyre,
  canvas: M.canvas,
  glass: M.glass,
  'glow-cyan': M.cyan,
  'glow-magenta': M.magenta,
  'glow-siren': M.magenta,
  'glow-warm': M.warm,
  'glow-volt': M.volt,
  'glow-blaze': M.sky,
  'glow-quake': M.orange,
};

type Part = THREE.Mesh;
const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): Part => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
};
const cyl = (m: THREE.Material, r: number, h: number, x: number, y: number, z: number, seg = 8): Part => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  mesh.position.set(x, y, z);
  return mesh;
};
const wheel = (x: number, z: number, r = 0.45): Part => {
  const w = cyl(M.tyre, r, 0.3, x, r, z, 10);
  w.rotation.z = Math.PI / 2;
  return w;
};

function foodTruck(): Part[] {
  // length along X, service window on the +Z side
  return [
    box(M.body, 5.0, 2.4, 2.4, -0.8, 1.75, 0),
    box(M.body, 1.8, 1.9, 2.3, 2.6, 1.5, 0),
    box(M.glass, 0.1, 0.8, 2.0, 3.5, 1.9, 0),
    box(M.warm, 3.2, 1.0, 0.06, -0.8, 2.0, 1.23),
    box(M.magenta, 3.4, 0.5, 0.08, -0.8, 3.15, 1.24),
    box(M.canvas, 3.6, 0.06, 1.2, -0.8, 2.75, 1.8),
    wheel(-2.4, -1.05), wheel(-2.4, 1.05), wheel(2.4, -1.05), wheel(2.4, 1.05),
  ];
}

function stringLights(): Part[] {
  const out: Part[] = [];
  for (const z of [-6, 6]) {
    out.push(cyl(M.steel, 0.08, 5, 0, 2.5, z, 6), box(M.steel, 1.0, 0.08, 0.08, 0, 4.9, z));
  }
  for (const x of [-0.45, 0.45]) {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const z = -6 + t * 12;
      const y = 4.8 - Math.sin(t * Math.PI) * 1.0;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 4), M.bulb);
      b.position.set(x, y, z);
      out.push(b);
    }
  }
  return out;
}

function artAmpKnob(): Part[] {
  const knob = cyl(M.body, 3.0, 6.0, 0, 4.2, 0, 24);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.18, 6, 32), M.volt);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.35;
  const out: Part[] = [cyl(M.dark, 4.0, 1.2, 0, 0.6, 0, 24), knob, ring, cyl(M.steel, 2.6, 0.4, 0, 7.4, 0, 24)];
  // pointer at "11" facing the crowd (+Z) and 12 tick marks around the base
  out.push(box(M.volt, 0.35, 5.0, 0.2, 0, 4.4, 3.05));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const t = box(i === 11 ? M.magenta : M.cyan, 0.25, 0.12, 0.7, Math.sin(a) * 3.6, 1.24, Math.cos(a) * 3.6);
    t.rotation.y = a;
    out.push(t);
  }
  return out;
}

function pickShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -1.6);
  s.quadraticCurveTo(1.7, 0.2, 1.3, 1.1);
  s.quadraticCurveTo(0, 1.9, -1.3, 1.1);
  s.quadraticCurveTo(-1.7, 0.2, 0, -1.6);
  return s;
}

function artPickTower(): Part[] {
  const geo = new THREE.ExtrudeGeometry(pickShape(), { depth: 0.4, bevelEnabled: false });
  geo.center();
  const mats = [M.sky, M.orange, M.magenta, M.volt];
  const out: Part[] = [cyl(M.dark, 2.8, 0.8, 0, 0.4, 0, 16), cyl(M.steel, 0.25, 14, 0, 7.6, 0, 8)];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(geo, mats[i]);
    p.position.set(0, 2.6 + i * 3.1, 0);
    p.rotation.y = i * 0.8;
    out.push(p);
  }
  const bolt = new THREE.Shape();
  bolt.moveTo(0.2, 1.6);
  bolt.lineTo(-0.6, 0);
  bolt.lineTo(0.1, 0);
  bolt.lineTo(-0.3, -1.6);
  bolt.lineTo(0.7, 0.3);
  bolt.lineTo(0, 0.3);
  bolt.closePath();
  const b = new THREE.Mesh(new THREE.ExtrudeGeometry(bolt, { depth: 0.2, bevelEnabled: false }), M.volt);
  b.position.set(0, 14.6, 0);
  out.push(b);
  return out;
}

function frame(w: number, d: number, h: number, levels: readonly number[]): Part[] {
  const out: Part[] = [];
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) out.push(cyl(M.steel, 0.07, h, x, h / 2, z, 6));
  for (const y of levels) {
    out.push(box(M.steel, w, 0.08, 0.08, 0, y, -d / 2), box(M.steel, w, 0.08, 0.08, 0, y, d / 2));
    out.push(box(M.steel, 0.08, 0.08, d, -w / 2, y, 0), box(M.steel, 0.08, 0.08, d, w / 2, y, 0));
  }
  return out;
}

function scaffold(): Part[] {
  return [...frame(3, 3, 4, [0.1, 2, 3.9]), box(M.dark, 3, 0.15, 3, 0, 3.95, 0)];
}

function fohTower(): Part[] {
  return [
    ...frame(6, 5, 8, [0.1, 3.5, 7]),
    box(M.dark, 6, 0.15, 5, 0, 3.5, 0),
    box(M.dark, 6, 0.15, 5, 0, 7, 0),
    box(M.dark, 6.2, 0.2, 5.2, 0, 7.95, 0),
    box(M.scrim, 6, 3.3, 0.04, 0, 1.75, -2.5),
    box(M.body, 3.2, 1.0, 1.2, 0, 4.1, 0.6),
    box(M.dimCyan, 3.0, 0.05, 1.0, 0, 4.63, 0.6),
  ];
}

function stage2Tent(): Part[] {
  // half-cylinder hall: axis along Z, 13 m radius, open front (+Z) with a glowing back wall
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 20, 24, 1, true, Math.PI / 2, Math.PI), M.canvas);
  shell.rotation.x = Math.PI / 2;
  const back = new THREE.Mesh(new THREE.CircleGeometry(12.6, 24, 0, Math.PI), M.magenta);
  back.position.z = -9.8;
  const stripe = new THREE.Mesh(new THREE.CircleGeometry(8, 24, 0, Math.PI), M.cyan);
  stripe.position.z = -9.7;
  const out: Part[] = [shell, back, stripe];
  for (const z of [-10, -3.3, 3.3, 10]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(13.05, 0.18, 5, 24, Math.PI), M.steel);
    arch.position.z = z;
    out.push(arch);
  }
  out.push(box(M.dark, 26, 0.4, 20, 0, 0.2, 0));
  return out;
}

function tourBus(): Part[] {
  // long axis along Z
  return [
    box(M.body, 2.6, 3.1, 12.4, 0, 2.05, 0),
    box(M.glass, 2.66, 0.9, 10.5, 0, 2.6, -0.6),
    box(M.dimCyan, 2.68, 0.14, 12.2, 0, 1.5, 0),
    box(M.glass, 2.3, 1.2, 0.06, 0, 2.5, 6.22),
    wheel(-1.2, -4.4, 0.5), wheel(1.2, -4.4, 0.5), wheel(-1.2, 4.2, 0.5), wheel(1.2, 4.2, 0.5),
  ];
}

function trailer(): Part[] {
  return [
    box(M.body, 2.6, 2.8, 9.6, 0, 2.2, 0),
    box(M.dark, 2.0, 0.3, 9.0, 0, 0.75, 0),
    box(M.warning, 2.62, 0.12, 9.62, 0, 0.9, 0),
    wheel(-1.1, -3.2), wheel(1.1, -3.2), wheel(-1.1, -2.2), wheel(1.1, -2.2),
  ];
}

function genset(): Part[] {
  return [
    box(M.body, 2.3, 1.9, 3.8, 0, 1.15, 0),
    box(M.dark, 2.5, 0.2, 4.0, 0, 0.1, 0),
    box(M.warning, 2.32, 0.15, 3.82, 0, 1.9, 0),
    cyl(M.steel, 0.12, 0.8, 0.6, 2.4, -1.2, 6),
  ];
}

function cateringTent(): Part[] {
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.07, 1.6, 4, 1), M.canvas);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, 0.8);
  roof.position.y = 3.2;
  const out: Part[] = [roof, box(M.canvas, 10, 0.5, 8, 0, 2.15, 0)];
  for (const x of [-5, 5]) for (const z of [-4, 4]) out.push(cyl(M.steel, 0.06, 2.4, x, 1.2, z, 6));
  out.push(box(M.body, 6, 0.9, 1.0, 0, 0.45, -2.5), box(M.warm, 5.6, 0.12, 0.9, 0, 0.95, -2.5));
  return out;
}

function delayTower(): Part[] {
  return [box(M.dark, 2.2, 8, 2.2, 0, 4, 0), box(M.steel, 1.8, 7.2, 0.06, 0, 4, 1.11)];
}

const BUILDERS: Partial<Record<PropKind, () => Part[]>> = {
  'food-truck': foodTruck,
  'string-lights': stringLights,
  'art-amp-knob': artAmpKnob,
  'art-pick-tower': artPickTower,
  'foh-tower': fohTower,
  scaffold,
  'delay-tower': delayTower,
  'stage2-tent': stage2Tent,
  'tour-bus': tourBus,
  trailer,
  genset,
  'catering-tent': cateringTent,
};

/**
 * Festival grounds prop (or hero placeholder until its GLB loads) fitted exactly to footprint × height:
 * base at y = 0, centred on the slot, front facing +Z. Parts are merged into one mesh per material.
 */
export function buildGroundsProp(kind: PropKind, targetHeight: number, footprint: readonly [number, number]): THREE.Group | null {
  const build = BUILDERS[kind];
  if (!build) return null;
  const parts = build();
  const tmp = new THREE.Group();
  for (const p of parts) tmp.add(p);
  const b = new THREE.Box3().setFromObject(tmp, true); // precise: rotated parts must not inflate the fit
  const size = b.getSize(new THREE.Vector3());
  const sx = footprint[0] / Math.max(0.01, size.x);
  const sy = targetHeight / Math.max(0.01, size.y);
  const sz = footprint[1] / Math.max(0.01, size.z);
  const fit = new THREE.Matrix4()
    .makeTranslation(-((b.min.x + b.max.x) / 2) * sx, -b.min.y * sy, -((b.min.z + b.max.z) / 2) * sz)
    .multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
  const byMat = new Map<THREE.Material, MergePart[]>();
  for (const p of parts) {
    p.updateMatrix();
    const list = byMat.get(p.material as THREE.Material) ?? [];
    list.push({ geo: p.geometry, matrix: fit.clone().multiply(p.matrix) });
    byMat.set(p.material as THREE.Material, list);
  }
  const out = new THREE.Group();
  for (const [mat, list] of byMat) {
    const mesh = new THREE.Mesh(mergeParts(list), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}
