import type { QualityTier } from '../core/config';
import { TIER_ORDER } from './qualityProfile';

export interface HardwareSignals {
  renderer: string;
  cores: number;
  deviceMemoryGb: number | null;
}

const DETECTED_KEY = 'rockgoofy.quality.detected';

/**
 * Local-only GPU/hardware classifier for choosing the initial tier in Auto mode.
 * Never transmits hardware info off-device.
 */
export function classifyHardware(info: HardwareSignals): QualityTier {
  const r = info.renderer.toLowerCase();

  // Software rasterizers or ultra-low-spec devices -> low
  if (
    /swiftshader|llvmpipe|software|microsoft basic render|lavapipe/.test(r) ||
    (info.deviceMemoryGb !== null && info.deviceMemoryGb <= 4)
  ) {
    return 'low';
  }

  // Known weak integrated GPUs (Intel UHD 620/630/HD 4000-6000) -> low
  if (/intel.*(uhd\s*6\d\d|hd\s*[456]\d\d|uhd graphics\b)/.test(r)) {
    return 'low';
  }

  // Discrete mid/high GPUs -> high (or ultra for strong RTX/RX/Apple M-pro+)
  if (/rtx\s*[345]\d\d\d|rx\s*[679]\d\d\d|radeon pro|apple m[234]\s*(pro|max|ultra)/.test(r)) {
    return 'high';
  }

  // Modern integrated GPUs (Iris Xe, Radeon 680M/780M, Apple Silicon base)
  if (/iris|xe|vega|radeon.*graphics|apple m\d/.test(r)) {
    return info.cores >= 8 ? 'high' : 'medium';
  }

  // Unknown GPU: fallback conservatively by CPU core count
  if (info.cores <= 4) return 'medium';
  return 'high';
}

export function readHardwareSignals(gl: WebGLRenderingContext | WebGL2RenderingContext | null): HardwareSignals {
  let renderer = '';
  if (gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    }
    if (!renderer) {
      renderer = String(gl.getParameter(gl.RENDERER) || '');
    }
  }
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  return {
    renderer,
    cores: nav?.hardwareConcurrency ?? 4,
    deviceMemoryGb: typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null,
  };
}

export function readCachedDetectedTier(): QualityTier | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(DETECTED_KEY) as QualityTier | null;
      if (v && TIER_ORDER.includes(v)) return v;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function saveDetectedTier(tier: QualityTier): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DETECTED_KEY, tier);
    }
  } catch {
    /* ignore */
  }
}

export function probeInitialTier(gl: WebGLRenderingContext | WebGL2RenderingContext | null): QualityTier {
  const cached = readCachedDetectedTier();
  if (cached) return cached;
  const tier = classifyHardware(readHardwareSignals(gl));
  saveDetectedTier(tier);
  return tier;
}
