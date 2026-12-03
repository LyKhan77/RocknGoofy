import * as THREE from 'three';
import { bodyRings } from '../body/bodyMesh';
import { ringAt } from '../body/loft';
import { bandRing, shellFromFrame, vAtY } from './shell';
import type { GarmentContext, GarmentDef, GarmentPiece } from './types';

const radialOf = (ctx: GarmentContext): number => (ctx.lod === 'hero' ? 18 : 8);

/** Front knee tear: skin patch + frayed weft edge sitting on the denim surface at thigh height y. */
function kneeRip(shell: ReturnType<typeof shellFromFrame>['rings'], y: number): { skin: THREE.BufferGeometry; fray: THREE.BufferGeometry } {
  const r = ringAt(shell, y) ?? shell[shell.length - 1];
  const z = (r.cz ?? 0) + r.rz;
  const skin = new THREE.CircleGeometry(1, 14);
  skin.scale(r.rx * 0.55, 0.032, 1);
  skin.translate(0, y, z + 0.004);
  const fray = new THREE.RingGeometry(0.85, 1.25, 14);
  fray.scale(r.rx * 0.55, 0.032, 1);
  fray.translate(0, y, z + 0.003);
  return { skin, fray };
}

/** Default BOTTOM — indigo denim jeans, waistband + fly seam, frayed knee rips, rolled cuffs. */
export const RIPPED_JEANS: GarmentDef = {
  id: 'rippedJeans',
  segment: 'bottom',
  coverage(ctx) {
    const r = bodyRings(ctx.frame, ctx.hipY);
    return { pelvis: [0, 1], torso: [0, vAtY(r.torso, 0.06)], thigh: [0, 1], shin: [0, 1] };
  },
  build(ctx) {
    const radial = radialOf(ctx);
    const r = bodyRings(ctx.frame, ctx.hipY);
    const pelvis = shellFromFrame(r.pelvis, [0, 1], 0.018, 0.03, radial);
    const top = pelvis.rings[pelvis.rings.length - 1];
    const fly = new THREE.BoxGeometry(0.018, 0.14, 0.01);
    fly.translate(0, top.y - 0.1, (top.cz ?? 0) + top.rz + 0.002);
    const pieces: GarmentPiece[] = [
      { pivot: 'pelvis', geo: pelvis.geo, fabric: 'denim', paint: 'color', outline: false, rings: pelvis.rings },
      { pivot: 'pelvis', geo: bandRing(top, 0.05, 0.006, radial), fabric: 'denim', paint: 'color', outline: false },
      { pivot: 'pelvis', geo: fly, fabric: 'denim', paint: 'color', outline: false },
    ];
    for (const side of ['R', 'L'] as const) {
      const thigh = shellFromFrame(r.thigh, [0, 1], 0.018, 0.06, radial);
      pieces.push({ pivot: `hip${side}`, geo: thigh.geo, fabric: 'denim', paint: 'color', outline: false, rings: thigh.rings });
      const shin = shellFromFrame(r.shin, [vAtY(r.shin, 0.01), 1], 0.02, 0.1, radial);
      pieces.push({ pivot: `knee${side}`, geo: shin.geo, fabric: 'denim', paint: 'color', outline: false, rings: shin.rings });
      pieces.push({ pivot: `knee${side}`, geo: bandRing(shin.rings[shin.rings.length - 1], 0.05, 0.016, radial), fabric: 'denim', paint: 'color', outline: false });
      if (ctx.lod === 'hero') {
        const rip = kneeRip(thigh.rings, -ctx.frame.thighLen * 0.86);
        pieces.push({ pivot: `hip${side}`, geo: rip.skin, fabric: 'cotton', paint: 'skin', outline: false });
        pieces.push({ pivot: `hip${side}`, geo: rip.fray, fabric: 'cotton', paint: 'fixed', fixedHex: 0xe8e2d6, outline: false });
      }
    }
    return pieces;
  },
};
