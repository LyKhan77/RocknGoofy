import * as THREE from 'three';
import { bodyRings } from '../body/bodyMesh';
import { loftGeometry, offsetRings, ringAt, type LoftRing } from '../body/loft';
import type { TopId } from '../characterSpec';
import { mergeParts } from '../../render/utils';
import { bandRing, shellFromFrame, sliceRings, vAtY } from './shell';
import type { FabricKind, GarmentContext, GarmentDef, GarmentPiece } from './types';

type Paint = GarmentPiece['paint'];
const radialOf = (ctx: GarmentContext): number => (ctx.lod === 'hero' ? 18 : 8);
const hero = (ctx: GarmentContext): boolean => ctx.lod === 'hero';
const GOLD = 0xd4a640;
const CHROME = 0xcfd8e3;

/** Torso shell from hemY to topY (torso space), optionally an open arc (jacket front). */
function torsoShell(ctx: GarmentContext, hemY: number, topY: number, offset: number, fit: number, arc?: [number, number]): { geo: THREE.BufferGeometry; rings: LoftRing[] } {
  const r = bodyRings(ctx.frame, ctx.hipY).torso;
  // hem flare: cloth falls slightly wider over the waistband so a twisting torso never drags it through
  const rings = offsetRings(sliceRings(r, [vAtY(r, hemY), vAtY(r, topY)]), offset, fit).map((ring) => {
    // full flare up to hem + 0.05 (side-bend lifts one side of the waistband), tapering out by hem + 0.12
    const w = Math.min(1, Math.max(0, 1 - (ring.y - hemY - 0.05) / 0.07));
    if (w === 0) return ring;
    // deep enough to contain the waist ellipse rotated by the idle twist (±0.32 rad): z-extent √((rx·sinθ)² + (rz·cosθ)²)
    const twistDepth = Math.hypot(ring.rx * Math.sin(0.32), ring.rz * Math.cos(0.32));
    return { ...ring, rx: ring.rx + (0.015 + 0.03 * ring.rx) * w, rz: Math.max(ring.rz + 0.015 * w, ring.rz + (twistDepth - ring.rz + 0.012) * w) };
  });
  return { geo: loftGeometry(rings, radialOf(ctx), {}, arc), rings };
}

/** Point on the front of a shell ellipse at height y and lateral x, lifted along +Z. */
function front(rings: LoftRing[], y: number, x: number, lift = 0.004): THREE.Vector3 {
  const r = ringAt(rings, y) ?? rings[Math.floor(rings.length / 2)];
  const k = Math.max(0, 1 - ((x - (r.cx ?? 0)) / r.rx) ** 2);
  return new THREE.Vector3(x, y, (r.cz ?? 0) + r.rz * Math.sqrt(k) + lift);
}

/** Flat 2D shape wrapped onto the front ellipse of a shell, centred at (cx, cy). */
function wrapShape(shape: THREE.Shape, rings: LoftRing[], cx: number, cy: number, scale = 1, lift = 0.004): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(shape);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const p = front(rings, cy + pos.getY(i) * scale, cx + pos.getX(i) * scale, lift);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

const poly = (pts: [number, number][]): THREE.Shape => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  return s;
};
const BURST = poly([[0, 0.13], [0.035, 0.04], [0.11, 0.09], [0.06, 0], [0.13, -0.05], [0.04, -0.03], [0.02, -0.12], [-0.03, -0.04], [-0.12, -0.08], [-0.06, 0.01], [-0.11, 0.08], [-0.03, 0.05]]);
const FLOWER = (() => {
  const s = new THREE.Shape();
  for (let k = 0; k <= 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const rr = 0.035 * (0.55 + 0.45 * Math.abs(Math.cos(a * 2.5)));
    if (k === 0) s.moveTo(rr * Math.cos(a), rr * Math.sin(a));
    else s.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  return s;
})();
const RECT = (w: number, h: number): THREE.Shape => poly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]);

/** Small solids positioned on the shell front (studs, buttons, snaps). */
function dots(points: THREE.Vector3[], make: () => THREE.BufferGeometry): THREE.BufferGeometry[] {
  return points.map((p) => {
    const g = make();
    g.rotateX(Math.PI / 2);
    g.translate(p.x, p.y, p.z);
    return g;
  });
}

