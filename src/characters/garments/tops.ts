import * as THREE from 'three';
import { bodyRings } from '../body/bodyMesh';
import { ringAt } from '../body/loft';
import { bandRing, shellFromFrame, vAtY } from './shell';
import type { GarmentContext, GarmentDef, GarmentPiece } from './types';

const radialOf = (ctx: GarmentContext): number => (ctx.lod === 'hero' ? 18 : 8);

/** Jagged lightning-burst print (ref: magenta chest graphic), wrapped onto the shell's front ellipse. */
function chestPrint(ctx: GarmentContext, shellRings: ReturnType<typeof shellFromFrame>['rings']): THREE.BufferGeometry {
  const L = ctx.frame.torsoLen;
  const s = new THREE.Shape();
  const pts: [number, number][] = [
    [0, 0.13], [0.035, 0.04], [0.11, 0.09], [0.06, 0.0], [0.13, -0.05], [0.04, -0.03],
    [0.02, -0.12], [-0.03, -0.04], [-0.12, -0.08], [-0.06, 0.01], [-0.11, 0.08], [-0.03, 0.05],
  ];
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  const g = new THREE.ShapeGeometry(s);
  const cy = 0.6 * L;
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = cy + pos.getY(i) * Math.min(1, L / 0.84);
    const r = ringAt(shellRings, y) ?? shellRings[Math.floor(shellRings.length / 2)];
    const x = pos.getX(i) * Math.min(1.1, r.rx / 0.42);
    const k = Math.max(0, 1 - (x / r.rx) ** 2);
    pos.setXYZ(i, x, y, (r.cz ?? 0) + r.rz * Math.sqrt(k) + 0.004);
  }
  g.computeVertexNormals();
  return g;
}

/** Default TOP — black cotton crew-neck band tee, short sleeves, rib collar + hem, accent chest print. */
export const BAND_TEE: GarmentDef = {
  id: 'bandTee',
  segment: 'top',
  coverage(ctx) {
    const r = bodyRings(ctx.frame, ctx.hipY);
    return { torso: [vAtY(r.torso, -0.02), vAtY(r.torso, 0.93 * ctx.frame.torsoLen)], upperArm: [0, 0.5] };
  },
  build(ctx) {
    const radial = radialOf(ctx);
    const r = bodyRings(ctx.frame, ctx.hipY);
    const cov = this.coverage(ctx);
    const torso = shellFromFrame(r.torso, cov.torso!, 0.03, 0.09, radial); // loose enough to clear the waistband when the torso leans
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: torso.geo, fabric: 'cotton', paint: 'color', outline: true, rings: torso.rings },
      { pivot: 'torso', geo: bandRing(torso.rings[0], 0.035, 0.008, radial), fabric: 'cotton', paint: 'color', outline: false },
      { pivot: 'torso', geo: bandRing(torso.rings[torso.rings.length - 1], 0.035, 0.012, radial), fabric: 'cotton', paint: 'color', outline: false },
    ];
    if (ctx.lod === 'hero') pieces.push({ pivot: 'torso', geo: chestPrint(ctx, torso.rings), fabric: 'cotton', paint: 'accent', outline: false });
    for (const pivot of ['shR', 'shL'] as const) {
      const sleeve = shellFromFrame(r.upperArm, [0, 0.5], 0.026, 0.16, radial, { start: true });
      pieces.push({ pivot, geo: sleeve.geo, fabric: 'cotton', paint: 'color', outline: false, rings: sleeve.rings });
      pieces.push({ pivot, geo: bandRing(sleeve.rings[sleeve.rings.length - 1], 0.03, 0.008, radial), fabric: 'cotton', paint: 'color', outline: false });
    }
    return pieces;
  },
};
