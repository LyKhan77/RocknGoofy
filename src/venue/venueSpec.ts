import type { QualityTier } from '../core/config';

export type PropKind =
  | 'amp-stack'
  | 'speaker-tower'
  | 'pyro-canister'
  | 'road-case'
  | 'monitor-wedge'
  | 'banner-pole'
  | 'confetti-cannon';

export interface VenuePropPlacement {
  readonly id: string;
  readonly kind: PropKind;
  readonly glbUrl?: string;
  readonly pos: readonly [number, number, number];
  readonly rotY: number;
  readonly targetHeight: number;
  readonly minTier: QualityTier;
}

export interface VenueSpec {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly name: string;
  readonly bannerTitle: string;
  readonly bannerSubtitle: string;
  readonly stageDeckY: number;
  readonly pyroNozzles: readonly (readonly [number, number, number])[];
  readonly confettiCannons: readonly (readonly [number, number, number])[];
  readonly props: readonly VenuePropPlacement[];
}

const TIER_RANK: Record<QualityTier, number> = { low: 0, medium: 1, high: 2, ultra: 3 };

export function isTierAtLeast(current: QualityTier, minTier: QualityTier): boolean {
  return TIER_RANK[current] >= TIER_RANK[minTier];
}

export const FESTIVAL_VENUE_SPEC: VenueSpec = {
  schemaVersion: 1,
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
  ],
};

export function validateVenueSpec(raw: unknown): VenueSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1) return null;
  if (typeof o.id !== 'string' || typeof o.name !== 'string') return null;
  if (!Array.isArray(o.props) || !Array.isArray(o.pyroNozzles)) return null;
  return o as unknown as VenueSpec;
}