const IDENT = new THREE.Matrix4();
const mergeAll = (geos: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeParts(geos.map((geo) => ({ geo, matrix: IDENT })));

interface SleeveOpts { upperV: number; foreV?: number; offset: number; fit: number; fabric: FabricKind; paint: Paint; cuff?: { fabric: FabricKind; paint: Paint } }

/** Sleeves on both arms: upper arm shell [0, upperV] and optional forearm shell to foreV, with hem/cuff bands. */
function sleeves(ctx: GarmentContext, o: SleeveOpts): GarmentPiece[] {
  const radial = radialOf(ctx);
  const r = bodyRings(ctx.frame, ctx.hipY);
  const out: GarmentPiece[] = [];
  for (const side of ['R', 'L'] as const) {
    const up = shellFromFrame(r.upperArm, [0, o.upperV], o.offset, o.fit, radial, { start: true });
    out.push({ pivot: `sh${side}`, geo: up.geo, fabric: o.fabric, paint: o.paint, outline: false, rings: up.rings });
    if (o.foreV) {
      const fore = shellFromFrame(r.foreArm, [vAtY(r.foreArm, 0.03), o.foreV], o.offset, o.fit, radial);
      out.push({ pivot: `el${side}`, geo: fore.geo, fabric: o.fabric, paint: o.paint, outline: false, rings: fore.rings });
      const c = hero(ctx) ? (o.cuff ?? { fabric: o.fabric, paint: o.paint }) : { fabric: o.fabric, paint: o.paint }; // low LOD: cuff merges into the sleeve
      out.push({ pivot: `el${side}`, geo: bandRing(fore.rings[fore.rings.length - 1], 0.04, 0.008, radial), fabric: c.fabric, paint: c.paint, outline: false });
    } else {
      const c = o.cuff ?? { fabric: o.fabric, paint: o.paint };
      out.push({ pivot: `sh${side}`, geo: bandRing(up.rings[up.rings.length - 1], 0.03, 0.008, radial), fabric: c.fabric, paint: c.paint, outline: false });
    }
  }
  return out;
}

const teeCoverage = (ctx: GarmentContext, hemY: number, topY: number) => {
  const t = bodyRings(ctx.frame, ctx.hipY).torso;
  return { torso: [vAtY(t, hemY), vAtY(t, topY)] as [number, number] };
};

/** Every TOP shares the waistband-safe hem: offset ≥ 0.03, fit ≥ 0.09 (drummer lean, see Task 8). */
const HEM = -0.02;

function def(id: TopId, coverage: GarmentDef['coverage'], build: (ctx: GarmentContext) => GarmentPiece[]): GarmentDef {
  return { id, segment: 'top', coverage, build };
}

export const BAND_TEE = def(
  'bandTee',
  (ctx) => ({ ...teeCoverage(ctx, HEM, 0.93 * ctx.frame.torsoLen), upperArm: [0, 0.5] }),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const radial = radialOf(ctx);
    const t = torsoShell(ctx, HEM, 0.93 * L, 0.03, 0.09);
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: t.geo, fabric: 'cotton', paint: 'color', outline: true, rings: t.rings },
      { pivot: 'torso', geo: bandRing(t.rings[0], 0.035, 0.008, radial), fabric: 'cotton', paint: 'color', outline: false },
      { pivot: 'torso', geo: bandRing(t.rings[t.rings.length - 1], 0.035, 0.012, radial), fabric: 'cotton', paint: 'color', outline: false },
      ...sleeves(ctx, { upperV: 0.5, offset: 0.026, fit: 0.16, fabric: 'cotton', paint: 'color' }),
    ];
    if (hero(ctx)) pieces.push({ pivot: 'torso', geo: wrapShape(BURST, t.rings, 0, 0.56 * L, 1.7 * Math.min(1, L / 0.84)), fabric: 'cotton', paint: 'accent', outline: false });
    return pieces;
  },
);

