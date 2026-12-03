import * as THREE from 'three';
import { bodyRings } from '../body/bodyMesh';
import { loftGeometry, type LoftRing } from '../body/loft';
import type { ShoeId } from '../characterSpec';
import { mergeParts } from '../../render/utils';
import { bandRing, shellFromFrame } from './shell';
import type { FabricKind, GarmentContext, GarmentDef, GarmentPiece } from './types';

type Paint = GarmentPiece['paint'];
const radialOf = (ctx: GarmentContext): number => (ctx.lod === 'hero' ? 16 : 8);
const ring = (y: number, rx: number, rz: number): LoftRing => ({ y, rx, rz });
const IDENT = new THREE.Matrix4();
const mergeAll = (geos: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeParts(geos.map((geo) => ({ geo, matrix: IDENT })));
const CHROME = 0xcfd8e3;

/** Horizontal loft along +Z (rings authored along +Y then rotated), centred at height y in knee space. */
function footVolume(rings: LoftRing[], y: number, radial: number): THREE.BufferGeometry {
  const g = loftGeometry(rings, radial, { start: true, end: true });
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

interface ShoeOpts {
  upper: { fabric: FabricKind; paint: Paint; fixedHex?: number };
  sole: { h: number; hex: number; lugs?: boolean };
  /** Shin shaft v range (null = low shoe). */
  shaft?: [number, number];
  shaftFit?: number;
  toeCap?: number;
  laces?: { paint: Paint; fixedHex?: number; eyelets?: boolean };
  /** Extra pieces per side (buckles, elastic panels). */
  extras?: (ctx: GarmentContext, shaft: LoftRing[] | null, side: 'R' | 'L') => GarmentPiece[];
  /** Upper volume scale (chunky skate shoes > 1). */
  bulk?: number;
}

/** Generic shoe: sole planted on the deck, foot upper, optional shaft/collar, toe cap, laces + eyelets. */
function shoe(ctx: GarmentContext, o: ShoeOpts): GarmentPiece[] {
  const radial = radialOf(ctx);
  const r = bodyRings(ctx.frame, ctx.hipY);
  const deck = ctx.kneeDeckY;
  const k = o.bulk ?? 1;
  const out: GarmentPiece[] = [];
  for (const side of ['R', 'L'] as const) {
    const pivot = `knee${side}` as const;
    const upperY = deck + o.sole.h + 0.065 * k;
    const upperGeos = [footVolume([ring(-0.11, 0.08 * k, 0.065 * k), ring(-0.02, 0.095 * k, 0.08 * k), ring(0.12, 0.1 * k, 0.068 * k), ring(0.22, 0.088 * k, 0.055 * k), ring(0.28, 0.05 * k, 0.034 * k)], upperY, radial)];
    let shaftRings: LoftRing[] | null = null;
    if (o.shaft) {
      const shaft = shellFromFrame(r.shin, o.shaft, 0.05, o.shaftFit ?? 0.12, radial);
      shaftRings = shaft.rings;
      const last = shaft.rings[shaft.rings.length - 1];
      upperGeos.push(shaft.geo, bandRing(shaft.rings[0], 0.04, 0.016, radial), loftGeometry([last, { ...last, y: upperY, rx: last.rx * 1.05, rz: last.rz * 1.1 }], radial));
    } else {
      // low collar ring around the ankle opening
      upperGeos.push(bandRing(ring(upperY + 0.05 * k, 0.075 * k, 0.065 * k), 0.03, 0.01, radial));
    }
    out.push({ pivot, geo: mergeAll(upperGeos), fabric: o.upper.fabric, paint: o.upper.paint, fixedHex: o.upper.fixedHex, outline: false, rings: shaftRings ?? undefined });

    const h = o.sole.h;
    const soleGeos = [footVolume([ring(-0.13, 0.092 * k, h / 2), ring(-0.02, 0.106 * k, h / 2), ring(0.13, 0.112 * k, h / 2), ring(0.25, 0.098 * k, h / 2), ring(0.31, 0.058 * k, h / 2)], deck + h / 2, radial)];
    if (o.toeCap) soleGeos.push(footVolume([ring(0.2, 0.09 * k, o.toeCap), ring(0.27, 0.07 * k, o.toeCap * 0.9), ring(0.305, 0.04 * k, o.toeCap * 0.6)], deck + h + o.toeCap * 0.6, radial));
    if (o.sole.lugs && ctx.lod === 'hero') {
      for (let i = 0; i < 6; i++) {
        const lug = new THREE.BoxGeometry(0.19 * k, 0.014, 0.022);
        lug.translate(0, deck + 0.012, -0.1 + i * 0.07);
        soleGeos.push(lug);
      }
    }
    out.push({ pivot, geo: mergeAll(soleGeos), fabric: 'rubber', paint: 'fixed', fixedHex: o.sole.hex, outline: false });

    if (o.laces && ctx.lod === 'hero') {
      const topY = shaftRings ? shaftRings[0].y - 0.02 : upperY + 0.04;
      const botY = upperY + 0.02;
      const frontAt = (y: number): number => {
        if (shaftRings && y > shaftRings[shaftRings.length - 1].y) {
          const sr = shaftRings.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
          return (sr.cz ?? 0) + sr.rz;
        }
        return 0.07 * k + (upperY + 0.065 * k - y) * 0.8;
      };
      const laces: THREE.BufferGeometry[] = [];
      const eyelets: THREE.BufferGeometry[] = [];
      const n = shaftRings ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const y = botY + ((topY - botY) * (i + 0.5)) / n;
        for (const tilt of [-0.55, 0.55]) {
          const lace = new THREE.BoxGeometry(0.08, 0.009, 0.008);
          lace.rotateZ(tilt);
          lace.translate(0, y, frontAt(y) + 0.008);
          laces.push(lace);
        }
        for (const sx of [-1, 1]) {
          const e = new THREE.SphereGeometry(0.011, 6, 4);
          e.translate(sx * 0.035, y, frontAt(y) + 0.004);
          eyelets.push(e);
        }
      }
      // white laces share the sole material, same-color laces share the upper: fewer draw calls
      const laceFabric: FabricKind = o.laces.paint === 'fixed' ? 'rubber' : o.laces.paint === o.upper.paint ? o.upper.fabric : 'cotton';
      out.push({ pivot, geo: mergeAll(laces), fabric: laceFabric, paint: o.laces.paint, fixedHex: o.laces.fixedHex, outline: false });
      if (o.laces.eyelets) out.push({ pivot, geo: mergeAll(eyelets), fabric: 'metal', paint: 'fixed', fixedHex: CHROME, outline: false });
    }
    if (o.extras) out.push(...o.extras(ctx, shaftRings, side));
  }
  return out;
}

function def(id: ShoeId, shaft: [number, number] | undefined, build: (ctx: GarmentContext) => GarmentPiece[]): GarmentDef {
  return { id, segment: 'shoes', coverage: () => (shaft ? { shin: shaft, foot: true } : { foot: true }), build };
}

const BLACK_SOLE = 0x141218;
const WHITE_SOLE = 0xf0ece4;

/** Default FEET — black leather combat boots: mid-calf shaft, padded collar, laces + eyelets, chunky rubber lug sole. */
export const COMBAT_BOOTS = def('combatBoots', [0.55, 1], (ctx) =>
  shoe(ctx, { upper: { fabric: 'leather', paint: 'color' }, sole: { h: 0.06, hex: BLACK_SOLE, lugs: true }, shaft: [0.55, 1], laces: { paint: 'color', eyelets: true } }),
);

const HIGH_TOPS = def('highTops', [0.8, 1], (ctx) =>
  shoe(ctx, { upper: { fabric: 'canvas', paint: 'color' }, sole: { h: 0.045, hex: WHITE_SOLE }, shaft: [0.8, 1], shaftFit: 0.1, toeCap: 0.028, laces: { paint: 'fixed', fixedHex: WHITE_SOLE, eyelets: true } }),
);

const LOW_CANVAS = def('lowCanvas', undefined, (ctx) =>
  shoe(ctx, { upper: { fabric: 'canvas', paint: 'color' }, sole: { h: 0.04, hex: WHITE_SOLE }, toeCap: 0.025, laces: { paint: 'fixed', fixedHex: WHITE_SOLE } }),
);

const PLATFORM_CREEPERS = def('platformCreepers', undefined, (ctx) =>
  shoe(ctx, { upper: { fabric: 'knit', paint: 'color' }, sole: { h: 0.12, hex: 0xc9a06a }, laces: { paint: 'accent' } }),
);

const SKATE_SHOES = def('skateShoes', undefined, (ctx) =>
  shoe(ctx, {
    upper: { fabric: 'canvas', paint: 'color' },
    sole: { h: 0.055, hex: WHITE_SOLE },
    bulk: 1.18,
    toeCap: 0.03,
    laces: { paint: 'accent' },
    extras: (c, _s, side) => {
      if (c.lod !== 'hero') return [];
      // padded tongue (shares the accent lace material)
      const t = new THREE.BoxGeometry(0.07, 0.09, 0.03);
      t.rotateX(-0.4);
      t.translate(0, c.kneeDeckY + 0.055 + 0.15, 0.06);
      return [{ pivot: `knee${side}`, geo: t, fabric: 'cotton', paint: 'accent', outline: false }];
    },
  }),
);

const KNEE_BOOTS = def('kneeBoots', [0.04, 1], (ctx) =>
  shoe(ctx, {
    upper: { fabric: 'leather', paint: 'color' },
    sole: { h: 0.1, hex: BLACK_SOLE },
    shaft: [0.04, 1],
    shaftFit: 0.1,
    extras: (c, shaft, side) => {
      if (!shaft || c.lod !== 'hero') return [];
      const buckles = [0.25, 0.5, 0.75].map((f) => {
        const y = shaft[0].y + (shaft[shaft.length - 1].y - shaft[0].y) * f;
        const sr = shaft.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
        const b = new THREE.TorusGeometry(0.022, 0.006, 4, 8);
        const sx = side === 'R' ? -1 : 1;
        b.rotateY(Math.PI / 2);
        b.translate(sx * (sr.rx + 0.006), y, sr.cz ?? 0);
        return b;
      });
      return [{ pivot: `knee${side}`, geo: mergeAll(buckles), fabric: 'metal', paint: 'fixed', fixedHex: CHROME, outline: false }];
    },
  }),
);

const CHELSEA_BOOTS = def('chelseaBoots', [0.72, 1], (ctx) =>
  shoe(ctx, {
    upper: { fabric: 'leather', paint: 'color' },
    sole: { h: 0.045, hex: 0x2a1c14 },
    shaft: [0.72, 1],
    shaftFit: 0.08,
    extras: (c, shaft, side) => {
      if (!shaft || c.lod !== 'hero') return [];
      const sx = side === 'R' ? -1 : 1;
      const mid = shaft[Math.floor(shaft.length / 2)];
      const panel = new THREE.BoxGeometry(0.008, Math.abs(shaft[shaft.length - 1].y - shaft[0].y) * 0.9, 0.06);
      panel.translate(sx * (mid.rx + 0.005), (shaft[0].y + shaft[shaft.length - 1].y) / 2, mid.cz ?? 0);
      return [{ pivot: `knee${side}`, geo: panel, fabric: 'knit', paint: 'accent', outline: false }];
    },
  }),
);

export const SHOE_DEFS: GarmentDef[] = [COMBAT_BOOTS, HIGH_TOPS, LOW_CANVAS, PLATFORM_CREEPERS, SKATE_SHOES, KNEE_BOOTS, CHELSEA_BOOTS];
