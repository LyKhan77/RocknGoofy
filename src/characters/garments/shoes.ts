import * as THREE from 'three';
import { bodyRings } from '../body/bodyMesh';
import { loftGeometry, type LoftRing } from '../body/loft';
import { mergeParts } from '../../render/utils';
import { bandRing, shellFromFrame } from './shell';
import type { GarmentContext, GarmentDef, GarmentPiece } from './types';

const radialOf = (ctx: GarmentContext): number => (ctx.lod === 'hero' ? 16 : 8);
const ring = (y: number, rx: number, rz: number): LoftRing => ({ y, rx, rz });
const SOLE_H = 0.06;

/** Horizontal loft along +Z (rings authored along +Y then rotated), centred at height y in knee space. */
function footVolume(rings: LoftRing[], y: number, radial: number): THREE.BufferGeometry {
  const g = loftGeometry(rings, radial, { start: true, end: true });
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/** Default FEET — black leather combat boots: mid-calf shaft, padded collar, laces + eyelets, chunky rubber lug sole. */
export const COMBAT_BOOTS: GarmentDef = {
  id: 'combatBoots',
  segment: 'shoes',
  coverage: () => ({ shin: [0.55, 1], foot: true }),
  build(ctx) {
    const radial = radialOf(ctx);
    const r = bodyRings(ctx.frame, ctx.hipY);
    const deck = ctx.kneeDeckY;
    const pieces: GarmentPiece[] = [];
    for (const side of ['R', 'L'] as const) {
      const pivot = `knee${side}` as const;
      const shaft = shellFromFrame(r.shin, [0.55, 1], 0.05, 0.12, radial);
      const upperY = deck + SOLE_H + 0.07;
      const foot = footVolume([ring(-0.11, 0.08, 0.07), ring(-0.02, 0.095, 0.085), ring(0.12, 0.1, 0.072), ring(0.22, 0.088, 0.058), ring(0.28, 0.05, 0.036)], upperY, radial);
      // bridge from the shaft bottom down into the foot so the ankle never shows a gap
      const lastShaft = shaft.rings[shaft.rings.length - 1];
      const ankle = loftGeometry([lastShaft, { ...lastShaft, y: upperY, rx: lastShaft.rx * 1.05, rz: lastShaft.rz * 1.1 }], radial);
      const leather = mergeParts([shaft.geo, bandRing(shaft.rings[0], 0.04, 0.016, radial), foot, ankle].map((geo) => ({ geo, matrix: new THREE.Matrix4() })));
      pieces.push({ pivot, geo: leather, fabric: 'leather', paint: 'color', outline: false, rings: shaft.rings });

      const sole = footVolume([ring(-0.13, 0.092, SOLE_H / 2), ring(-0.02, 0.106, SOLE_H / 2), ring(0.13, 0.112, SOLE_H / 2), ring(0.25, 0.098, SOLE_H / 2), ring(0.31, 0.058, SOLE_H / 2)], deck + SOLE_H / 2, radial);
      const lugs: THREE.BufferGeometry[] = [];
      if (ctx.lod === 'hero') {
        for (let k = 0; k < 6; k++) {
          const lug = new THREE.BoxGeometry(0.19, 0.014, 0.022);
          lug.translate(0, deck + 0.012, -0.1 + k * 0.07);
          lugs.push(lug);
        }
      }
      pieces.push({ pivot, geo: mergeParts([sole, ...lugs].map((geo) => ({ geo, matrix: new THREE.Matrix4() }))), fabric: 'rubber', paint: 'fixed', fixedHex: 0x141218, outline: false });

      if (ctx.lod === 'hero') {
        const hw: THREE.BufferGeometry[] = [];
        const front = (y: number): number => {
          const sr = shaft.rings.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
          return (sr.cz ?? 0) + sr.rz;
        };
        const y0 = shaft.rings[0].y - 0.02;
        const y1 = lastShaft.y + 0.02;
        for (let k = 0; k < 6; k++) {
          const y = y0 + ((y1 - y0) * k) / 5;
          for (const sx of [-1, 1]) {
            const e = new THREE.SphereGeometry(0.011, 6, 4);
            e.translate(sx * 0.035, y, front(y) + 0.004);
            hw.push(e);
          }
        }
        pieces.push({ pivot, geo: mergeParts(hw.map((geo) => ({ geo, matrix: new THREE.Matrix4() }))), fabric: 'metal', paint: 'fixed', outline: false });
        const laces: THREE.BufferGeometry[] = [];
        for (let k = 0; k < 5; k++) {
          const y = y0 + ((y1 - y0) * (k + 0.5)) / 5;
          for (const tilt of [-0.55, 0.55]) {
            const lace = new THREE.BoxGeometry(0.085, 0.009, 0.008);
            lace.rotateZ(tilt);
            lace.translate(0, y, front(y) + 0.008);
            laces.push(lace);
          }
        }
        pieces.push({ pivot, geo: mergeParts(laces.map((geo) => ({ geo, matrix: new THREE.Matrix4() }))), fabric: 'leather', paint: 'color', outline: false });
      }
    }
    return pieces;
  },
};