const LEATHER_JACKET = def(
  'leatherJacket',
  (ctx) => ({ ...teeCoverage(ctx, HEM, 0.95 * ctx.frame.torsoLen), upperArm: [0, 1], foreArm: [0, 0.88] }),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const radial = radialOf(ctx);
    const inner = torsoShell(ctx, HEM, 0.93 * L, 0.03, 0.09);
    const jacket = torsoShell(ctx, HEM - 0.03, 0.95 * L, 0.05, 0.15, [0.31, 1.19]);
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: inner.geo, fabric: 'cotton', paint: 'accent', outline: false, rings: inner.rings },
      { pivot: 'torso', geo: jacket.geo, fabric: 'leather', paint: 'color', outline: true, rings: jacket.rings },
      { pivot: 'torso', geo: bandRing(jacket.rings[jacket.rings.length - 1], 0.05, 0.012, radial), fabric: 'leather', paint: 'color', outline: false },
      ...sleeves(ctx, { upperV: 1, foreV: 0.88, offset: 0.034, fit: 0.12, fabric: 'leather', paint: 'color' }),
    ];
    if (hero(ctx)) {
      const lapels: THREE.BufferGeometry[] = [];
      for (const sx of [-1, 1]) lapels.push(wrapShape(poly([[0, 0.12], [sx * 0.11, 0.02], [sx * 0.05, -0.1], [0, -0.06]]), jacket.rings, sx * 0.09, 0.78 * L, 1, 0.012));
      pieces.push({ pivot: 'torso', geo: mergeAll(lapels), fabric: 'leather', paint: 'color', outline: false });
      const zips: THREE.Vector3[] = [];
      for (let y = HEM; y < 0.72 * L; y += 0.03) for (const sx of [-1, 1]) zips.push(front(jacket.rings, y, sx * 0.075, 0.006));
      pieces.push({ pivot: 'torso', geo: mergeAll(dots(zips, () => new THREE.BoxGeometry(0.014, 0.006, 0.014))), fabric: 'metal', paint: 'fixed', fixedHex: CHROME, outline: false });
    }
    return pieces;
  },
);

const STUDDED_VEST = def(
  'studdedVest',
  (ctx) => teeCoverage(ctx, HEM, 0.93 * ctx.frame.torsoLen),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const radial = radialOf(ctx);
    const v = torsoShell(ctx, HEM, 0.93 * L, 0.03, 0.09);
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: v.geo, fabric: 'denim', paint: 'color', outline: true, rings: v.rings },
      { pivot: 'torso', geo: bandRing(v.rings[v.rings.length - 1], 0.04, 0.01, radial), fabric: 'denim', paint: 'color', outline: false },
    ];
    if (hero(ctx)) {
      const studs: THREE.Vector3[] = [];
      // dense stud field over both front panels (ref: top-sheet.png)
      for (let row = 0; row < 7; row++) for (const sx of [-1, 1]) for (let col = 0; col < 4; col++) studs.push(front(v.rings, (0.1 + row * 0.11) * L, sx * (0.05 + col * 0.055), 0.006));
      pieces.push({ pivot: 'torso', geo: mergeAll(dots(studs, () => new THREE.ConeGeometry(0.013, 0.022, 4))), fabric: 'metal', paint: 'fixed', fixedHex: CHROME, outline: false });
      pieces.push({ pivot: 'torso', geo: mergeAll([wrapShape(RECT(0.1, 0.08), v.rings, 0.13, 0.42 * L), wrapShape(RECT(0.08, 0.06), v.rings, -0.12, 0.3 * L)]), fabric: 'canvas', paint: 'accent', outline: false });
    }
    return pieces;
  },
);

function hoodieBody(ctx: GarmentContext): { pieces: GarmentPiece[]; shell: ReturnType<typeof torsoShell> } {
  const L = ctx.frame.torsoLen;
  const radial = radialOf(ctx);
  const h = torsoShell(ctx, HEM - 0.03, 0.95 * L, 0.04, 0.15);
  const top = h.rings[h.rings.length - 1];
  const hood = loftGeometry(
    [
      { ...top, y: top.y - 0.08, rx: top.rx + 0.02, rz: top.rz + 0.03 },
      { ...top, y: top.y + 0.02, rx: top.rx + 0.07, rz: top.rz + 0.09 },
      { ...top, y: top.y + 0.09, rx: top.rx + 0.03, rz: top.rz + 0.05 },
    ],
    radial,
    {},
    [0.55, 0.95],
  );
  const pieces: GarmentPiece[] = [
    { pivot: 'torso', geo: h.geo, fabric: 'knit', paint: 'color', outline: true, rings: h.rings },
    { pivot: 'torso', geo: mergeAll([bandRing(h.rings[0], 0.05, 0.01, radial), hood]), fabric: 'knit', paint: 'color', outline: false },
    ...sleeves(ctx, { upperV: 1, foreV: 0.86, offset: 0.034, fit: 0.16, fabric: 'knit', paint: 'color' }),
  ];
  if (hero(ctx)) {
    pieces.push({ pivot: 'torso', geo: wrapShape(poly([[-0.14, -0.07], [0.14, -0.07], [0.1, 0.07], [-0.1, 0.07]]), h.rings, 0, 0.18 * L, 1, 0.007), fabric: 'knit', paint: 'color', outline: false });
    const strings: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const p = front(h.rings, 0.86 * L, sx * 0.045, 0.01);
      const s = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 5);
      s.translate(p.x, p.y - 0.08, p.z);
      strings.push(s);
    }
    pieces.push({ pivot: 'torso', geo: mergeAll(strings), fabric: 'cotton', paint: 'accent', outline: false });
  }
  return { pieces, shell: h };
}

