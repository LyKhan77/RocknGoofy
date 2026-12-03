import type { QualityMode, QualityProfile, QualityTier } from '../core/config';

export const TIER_ORDER: readonly QualityTier[] = ['low', 'medium', 'high', 'ultra'];

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  low: {
    tier: 'low',
    garmentMaterial: 'toon',
    targetFps: 30,
    renderScale: { min: 0.60, max: 0.67 },
    maxDpr: 1.0,
    msaaSamples: 0,
    bloom: 'off',
    bloomRadius: 1.0,
    crowd: { featured: 10, instanced: 300, far: 0, updateEvery: 3 },
    phones: 200,
    stars: 200,
    palms: 16,
    wheelChase: false,
    glows: false,
    ledHz: 5,
    dynamicLights: 2,
    blinders: false,
  },
  medium: {
    tier: 'medium',
    garmentMaterial: 'pbr',
    targetFps: 60,
    renderScale: { min: 0.65, max: 0.85 },
    maxDpr: 1.25,
    msaaSamples: 0,
    bloom: 'half',
    bloomRadius: 1.4,
    crowd: { featured: 25, instanced: 700, far: 1500, updateEvery: 2 },
    phones: 500,
    stars: 350,
    palms: 24,
    wheelChase: true,
    glows: false,
    ledHz: 10,
    dynamicLights: 4,
    blinders: false,
  },
  high: {
    tier: 'high',
    garmentMaterial: 'pbrMapped',
    targetFps: 60,
    renderScale: { min: 0.70, max: 1.0 },
    maxDpr: 1.5,
    msaaSamples: 0,
    bloom: 'full',
    bloomRadius: 1.4,
    crowd: { featured: 40, instanced: 1200, far: 4000, updateEvery: 1 },
    phones: 900,
    stars: 500,
    palms: 36,
    wheelChase: true,
    glows: true,
    ledHz: 15,
    dynamicLights: 6,
    blinders: true,
  },
  ultra: {
    tier: 'ultra',
    garmentMaterial: 'pbrMapped',
    targetFps: 60,
    renderScale: { min: 0.80, max: 1.0 },
    maxDpr: 2.0,
    msaaSamples: 4,
    bloom: 'full',
    bloomRadius: 2.0,
    crowd: { featured: 60, instanced: 1500, far: 6000, updateEvery: 1 },
    phones: 1200,
    stars: 500,
    palms: 36,
    wheelChase: true,
    glows: true,
    ledHz: 15,
    dynamicLights: 6,
    blinders: true,
  },
};

export const QUALITY_POOL_MAX = {
  crowdInstanced: QUALITY_PROFILES.ultra.crowd.instanced,
  crowdFar: QUALITY_PROFILES.ultra.crowd.far,
  phones: QUALITY_PROFILES.ultra.phones,
  stars: QUALITY_PROFILES.ultra.stars,
  palms: QUALITY_PROFILES.ultra.palms,
} as const;

const MODE_KEY = 'rockgoofy.quality';

export function isQualityMode(v: string | null): v is QualityMode {
  return v === 'auto' || v === 'low' || v === 'medium' || v === 'high' || v === 'ultra';
}

export function readSavedQualityMode(): QualityMode {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(MODE_KEY);
      if (isQualityMode(saved)) return saved;
    }
  } catch {
    /* private mode */
  }
  return 'auto';
}

export function saveQualityMode(mode: QualityMode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MODE_KEY, mode);
    }
  } catch {
    /* non-fatal */
  }
}

export function stepTierDown(tier: QualityTier): QualityTier | null {
  const idx = TIER_ORDER.indexOf(tier);
  return idx > 0 ? TIER_ORDER[idx - 1] : null;
}
