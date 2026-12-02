import { ART_PALETTE_TINTS } from '../characters/characterSpec';

export type GuitarBodyKind = 'double-cut' | 'single-cut' | 'v-body' | 'zap';
export type GuitarFinishKind = 'solid' | 'burst' | 'sparkle' | 'matte' | 'pearl' | 'gold-top';
export type GuitarHardwareKind = 'chrome' | 'gold' | 'black';
export type PickguardKind = 'none' | 'white' | 'black' | 'tortoise';

export interface GuitarSpec {
  schemaVersion: 1;
  body: GuitarBodyKind;
  finish: {
    kind: GuitarFinishKind;
    primary: number;
    secondary?: number;
  };
  hardware: GuitarHardwareKind;
  pickguard: PickguardKind;
  strapColor: number;
}

export type NeckSurfaceKind = 'rosewood' | 'maple' | 'neon' | 'carbon';
export type NeckInlayKind = 'dot' | 'block' | 'skull' | 'bolt';

export interface NeckSkin {
  schemaVersion: 1;
  surface: NeckSurfaceKind;
  inlay: NeckInlayKind;
  laneColors: [string, string, string, string, string];
  fretGlow: boolean;
}

export const GUITAR_BODIES: readonly GuitarBodyKind[] = ['double-cut', 'single-cut', 'v-body', 'zap'];
export const GUITAR_FINISHES: readonly GuitarFinishKind[] = ['solid', 'burst', 'sparkle', 'matte', 'pearl', 'gold-top'];
export const GUITAR_HARDWARE: readonly GuitarHardwareKind[] = ['chrome', 'gold', 'black'];
export const PICKGUARDS: readonly PickguardKind[] = ['none', 'white', 'black', 'tortoise'];

export const NECK_SURFACES: readonly NeckSurfaceKind[] = ['rosewood', 'maple', 'neon', 'carbon'];
export const NECK_INLAYS: readonly NeckInlayKind[] = ['dot', 'block', 'skull', 'bolt'];

/** Art Bible §2 Okabe-Ito colorblind-safe default + classic stadium palette presets. */
export const LANE_COLOR_PRESETS: Record<'okabeIto' | 'stadium' | 'neon', [string, string, string, string, string]> = {
  okabeIto: ['#e69f00', '#56b4e9', '#009e73', '#f0e442', '#d55e00'],
  stadium:  ['#467599', '#ba1200', '#f2f4f3', '#e5a93b', '#00d2ff'],
  neon:     ['#ff2e93', '#ffe600', '#19e3ff', '#f4efe6', '#ff3d2e'],
};

export const DEFAULT_GUITAR_SPEC: GuitarSpec = {
  schemaVersion: 1,
  body: 'double-cut',
  finish: { kind: 'solid', primary: 2, secondary: 3 },
  hardware: 'chrome',
  pickguard: 'white',
  strapColor: 0,
};

export const DEFAULT_NECK_SKIN: NeckSkin = {
  schemaVersion: 1,
  surface: 'rosewood',
  inlay: 'dot',
  laneColors: [...LANE_COLOR_PRESETS.stadium] as [string, string, string, string, string],
  fretGlow: false,
};

export function cloneGuitarSpec(spec: GuitarSpec): GuitarSpec {
  return { ...spec, finish: { ...spec.finish } };
}

export function cloneNeckSkin(skin: NeckSkin): NeckSkin {
  return { ...skin, laneColors: [...skin.laneColors] as [string, string, string, string, string] };
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function validateGuitarSpec(raw: unknown): GuitarSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1) return null;
  if (!GUITAR_BODIES.includes(o.body as GuitarBodyKind)) return null;
  if (!GUITAR_HARDWARE.includes(o.hardware as GuitarHardwareKind)) return null;
  if (!PICKGUARDS.includes(o.pickguard as PickguardKind)) return null;
  if (typeof o.strapColor !== 'number' || o.strapColor < 0 || o.strapColor >= ART_PALETTE_TINTS.length) {
    return null;
  }

  const fin = o.finish as Record<string, unknown> | undefined;
  if (!fin || !GUITAR_FINISHES.includes(fin.kind as GuitarFinishKind)) return null;
  if (typeof fin.primary !== 'number' || fin.primary < 0 || fin.primary >= ART_PALETTE_TINTS.length) {
    return null;
  }
  const sec = fin.secondary;
  if (sec !== undefined && (typeof sec !== 'number' || sec < 0 || sec >= ART_PALETTE_TINTS.length)) {
    return null;
  }

  return {
    schemaVersion: 1,
    body: o.body as GuitarBodyKind,
    finish: {
      kind: fin.kind as GuitarFinishKind,
      primary: Math.floor(fin.primary),
      secondary: sec !== undefined ? Math.floor(sec) : undefined,
    },
    hardware: o.hardware as GuitarHardwareKind,
    pickguard: o.pickguard as PickguardKind,
    strapColor: Math.floor(o.strapColor),
  };
}

export function validateNeckSkin(raw: unknown): NeckSkin | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1) return null;
  if (!NECK_SURFACES.includes(o.surface as NeckSurfaceKind)) return null;
  if (!NECK_INLAYS.includes(o.inlay as NeckInlayKind)) return null;
  if (typeof o.fretGlow !== 'boolean') return null;
  if (!Array.isArray(o.laneColors) || o.laneColors.length !== 5) return null;
  if (!o.laneColors.every((c) => typeof c === 'string' && HEX_RE.test(c))) return null;

  return {
    schemaVersion: 1,
    surface: o.surface as NeckSurfaceKind,
    inlay: o.inlay as NeckInlayKind,
    laneColors: [...(o.laneColors as string[])] as [string, string, string, string, string],
    fretGlow: o.fretGlow,
  };
}

export function parseHexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}
