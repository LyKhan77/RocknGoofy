import type { QualityTier } from '../core/config';

export type PropKind =
  | 'amp-stack'
  | 'speaker-tower'
  | 'pyro-canister'
  | 'road-case'
  | 'monitor-wedge'
  | 'banner-pole'
  | 'confetti-cannon'
  | 'food-truck'
  | 'string-lights'
  | 'art-amp-knob'
  | 'art-pick-tower'
  | 'foh-tower'
  | 'scaffold'
  | 'delay-tower'
  | 'stage2-tent'
  | 'tour-bus'
  | 'trailer'
  | 'genset'
  | 'catering-tent';

export interface VenuePropPlacement {
  readonly id: string;
  readonly kind: PropKind;
  readonly glbUrl?: string;
  readonly pos: readonly [number, number, number];
  readonly rotY: number;
  readonly targetHeight: number;
  readonly minTier: QualityTier;
  /** [width along local X, depth along local Z] in metres; grounds props only. */
  readonly footprint?: readonly [number, number];
  /** Emissive eye-catcher that must stay out of the screen area behind the highway. */
  readonly bright?: boolean;
}

/** Festival grounds layout (spec 2026-12-14 §6.8). All positions are world metres. */
export interface VenueLayout {
  readonly groundY: number;
  readonly field: { readonly halfX: number; readonly zMin: number; readonly zMax: number };
  readonly apronRadius: number;
  readonly crowdArea: {
    readonly zMin: number;
    readonly zSplit: number;
    readonly zMax: number;
    readonly halfWNear: number;
    readonly halfWFar: number;
  };
  /** [x, z, radius] discs of small audience groups outside the main area (far LOD). */
  readonly crowdClusters: readonly (readonly [number, number, number])[];
  readonly clusterShare: number;
  /** Trampled dirt paths as [x1, z1, x2, z2] segments. */
  readonly paths: readonly (readonly [number, number, number, number])[];
  readonly pathWidth: number;
  readonly wheel: { readonly x: number; readonly z: number; readonly radius: number };
  readonly masts: readonly (readonly [number, number])[];
  readonly mountains: {
    readonly seed: number;
    readonly radii: readonly [number, number];
    readonly minH: number;
    readonly maxH: number;
  };
}

export interface VenueSpec {
  readonly schemaVersion: 2;
  readonly id: string;
  readonly name: string;
  readonly bannerTitle: string;
  readonly bannerSubtitle: string;
  readonly stageDeckY: number;
  readonly pyroNozzles: readonly (readonly [number, number, number])[];
  readonly confettiCannons: readonly (readonly [number, number, number])[];
  readonly props: readonly VenuePropPlacement[];
  readonly layout: VenueLayout;
}

const TIER_RANK: Record<QualityTier, number> = { low: 0, medium: 1, high: 2, ultra: 3 };

export function isTierAtLeast(current: QualityTier, minTier: QualityTier): boolean {
  return TIER_RANK[current] >= TIER_RANK[minTier];
}