const hoodieCoverage: GarmentDef['coverage'] = (ctx) => ({ ...teeCoverage(ctx, HEM, 0.95 * ctx.frame.torsoLen), upperArm: [0, 1], foreArm: [0, 0.86] });
const HOODIE = def('hoodie', hoodieCoverage, (ctx) => hoodieBody(ctx).pieces);

const DINO_HOODIE = def('dinoHoodie', hoodieCoverage, (ctx) => {
  const L = ctx.frame.torsoLen;
  const { pieces, shell } = hoodieBody(ctx);
  const spikes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const y = (0.2 + k * 0.17) * L;
    const r = ringAt(shell.rings, y) ?? shell.rings[0];
    const c = new THREE.ConeGeometry(0.045 - k * 0.004, 0.11, 4);
    c.rotateX(-Math.PI / 2);
    c.translate(0, y, (r.cz ?? 0) - r.rz - 0.04);
    spikes.push(c);
  }
  pieces.push({ pivot: 'torso', geo: mergeAll(spikes), fabric: 'knit', paint: 'accent', outline: false });
  const base = ringAt(shell.rings, 0.04) ?? shell.rings[0];
  const tail = new THREE.ConeGeometry(0.07, 0.34, 8);
  tail.rotateX(-Math.PI / 2 - 0.5);
  tail.translate(0, 0.0, (base.cz ?? 0) - base.rz - 0.12);
  pieces.push({ pivot: 'torso', geo: tail, fabric: 'knit', paint: 'color', outline: false });
  return pieces;
});

const HAWAIIAN = def(
  'hawaiian',
  (ctx) => ({ ...teeCoverage(ctx, HEM, 0.9 * ctx.frame.torsoLen), upperArm: [0, 0.45] }),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const t = torsoShell(ctx, HEM, 0.9 * L, 0.03, 0.11);
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: t.geo, fabric: 'cotton', paint: 'color', outline: true, rings: t.rings },
      ...sleeves(ctx, { upperV: 0.45, offset: 0.03, fit: 0.28, fabric: 'cotton', paint: 'color' }),
    ];
    const collar: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) collar.push(wrapShape(poly([[0, 0.05], [sx * 0.14, 0.07], [sx * 0.08, -0.08]]), t.rings, sx * 0.04, 0.84 * L, 1, 0.01));
    pieces.push({ pivot: 'torso', geo: mergeAll(collar), fabric: 'cotton', paint: 'color', outline: false });
    if (hero(ctx)) {
      const flowers = [[-0.18, 0.2], [0.16, 0.3], [-0.06, 0.5], [0.2, 0.62], [-0.2, 0.7], [0.08, 0.12], [-0.12, 0.38]].map(([x, y]) => wrapShape(FLOWER, t.rings, x, y * L));
      flowers.push(wrapShape(RECT(0.02, 0.8 * L), t.rings, 0, 0.42 * L, 1, 0.005));
      pieces.push({ pivot: 'torso', geo: mergeAll(flowers), fabric: 'cotton', paint: 'accent', outline: false });
    }
    return pieces;
  },
);

const RAVER_MESH = def(
  'raverMesh',
  (ctx) => ({ ...teeCoverage(ctx, 0.38 * ctx.frame.torsoLen, 0.92 * ctx.frame.torsoLen), upperArm: [0, 0.45] }),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const radial = radialOf(ctx);
    const m = torsoShell(ctx, 0.38 * L, 0.92 * L, 0.014, 0.02);
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: m.geo, fabric: 'mesh', paint: 'color', outline: true, rings: m.rings },
      ...sleeves(ctx, { upperV: 0.45, offset: 0.014, fit: 0.06, fabric: 'mesh', paint: 'color' }),
    ];
    const band = ringAt(m.rings, 0.6 * L) ?? m.rings[1];
    const harness: THREE.BufferGeometry[] = [bandRing(band, 0.03, 0.012, radial)];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const strap = new THREE.BoxGeometry(0.03, 0.34 * L, 0.01);
        const r = ringAt(m.rings, 0.76 * L) ?? band;
        strap.translate(sx * 0.13, 0.76 * L, sz * ((r.cz ?? 0) * sz + r.rz + 0.012));
        harness.push(strap);
      }
    }
    pieces.push({ pivot: 'torso', geo: mergeAll(harness), fabric: 'nylon', paint: 'accent', outline: false });
    if (hero(ctx)) {
      const ring = new THREE.TorusGeometry(0.03, 0.007, 6, 14);
      const p = front(m.rings, 0.6 * L, 0, 0.018);
      ring.translate(p.x, p.y, p.z);
      pieces.push({ pivot: 'torso', geo: ring, fabric: 'metal', paint: 'fixed', fixedHex: CHROME, outline: false });
    }
    return pieces;
  },
);

