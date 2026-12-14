import * as THREE from 'three';
import { mergeParts, type MergePart } from '../render/utils';
import type { VenueLayout } from './venueSpec';

const PANEL_W = 3.5;
const PANEL_H = 2.4;
const ENTRY_HALF_GAP = 6;
export const WHEEL_CLEARANCE = 3;
const SILHOUETTE = 0x05070c;

/** Scrim-covered fence panels around the field rectangle, with an entry gap at the front (z = zMax). */
export function buildFence(l: VenueLayout): THREE.InstancedMesh {
  const { halfX, zMin, zMax } = l.field;
  const y = l.groundY + PANEL_H / 2;
  const slots: [number, number, number][] = [];
  const run = (len: number, at: (s: number) => [number, number], rotY: number, skip?: (x: number) => boolean): void => {
    const n = Math.floor(len / PANEL_W);
    const start = -((n - 1) * PANEL_W) / 2;
    for (let i = 0; i < n; i++) {
      const [x, z] = at(start + i * PANEL_W);
      if (!skip?.(x)) slots.push([x, z, rotY]);
    }
  };
  const midZ = (zMin + zMax) / 2;
  run(zMax - zMin, (s) => [-halfX, midZ + s], Math.PI / 2);
  run(zMax - zMin, (s) => [halfX, midZ + s], Math.PI / 2);
  run(halfX * 2, (s) => [s, zMin], 0);
  run(halfX * 2, (s) => [s, zMax], 0, (x) => Math.abs(x) - PANEL_W / 2 < ENTRY_HALF_GAP);

  const geo = mergeParts([
    { geo: new THREE.BoxGeometry(PANEL_W - 0.06, PANEL_H, 0.05), matrix: new THREE.Matrix4() },
    { geo: new THREE.BoxGeometry(0.08, PANEL_H + 0.2, 0.08), matrix: new THREE.Matrix4().makeTranslation(PANEL_W / 2, 0.1, 0) },
  ]);
  const fence = new THREE.InstancedMesh(
    geo,
    new THREE.MeshStandardMaterial({ color: 0x0c0b12, roughness: 0.9, metalness: 0.1 }),
    slots.length,
  );
  fence.name = 'Fence';
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  slots.forEach(([x, z, r], i) => fence.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(up, r), one)));
  fence.instanceMatrix.needsUpdate = true;
  fence.receiveShadow = true;
  return fence;
}

export function wheelHubY(l: VenueLayout): number {
  return l.groundY + l.wheel.radius + WHEEL_CLEARANCE;
}

function beam(parts: MergePart[], a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  parts.push({ geo: new THREE.CylinderGeometry(r, r, len, 6), matrix: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)) });
}

/** A-frame supports on both faces of the wheel plus ground beams, in world space. */
export function buildWheelLegs(l: VenueLayout): THREE.Mesh {
  const { x, z, radius } = l.wheel;
  const hubY = wheelHubY(l);
  const spread = radius * 0.55;
  const parts: MergePart[] = [];
  for (const dz of [-1.6, 1.6]) {
    const hub = new THREE.Vector3(x, hubY, z + dz);
    for (const sx of [-1, 1]) beam(parts, hub, new THREE.Vector3(x + sx * spread, l.groundY + 0.3, z + dz * 1.6), 0.35);
    parts.push({
      geo: new THREE.BoxGeometry(spread * 2 + 2, 0.6, 1.2),
      matrix: new THREE.Matrix4().makeTranslation(x, l.groundY + 0.3, z + dz * 1.6),
    });
  }
  const legs = new THREE.Mesh(mergeParts(parts), new THREE.MeshBasicMaterial({ color: SILHOUETTE }));
  legs.name = 'WheelLegs';
  return legs;
}