export const FESTIVAL_VENUE_SPEC: VenueSpec = {
  schemaVersion: 2,
  id: 'festival',
  name: 'Festival Main Stage',
  bannerTitle: 'ROCK & GOOFY!!!',
  bannerSubtitle: 'W O R L D   T H R A S H   T O U R',
  stageDeckY: -2.2,
  pyroNozzles: [
    [-9.5, -0.6, -18.5],
    [9.5, -0.6, -18.5],
    [-4.8, -0.6, -18.0],
    [4.8, -0.6, -18.0],
  ],
  confettiCannons: [
    [-12.5, -1.0, -18.2],
    [12.5, -1.0, -18.2],
  ],
  props: [
    // Hero Genex GLB props: Amp Stacks flanking the stage backline
    { id: 'amp-l1', kind: 'amp-stack', glbUrl: './assets/models/amp-stack.glb', pos: [-12.2, -2.2, -29.5], rotY: 0.22, targetHeight: 5.4, minTier: 'low' },
    { id: 'amp-r1', kind: 'amp-stack', glbUrl: './assets/models/amp-stack.glb', pos: [12.2, -2.2, -29.5], rotY: -0.22, targetHeight: 5.4, minTier: 'low' },
    { id: 'amp-l2', kind: 'amp-stack', glbUrl: './assets/models/amp-stack.glb', pos: [-16.0, -2.2, -26.5], rotY: 0.42, targetHeight: 5.0, minTier: 'medium' },
    { id: 'amp-r2', kind: 'amp-stack', glbUrl: './assets/models/amp-stack.glb', pos: [16.0, -2.2, -26.5], rotY: -0.42, targetHeight: 5.0, minTier: 'medium' },

    // Hero Genex GLB props: Tall PA Speaker Towers flanking the truss
    { id: 'tower-l', kind: 'speaker-tower', glbUrl: './assets/models/speaker-tower.glb', pos: [-18.5, -2.2, -22.2], rotY: 0.16, targetHeight: 11.5, minTier: 'low' },
    { id: 'tower-r', kind: 'speaker-tower', glbUrl: './assets/models/speaker-tower.glb', pos: [18.5, -2.2, -22.2], rotY: -0.16, targetHeight: 11.5, minTier: 'low' },

    // Hero Genex GLB props: Pyro Flame Projectors aligned with pyroNozzles
    { id: 'pyro-l1', kind: 'pyro-canister', glbUrl: './assets/models/pyro-canister.glb', pos: [-9.5, -2.2, -18.5], rotY: 0.08, targetHeight: 1.65, minTier: 'low' },
    { id: 'pyro-r1', kind: 'pyro-canister', glbUrl: './assets/models/pyro-canister.glb', pos: [9.5, -2.2, -18.5], rotY: -0.08, targetHeight: 1.65, minTier: 'low' },
    { id: 'pyro-l2', kind: 'pyro-canister', glbUrl: './assets/models/pyro-canister.glb', pos: [-4.8, -2.2, -18.0], rotY: 0.0, targetHeight: 1.5, minTier: 'high' },
    { id: 'pyro-r2', kind: 'pyro-canister', glbUrl: './assets/models/pyro-canister.glb', pos: [4.8, -2.2, -18.0], rotY: 0.0, targetHeight: 1.5, minTier: 'high' },

    // Hero Genex GLB props: Road Flight Cases behind amps & stage wings
    { id: 'case-l1', kind: 'road-case', glbUrl: './assets/models/road-case.glb', pos: [-9.2, -2.2, -37.2], rotY: 0.28, targetHeight: 1.85, minTier: 'medium' },
    { id: 'case-r1', kind: 'road-case', glbUrl: './assets/models/road-case.glb', pos: [9.2, -2.2, -37.2], rotY: -0.34, targetHeight: 1.85, minTier: 'medium' },
    { id: 'case-l2', kind: 'road-case', glbUrl: './assets/models/road-case.glb', pos: [-17.5, -2.2, -33.8], rotY: 0.52, targetHeight: 1.65, minTier: 'high' },
    { id: 'case-r2', kind: 'road-case', glbUrl: './assets/models/road-case.glb', pos: [17.5, -2.2, -33.8], rotY: -0.45, targetHeight: 1.65, minTier: 'high' },

    // Procedural Art-Bible secondary festival props (0 cr, swappable via glbUrl later)
    { id: 'wedge-l', kind: 'monitor-wedge', pos: [-6.6, -2.2, -18.4], rotY: 0.18, targetHeight: 0.72, minTier: 'low' },
    { id: 'wedge-c', kind: 'monitor-wedge', pos: [0.2, -2.2, -18.2], rotY: 0.0, targetHeight: 0.72, minTier: 'low' },
    { id: 'wedge-r', kind: 'monitor-wedge', pos: [6.8, -2.2, -18.4], rotY: -0.18, targetHeight: 0.72, minTier: 'low' },
    { id: 'confetti-l', kind: 'confetti-cannon', pos: [-12.5, -2.2, -18.2], rotY: 0.25, targetHeight: 1.35, minTier: 'medium' },
    { id: 'confetti-r', kind: 'confetti-cannon', pos: [12.5, -2.2, -18.2], rotY: -0.25, targetHeight: 1.35, minTier: 'medium' },
    { id: 'banner-l', kind: 'banner-pole', pos: [-22.4, -7.2, -14.5], rotY: 0.24, targetHeight: 13.0, minTier: 'medium' },
    { id: 'banner-r', kind: 'banner-pole', pos: [22.4, -7.2, -14.5], rotY: -0.24, targetHeight: 13.0, minTier: 'medium' },
    // Festival grounds (spec 2026-12-14 §6.1): food row, art, FOH, delay towers, stage 2, backstage wings
    { id: 'food-1', kind: 'food-truck', pos: [-44, -7.2, 0], rotY: Math.PI / 2, targetHeight: 3.4, footprint: [7, 3], minTier: 'medium', glbUrl: './assets/models/food-truck.glb' },
    { id: 'food-2', kind: 'food-truck', pos: [-46, -7.2, 14], rotY: Math.PI / 2, targetHeight: 3.4, footprint: [7, 3], minTier: 'medium', glbUrl: './assets/models/food-truck.glb' },
    { id: 'food-3', kind: 'food-truck', pos: [-44, -7.2, 28], rotY: Math.PI / 2, targetHeight: 3.4, footprint: [7, 3], minTier: 'medium', glbUrl: './assets/models/food-truck.glb' },
    { id: 'food-4', kind: 'food-truck', pos: [-47, -7.2, 41], rotY: Math.PI / 2, targetHeight: 3.4, footprint: [7, 3], minTier: 'high', glbUrl: './assets/models/food-truck.glb' },
    { id: 'lights-1', kind: 'string-lights', pos: [-38, -7.2, 13], rotY: 0, targetHeight: 5, footprint: [1, 12], minTier: 'medium', bright: true },
    { id: 'lights-2', kind: 'string-lights', pos: [-38, -7.2, 27], rotY: 0, targetHeight: 5, footprint: [1, 12], minTier: 'medium', bright: true },
    { id: 'lights-3', kind: 'string-lights', pos: [-38, -7.2, 41], rotY: 0, targetHeight: 5, footprint: [1, 12], minTier: 'medium', bright: true },
    { id: 'art-knob', kind: 'art-amp-knob', pos: [44, -7.2, 16], rotY: -Math.PI / 2, targetHeight: 9, footprint: [8, 8], minTier: 'medium', glbUrl: './assets/models/art-amp-knob.glb', bright: true },
    { id: 'art-pick', kind: 'art-pick-tower', pos: [48, -7.2, 30], rotY: 0, targetHeight: 16, footprint: [6, 6], minTier: 'medium', glbUrl: './assets/models/art-pick-tower.glb', bright: true },
    { id: 'foh', kind: 'foh-tower', pos: [10, -7.2, 35], rotY: Math.PI, targetHeight: 8, footprint: [6, 5], minTier: 'low', glbUrl: './assets/models/foh-tower.glb' },
    { id: 'scaffold-l', kind: 'scaffold', pos: [-22, -7.2, 25], rotY: 0, targetHeight: 4, footprint: [3, 3], minTier: 'low' },
    { id: 'scaffold-r', kind: 'scaffold', pos: [22, -7.2, 25], rotY: 0, targetHeight: 4, footprint: [3, 3], minTier: 'low' },
    { id: 'delay-l', kind: 'delay-tower', pos: [-22, -3.2, 25], rotY: 0, targetHeight: 8, footprint: [2.4, 2.4], minTier: 'low', glbUrl: './assets/models/speaker-tower.glb' },
    { id: 'delay-r', kind: 'delay-tower', pos: [22, -3.2, 25], rotY: 0, targetHeight: 8, footprint: [2.4, 2.4], minTier: 'low', glbUrl: './assets/models/speaker-tower.glb' },
    { id: 'tent2', kind: 'stage2-tent', pos: [-82, -7.2, 48], rotY: Math.PI / 2, targetHeight: 14, footprint: [26, 20], minTier: 'medium', glbUrl: './assets/models/stage2-tent.glb', bright: true },
    { id: 'bus-1', kind: 'tour-bus', pos: [-34, -7.2, -58], rotY: 0, targetHeight: 3.8, footprint: [3, 13], minTier: 'high', glbUrl: './assets/models/tour-bus.glb' },
    { id: 'bus-2', kind: 'tour-bus', pos: [36, -7.2, -60], rotY: 0, targetHeight: 3.8, footprint: [3, 13], minTier: 'high', glbUrl: './assets/models/tour-bus.glb' },
    { id: 'trailer-1', kind: 'trailer', pos: [-44, -7.2, -42], rotY: 0, targetHeight: 3.6, footprint: [3, 10], minTier: 'high' },
    { id: 'trailer-2', kind: 'trailer', pos: [44, -7.2, -46], rotY: 0, targetHeight: 3.6, footprint: [3, 10], minTier: 'high' },
    { id: 'genset-1', kind: 'genset', pos: [-28, -7.2, -50], rotY: 0, targetHeight: 2.4, footprint: [2.5, 4], minTier: 'high' },
    { id: 'genset-2', kind: 'genset', pos: [28, -7.2, -52], rotY: 0, targetHeight: 2.4, footprint: [2.5, 4], minTier: 'high' },
    { id: 'catering', kind: 'catering-tent', pos: [-48, -7.2, -72], rotY: 0, targetHeight: 4, footprint: [10, 8], minTier: 'high' },
  ],
  layout: {
    groundY: -7.2,
    field: { halfX: 110, zMin: -100, zMax: 100 },
    apronRadius: 235,
    crowdArea: { zMin: -10.5, zSplit: 18, zMax: 75, halfWNear: 18, halfWFar: 30 },
    crowdClusters: [[-33, 6, 4], [-33, 26, 4], [33, 18, 4]],
    clusterShare: 0.06,
    paths: [[-20, 14, -42, 14], [-22, 42, -70, 46], [22, 14, 39, 16], [24, 46, 52, 52], [0, 75, 0, 100]],
    pathWidth: 6,
    wheel: { x: 62, z: 58, radius: 22 },
    masts: [[-70, 62], [72, 70], [-46, 92], [46, 92]],
    mountains: { seed: 0x5eed, radii: [245, 278], minH: 10, maxH: 46 },
  },
};

export function validateVenueSpec(raw: unknown): VenueSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 2) return null;
  if (!o.layout || typeof o.layout !== 'object') return null;
  if (typeof o.id !== 'string' || typeof o.name !== 'string') return null;
  if (!Array.isArray(o.props) || !Array.isArray(o.pyroNozzles)) return null;
  return o as unknown as VenueSpec;
}