const VARSITY = def(
  'varsity',
  (ctx) => ({ ...teeCoverage(ctx, HEM, 0.95 * ctx.frame.torsoLen), upperArm: [0, 1], foreArm: [0, 0.86] }),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const radial = radialOf(ctx);
    const j = torsoShell(ctx, HEM - 0.03, 0.95 * L, 0.045, 0.13);
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: j.geo, fabric: 'knit', paint: 'color', outline: true, rings: j.rings },
      { pivot: 'torso', geo: mergeAll([bandRing(j.rings[0], 0.05, 0.01, radial), bandRing(j.rings[j.rings.length - 1], 0.045, 0.012, radial)]), fabric: 'knit', paint: 'accent', outline: false },
      ...sleeves(ctx, { upperV: 1, foreV: 0.86, offset: 0.036, fit: 0.13, fabric: 'leather', paint: 'accent', cuff: { fabric: 'knit', paint: 'color' } }),
    ];
    if (hero(ctx)) {
      const snaps = [0.12, 0.3, 0.48, 0.66].map((y) => front(j.rings, y * L, 0, 0.006));
      pieces.push({ pivot: 'torso', geo: mergeAll(dots(snaps, () => new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10))), fabric: 'metal', paint: 'fixed', fixedHex: CHROME, outline: false });
      pieces.push({ pivot: 'torso', geo: wrapShape(BURST, j.rings, -0.14, 0.62 * L, 0.6, 0.006), fabric: 'knit', paint: 'accent', outline: false }); // chenille patch shares the rib-band material
    }
    return pieces;
  },
);

const TANK_TOP = def(
  'tankTop',
  (ctx) => teeCoverage(ctx, HEM, 0.86 * ctx.frame.torsoLen),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const t = torsoShell(ctx, HEM, 0.86 * L, 0.03, 0.09);
    const top = t.rings[t.rings.length - 1];
    const straps: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const s = new THREE.TorusGeometry((top.rz + 0.02) * 0.95, 0.016, 5, 10, Math.PI);
      s.rotateY(Math.PI / 2);
      s.translate(sx * 0.15, top.y, top.cz ?? 0);
      straps.push(s);
    }
    return [
      { pivot: 'torso', geo: t.geo, fabric: 'knit', paint: 'color', outline: true, rings: t.rings },
      { pivot: 'torso', geo: mergeAll(straps), fabric: 'knit', paint: 'color', outline: false },
    ];
  },
);

const GAKURAN = def(
  'gakuran',
  (ctx) => ({ ...teeCoverage(ctx, -0.06, 0.95 * ctx.frame.torsoLen), upperArm: [0, 1], foreArm: [0, 0.88] }),
  (ctx) => {
    const L = ctx.frame.torsoLen;
    const radial = radialOf(ctx);
    const g = torsoShell(ctx, -0.06, 0.95 * L, 0.045, 0.1);
    const top = g.rings[g.rings.length - 1];
    const pieces: GarmentPiece[] = [
      { pivot: 'torso', geo: g.geo, fabric: 'knit', paint: 'color', outline: true, rings: g.rings },
      { pivot: 'torso', geo: bandRing({ ...top, y: top.y + 0.03 }, 0.08, 0.02, radial), fabric: 'knit', paint: 'color', outline: false },
      ...sleeves(ctx, { upperV: 1, foreV: 0.88, offset: 0.034, fit: 0.1, fabric: 'knit', paint: 'color' }),
    ];
    if (hero(ctx)) {
      const buttons = [0.06, 0.24, 0.42, 0.6, 0.78].map((y) => front(g.rings, y * L, 0, 0.008));
      pieces.push({ pivot: 'torso', geo: mergeAll(dots(buttons, () => new THREE.SphereGeometry(0.016, 8, 6))), fabric: 'metal', paint: 'fixed', fixedHex: GOLD, outline: false });
    }
    return pieces;
  },
);

export const TOP_DEFS: GarmentDef[] = [BAND_TEE, LEATHER_JACKET, STUDDED_VEST, HOODIE, HAWAIIAN, RAVER_MESH, VARSITY, TANK_TOP, GAKURAN, DINO_HOODIE];
