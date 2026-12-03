import * as THREE from 'three';
import { bodyRings } from '../body/bodyMesh';
import { loftGeometry, ringAt, type LoftRing } from '../body/loft';
import type { BottomId } from '../characterSpec';
import { mergeParts } from '../../render/utils';
import { bandRing, shellFromFrame, vAtY } from './shell';
import type { FabricKind, GarmentContext, GarmentDef, GarmentPiece } from './types';

type Paint = GarmentPiece['paint'];
const radialOf = (ctx: GarmentContext): number => (ctx.lod === 'hero' ? 18 : 8);
const hero = (ctx: GarmentContext): boolean => ctx.lod === 'hero';
const IDENT = new THREE.Matrix4();
const mergeAll = (geos: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeParts(geos.map((geo) => ({ geo, matrix: IDENT })));
const SIDES = [['R', -1], ['L', 1]] as const;

/** Front knee tear: skin patch + frayed weft edge sitting on the denim surface at thigh height y. */
function kneeRip(shell: LoftRing[], y: number): { skin: THREE.BufferGeometry; fray: THREE.BufferGeometry } {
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

/** Lateral strip (stripe / pocket) on the outer side of a leg shell, spanning [y0, y1]. */
function sideStrip(rings: LoftRing[], sx: number, y0: number, y1: number, width: number, depth = 0.008): THREE.BufferGeometry {
  const mid = ringAt(rings, (y0 + y1) / 2) ?? rings[1];
  const b = new THREE.BoxGeometry(depth, Math.abs(y1 - y0), width);
  b.translate(sx * (mid.rx + depth / 2), (y0 + y1) / 2, mid.cz ?? 0);
  return b;
}

interface PantsOpts {
  fabric: FabricKind;
  paint: Paint;
  thighFit: number;
  shinFit: number;
  /** Shin shell end in v (1 = ankle). */
  shinEnd?: number;
  rips?: boolean;
  cuff?: boolean;
}

/** Full-length trousers on pelvis + thighs + shins; returns pieces and the leg shells for extras. */
function pants(ctx: GarmentContext, o: PantsOpts): { pieces: GarmentPiece[]; thighs: Record<'R' | 'L', LoftRing[]>; shins: Record<'R' | 'L', LoftRing[]> } {
  const radial = radialOf(ctx);
  const r = bodyRings(ctx.frame, ctx.hipY);
  const pelvis = shellFromFrame(r.pelvis, [0, 1], 0.018, 0.03 + Math.min(o.thighFit * 0.3, 0.02), radial); // belted waist even on baggy cuts
  const top = pelvis.rings[pelvis.rings.length - 1];
  const fly = new THREE.BoxGeometry(0.018, 0.14, 0.01);
  fly.translate(0, top.y - 0.1, (top.cz ?? 0) + top.rz + 0.002);
  const pieces: GarmentPiece[] = [
    { pivot: 'pelvis', geo: pelvis.geo, fabric: o.fabric, paint: o.paint, outline: false, rings: pelvis.rings },
    { pivot: 'pelvis', geo: mergeAll([bandRing(top, 0.05, 0.006, radial), fly]), fabric: o.fabric, paint: o.paint, outline: false },
  ];
  const thighs = {} as Record<'R' | 'L', LoftRing[]>;
  const shins = {} as Record<'R' | 'L', LoftRing[]>;
  for (const [side] of SIDES) {
    const thigh = shellFromFrame(r.thigh, [0, 1], 0.018, o.thighFit, radial);
    thighs[side] = thigh.rings;
    pieces.push({ pivot: `hip${side}`, geo: thigh.geo, fabric: o.fabric, paint: o.paint, outline: false, rings: thigh.rings });
    const shin = shellFromFrame(r.shin, [vAtY(r.shin, 0.01), o.shinEnd ?? 1], 0.02, o.shinFit, radial);
    shins[side] = shin.rings;
    pieces.push({ pivot: `knee${side}`, geo: shin.geo, fabric: o.fabric, paint: o.paint, outline: false, rings: shin.rings });
    if (o.cuff) pieces.push({ pivot: `knee${side}`, geo: bandRing(shin.rings[shin.rings.length - 1], 0.05, 0.016, radial), fabric: o.fabric, paint: o.paint, outline: false });
    if (o.rips && hero(ctx)) {
      const rip = kneeRip(thigh.rings, -ctx.frame.thighLen * 0.86);
      pieces.push({ pivot: `hip${side}`, geo: rip.skin, fabric: 'cotton', paint: 'skin', outline: false });
      pieces.push({ pivot: `hip${side}`, geo: rip.fray, fabric: 'cotton', paint: 'fixed', fixedHex: 0xe8e2d6, outline: false });
    }
  }
  return { pieces, thighs, shins };
}

/** Opaque/fishnet tights hugging thighs + shins, drawn under a skirt or shorts. */
function tights(ctx: GarmentContext, fabric: FabricKind, hex: number): GarmentPiece[] {
  const radial = radialOf(ctx);
  const r = bodyRings(ctx.frame, ctx.hipY);
  const out: GarmentPiece[] = [];
  for (const [side] of SIDES) {
    const thigh = shellFromFrame(r.thigh, [0, 1], 0.004, 0, radial);
    const shin = shellFromFrame(r.shin, [vAtY(r.shin, 0.01), 1], 0.004, 0, radial);
    out.push({ pivot: `hip${side}`, geo: thigh.geo, fabric, paint: 'fixed', fixedHex: hex, outline: false, rings: thigh.rings, layerOffset: -0.5 });
    out.push({ pivot: `knee${side}`, geo: shin.geo, fabric, paint: 'fixed', fixedHex: hex, outline: false, rings: shin.rings, layerOffset: -0.5 });
  }
  return out;
}

const fullLegs: GarmentDef['coverage'] = (ctx) => {
  const r = bodyRings(ctx.frame, ctx.hipY);
  return { pelvis: [0, 1], torso: [0, vAtY(r.torso, -0.05)], thigh: [0, 1], shin: [0, 1] };
};

function def(id: BottomId, build: (ctx: GarmentContext) => GarmentPiece[], coverage = fullLegs): GarmentDef {
  return { id, segment: 'bottom', coverage, build };
}

export const RIPPED_JEANS = def('rippedJeans', (ctx) => pants(ctx, { fabric: 'denim', paint: 'color', thighFit: 0.06, shinFit: 0.1, rips: true, cuff: true }).pieces);

const SKINNY_JEANS = def('skinnyJeans', (ctx) => pants(ctx, { fabric: 'denim', paint: 'color', thighFit: 0.02, shinFit: 0.02 }).pieces);

const LEATHER_PANTS = def('leatherPants', (ctx) => {
  const p = pants(ctx, { fabric: 'leather', paint: 'color', thighFit: 0.03, shinFit: 0.04 });
  if (hero(ctx)) {
    const seams = SIDES.flatMap(([side, sx]) => [
      { pivot: `hip${side}` as const, geo: sideStrip(p.thighs[side], sx, -0.02, -ctx.frame.thighLen, 0.012, 0.004) },
      { pivot: `knee${side}` as const, geo: sideStrip(p.shins[side], sx, 0, -ctx.frame.shinLen * 0.5, 0.012, 0.004) }, // stops above boot shafts
    ]);
    for (const s of seams) p.pieces.push({ ...s, fabric: 'leather', paint: 'accent', outline: false });
  }
  return p.pieces;
});

const CARGO_PANTS = def('cargoPants', (ctx) => {
  const p = pants(ctx, { fabric: 'canvas', paint: 'color', thighFit: 0.14, shinFit: 0.14 });
  for (const [side, sx] of SIDES) {
    const L = ctx.frame.thighLen;
    const pocket = sideStrip(p.thighs[side], sx, -L * 0.35, -L * 0.75, 0.13, 0.03);
    const flap = sideStrip(p.thighs[side], sx, -L * 0.33, -L * 0.42, 0.14, 0.036);
    p.pieces.push({ pivot: `hip${side}`, geo: mergeAll([pocket, flap]), fabric: 'canvas', paint: 'color', outline: false });
    if (hero(ctx)) p.pieces.push({ pivot: `knee${side}`, geo: bandRing(ringAt(p.shins[side], -ctx.frame.shinLen * 0.55) ?? p.shins[side][1], 0.025, 0.01, radialOf(ctx)), fabric: 'nylon', paint: 'accent', outline: false });
  }
  return p.pieces;
});

const TRACK_PANTS = def('trackPants', (ctx) => {
  const p = pants(ctx, { fabric: 'nylon', paint: 'color', thighFit: 0.13, shinFit: 0.13 });
  for (const [side, sx] of SIDES) {
    // double side stripes, track-suit style (hero detail)
    for (const dz of hero(ctx) ? [-0.022, 0.022] : []) {
      const t = sideStrip(p.thighs[side], sx, -0.02, -ctx.frame.thighLen - 0.02, 0.016);
      t.translate(0, 0, dz);
      const sh = sideStrip(p.shins[side], sx, 0.01, -ctx.frame.shinLen * 0.5, 0.016);
      sh.translate(0, 0, dz);
      p.pieces.push({ pivot: `hip${side}`, geo: t, fabric: 'nylon', paint: 'accent', outline: false });
      p.pieces.push({ pivot: `knee${side}`, geo: sh, fabric: 'nylon', paint: 'accent', outline: false });
    }
    p.pieces.push({ pivot: `knee${side}`, geo: bandRing(p.shins[side][p.shins[side].length - 1], 0.05, 0.004, radialOf(ctx)), fabric: 'nylon', paint: 'color', outline: false });
  }
  // elastic knit waistband + drawstring cords
  const r = bodyRings(ctx.frame, ctx.hipY).pelvis;
  const top = { ...r[r.length - 1], rx: r[r.length - 1].rx * 1.06 + 0.018, rz: r[r.length - 1].rz * 1.06 + 0.018 };
  const cords = [-1, 1].map((sx) => {
    const c = new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6);
    c.translate(sx * 0.035, top.y - 0.08, (top.cz ?? 0) + top.rz + 0.012);
    return c;
  });
  p.pieces.push(
    hero(ctx)
      ? { pivot: 'pelvis', geo: mergeAll([bandRing({ ...top, y: top.y - 0.02 }, 0.07, 0.008, radialOf(ctx)), ...cords]), fabric: 'nylon', paint: 'accent', outline: false }
      : { pivot: 'pelvis', geo: bandRing({ ...top, y: top.y - 0.02 }, 0.07, 0.008, radialOf(ctx)), fabric: 'nylon', paint: 'color', outline: false },
  );
  return p.pieces;
});

const BAGGY_JEANS = def('baggyJeans', (ctx) => pants(ctx, { fabric: 'denim', paint: 'color', thighFit: 0.16, shinFit: 0.2 }).pieces);

const SHORTS = def('shorts', (ctx) => {
  const radial = radialOf(ctx);
  const r = bodyRings(ctx.frame, ctx.hipY);
  const pelvis = shellFromFrame(r.pelvis, [0, 1], 0.018, 0.05, radial);
  const pieces: GarmentPiece[] = [
    { pivot: 'pelvis', geo: pelvis.geo, fabric: 'denim', paint: 'color', outline: false, rings: pelvis.rings },
    { pivot: 'pelvis', geo: bandRing(pelvis.rings[pelvis.rings.length - 1], 0.05, 0.006, radial), fabric: 'denim', paint: 'color', outline: false },
    ...tights(ctx, 'mesh', 0x0e0a14),
  ];
  for (const [side] of SIDES) {
    const leg = shellFromFrame(r.thigh, [0, 0.55], 0.03, 0.12, radial);
    pieces.push({ pivot: `hip${side}`, geo: leg.geo, fabric: 'denim', paint: 'color', outline: false, rings: leg.rings });
    pieces.push({ pivot: `hip${side}`, geo: bandRing(leg.rings[leg.rings.length - 1], 0.04, 0.01, radial), fabric: 'denim', paint: 'color', outline: false });
    if (hero(ctx)) pieces.push({ pivot: `hip${side}`, geo: bandRing({ ...leg.rings[leg.rings.length - 1], y: leg.rings[leg.rings.length - 1].y - 0.03 }, 0.03, 0.004, radial), fabric: 'cotton', paint: 'fixed', fixedHex: 0xe8e2d6, outline: false }); // frayed cut-off hem
  }
  return pieces;
});

/** Pleated-look tartan mini skirt over opaque tights; drapes forward over the lap when seated. */
const PLAID_SKIRT = def('plaidSkirt', (ctx) => {
  const radial = radialOf(ctx);
  const r = bodyRings(ctx.frame, ctx.hipY);
  const [hx, hz] = ctx.frame.hips;
  const top = r.pelvis[r.pelvis.length - 1];
  const y0 = top.y;
  // seated: the skirt lies over the lap — front edge past the knees (0.80), back edge behind the hips
  const lap = (y: number, rx: number): LoftRing => {
    const front = 0.8;
    const back = -(hz + 0.03);
    return { y, rx, rz: (front - back) / 2, cz: (front + back) / 2 };
  };
  const rings: LoftRing[] = ctx.seated
    ? (() => {
        // lap sits on top of the horizontal thighs: hip pivot (hipY - 0.14) + thigh radius
        const lapY = Math.max(ctx.hipY, ctx.hipY - 0.14 + ctx.frame.legR * 1.12 + 0.012);
        return [
          { y: Math.max(y0, lapY + 0.06), rx: top.rx + 0.03, rz: top.rz + 0.03 },
          { y: lapY + 0.02, rx: top.rx + 0.03, rz: top.rz + 0.03 }, // stay under the tee hem before flaring
          lap(lapY, hx * 1.3 + 0.03),
          lap(lapY - 0.2, hx * 1.45 + 0.03),
        ];
      })()
    : [
        { y: y0, rx: top.rx + 0.03, rz: top.rz + 0.03 },
        { y: ctx.hipY - 0.02, rx: hx * 1.16 + 0.03, rz: hz * 1.2 + 0.03 },
        { y: ctx.hipY - 0.06 - ctx.frame.thighLen * 0.45, rx: hx * 1.5, rz: hz * 1.8 },
      ];
  const skirt = loftGeometry(rings, radial * 2);
  const stripeA = ringAt(rings, (rings[1].y + rings[2].y) / 2)!;
  const stripeB = ringAt(rings, rings[2].y + 0.04)!;
  return [
    { pivot: 'pelvis', geo: skirt, fabric: 'cotton', paint: 'color', outline: true, rings, drape: ctx.seated, enclosesThighs: true },
    // tartan stripes are hero detail; the waistband alone stays on low LOD, in the skirt color
    hero(ctx)
      ? { pivot: 'pelvis', geo: mergeAll([bandRing(stripeA, 0.025, 0.004, radial * 2), bandRing(stripeB, 0.02, 0.004, radial * 2), bandRing(rings[0], 0.045, 0.006, radial)]), fabric: 'cotton', paint: 'accent', outline: false, drape: ctx.seated }
      : { pivot: 'pelvis', geo: bandRing(rings[0], 0.045, 0.006, radial), fabric: 'cotton', paint: 'color', outline: false, drape: ctx.seated },
    ...tights(ctx, 'knit', 0x0e0a14),
  ];
});

export const BOTTOM_DEFS: GarmentDef[] = [RIPPED_JEANS, SKINNY_JEANS, LEATHER_PANTS, CARGO_PANTS, TRACK_PANTS, BAGGY_JEANS, SHORTS, PLAID_SKIRT];
