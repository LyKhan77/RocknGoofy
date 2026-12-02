import * as THREE from 'three';
import { ART_PALETTE_TINTS } from '../characters/characterSpec';
import type {
  GuitarFinishKind,
  GuitarHardwareKind,
  NeckInlayKind,
  NeckSurfaceKind,
  PickguardKind,
} from './guitarSpec';

const finishTexCache = new Map<string, THREE.CanvasTexture>();
const neckTexCache = new Map<string, THREE.CanvasTexture>();

function hexStr(n: number): string {
  return '#' + (n & 0xffffff).toString(16).padStart(6, '0');
}

/** Shared procedural material kit for GuitarSpec finishes (wood/metal/sparkle/matte/burst/pearl/gold-top). */
export function createGuitarFinishMaterial(
  kind: GuitarFinishKind,
  primaryIdx: number,
  secondaryIdx = 3,
): THREE.MeshStandardMaterial {
  const pHex = ART_PALETTE_TINTS[primaryIdx % ART_PALETTE_TINTS.length];
  const sHex = ART_PALETTE_TINTS[secondaryIdx % ART_PALETTE_TINTS.length];

  if (kind === 'solid') {
    return new THREE.MeshStandardMaterial({
      color: pHex,
      emissive: pHex,
      emissiveIntensity: 0.16,
      roughness: 0.25,
      metalness: 0.35,
    });
  }
  if (kind === 'matte') {
    return new THREE.MeshStandardMaterial({
      color: pHex,
      emissive: pHex,
      emissiveIntensity: 0.10,
      roughness: 0.88,
      metalness: 0.05,
    });
  }
  if (kind === 'gold-top') {
    return new THREE.MeshStandardMaterial({
      color: 0xe8b938,
      emissive: 0x553b06,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.88,
    });
  }

  const key = `${kind}:${pHex}:${sHex}`;
  let tex = finishTexCache.get(key);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    if (kind === 'burst') {
      const g = x.createRadialGradient(128, 128, 16, 128, 128, 132);
      g.addColorStop(0, hexStr(sHex));
      g.addColorStop(0.55, hexStr(pHex));
      g.addColorStop(1, '#0e0a14');
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
    } else if (kind === 'sparkle') {
      x.fillStyle = hexStr(pHex);
      x.fillRect(0, 0, 256, 256);
      // Deterministic glitter flecks
      for (let i = 0; i < 420; i++) {
        const px = (i * 73) % 256;
        const py = (i * 151) % 256;
        x.fillStyle = i % 3 === 0 ? '#ffffff' : hexStr(sHex);
        x.globalAlpha = 0.5 + (i % 5) * 0.1;
        x.fillRect(px, py, 3, 3);
      }
      x.globalAlpha = 1;
    } else {
      // pearl swirl
      const g = x.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#f4efe6');
      g.addColorStop(0.4, hexStr(pHex));
      g.addColorStop(0.75, '#19e3ff');
      g.addColorStop(1, '#f4efe6');
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
    }
    tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    finishTexCache.set(key, tex);
  }

  return new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    emissive: pHex,
    emissiveIntensity: kind === 'sparkle' ? 0.24 : 0.14,
    roughness: kind === 'pearl' ? 0.18 : 0.24,
    metalness: kind === 'sparkle' ? 0.72 : 0.45,
  });
}

export function createHardwareMaterial(hw: GuitarHardwareKind): THREE.MeshStandardMaterial {
  if (hw === 'gold') {
    return new THREE.MeshStandardMaterial({ color: 0xf0c248, roughness: 0.20, metalness: 0.94 });
  }
  if (hw === 'black') {
    return new THREE.MeshStandardMaterial({ color: 0x12101a, roughness: 0.35, metalness: 0.85 });
  }
  return new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.18, metalness: 0.95 });
}

export function createPickguardMaterial(pg: PickguardKind): THREE.MeshStandardMaterial | null {
  if (pg === 'none') return null;
  if (pg === 'white') {
    return new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.35, metalness: 0.1 });
  }
  if (pg === 'black') {
    return new THREE.MeshStandardMaterial({ color: 0x0e0a14, roughness: 0.35, metalness: 0.15 });
  }
  // tortoise
  const key = 'pickguard:tortoise';
  let tex = finishTexCache.get(key);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d')!;
    x.fillStyle = '#3a1408';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 65; i++) {
      x.fillStyle = i % 2 === 0 ? '#8c2e0e' : '#d66c1a';
      x.beginPath();
      x.ellipse((i * 37) % 128, (i * 53) % 128, 12, 7, i * 0.5, 0, Math.PI * 2);
      x.fill();
    }
    tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    finishTexCache.set(key, tex);
  }
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.15 });
}

/**
 * Tileable procedural fretboard surface texture (NeckSkin) used by Highway deck.
 */
export function createNeckSkinTexture(surface: NeckSurfaceKind, inlay: NeckInlayKind): THREE.CanvasTexture {
  const key = `${surface}:${inlay}`;
  const cached = neckTexCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;

  if (surface === 'rosewood') {
    x.fillStyle = '#1b1016';
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(60,28,34,0.34)' : 'rgba(12,7,14,0.42)';
      x.fillRect((i * 19) % W, 0, 3 + (i % 4), H);
    }
  } else if (surface === 'maple') {
    x.fillStyle = '#5c462c';
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 80; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(160,126,76,0.22)' : 'rgba(46,32,18,0.24)';
      x.fillRect((i * 23) % W, 0, 4, H);
    }
  } else if (surface === 'neon') {
    x.fillStyle = '#0e0a14';
    x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,46,147,0.34)';
    x.lineWidth = 2;
    for (let gx = 0; gx <= W; gx += 32) {
      x.beginPath();
      x.moveTo(gx, 0);
      x.lineTo(gx, H);
      x.stroke();
    }
    x.strokeStyle = 'rgba(25,227,255,0.26)';
    for (let gy = 0; gy <= H; gy += 32) {
      x.beginPath();
      x.moveTo(0, gy);
      x.lineTo(W, gy);
      x.stroke();
    }
  } else {
    // carbon fiber weave
    x.fillStyle = '#0b0e16';
    x.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) {
      for (let gx = 0; gx < W; gx += 16) {
        x.fillStyle = ((gx + y) / 16) % 2 === 0 ? '#182032' : '#0f1422';
        x.fillRect(gx, y, 14, 7);
      }
    }
  }

  // Center fret inlay graphic (kept high-contrast yet readable under gems)
  x.save();
  x.translate(W / 2, H / 2);
  x.fillStyle = surface === 'neon' ? '#ffe600' : 'rgba(244,239,230,0.48)';
  if (inlay === 'dot') {
    x.beginPath();
    x.arc(0, 0, 14, 0, Math.PI * 2);
    x.fill();
  } else if (inlay === 'block') {
    x.fillRect(-52, -12, 104, 24);
  } else if (inlay === 'bolt') {
    x.fillStyle = '#ffe600';
    x.globalAlpha = 0.58;
    x.beginPath();
    x.moveTo(6, -34);
    x.lineTo(-18, 2);
    x.lineTo(2, 2);
    x.lineTo(-8, 34);
    x.lineTo(20, -4);
    x.lineTo(0, -4);
    x.closePath();
    x.fill();
  } else {
    // skull
    x.beginPath();
    x.arc(0, -6, 20, 0, Math.PI * 2);
    x.fill();
    x.fillRect(-11, 8, 22, 12);
    x.fillStyle = '#0e0a14';
    x.beginPath();
    x.arc(-7, -8, 4.5, 0, Math.PI * 2);
    x.arc(7, -8, 4.5, 0, Math.PI * 2);
    x.fill();
  }
  x.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  neckTexCache.set(key, tex);
  return tex;
}
