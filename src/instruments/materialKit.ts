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

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function cachedCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat = 1,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  let tex = finishTexCache.get(key);
  if (!tex) {
    const [c, ctx] = makeCanvas(w, h);
    draw(ctx, w, h);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (repeat !== 1) tex.repeat.set(repeat, repeat);
    finishTexCache.set(key, tex);
  }
  return tex;
}

/**
 * Shared Anime × Stylized PBR procedural material kit for GuitarSpec finishes.
 * Uses MeshPhysicalMaterial with clearcoat lacquer so stage IBL and spotlights
 * produce crisp clearcoat specular bands matching refs/instruments/*.png.
 */
export function createGuitarFinishMaterial(
  kind: GuitarFinishKind,
  primaryIdx: number,
  secondaryIdx = 3,
): THREE.MeshPhysicalMaterial {
  const pHex = ART_PALETTE_TINTS[primaryIdx % ART_PALETTE_TINTS.length];
  const sHex = ART_PALETTE_TINTS[secondaryIdx % ART_PALETTE_TINTS.length];

  if (kind === 'solid') {
    return new THREE.MeshPhysicalMaterial({
      color: pHex,
      emissive: pHex,
      emissiveIntensity: 0.08,
      roughness: 0.22,
      metalness: 0.32,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });
  }
  if (kind === 'matte') {
    return new THREE.MeshPhysicalMaterial({
      color: pHex,
      emissive: pHex,
      emissiveIntensity: 0.05,
      roughness: 0.82,
      metalness: 0.06,
      clearcoat: 0.0,
    });
  }
  if (kind === 'gold-top') {
    return new THREE.MeshPhysicalMaterial({
      color: 0xeab93b,
      emissive: 0x3a2604,
      emissiveIntensity: 0.14,
      roughness: 0.20,
      metalness: 0.90,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
    });
  }

  const key = `${kind}:${pHex}:${sHex}`;
  const tex = cachedCanvasTex(key, 512, 512, (x, w, h) => {
    if (kind === 'burst') {
      // Rich flame-maple sunburst matching refs/instruments/guitar-single-cut.png
      const g = x.createRadialGradient(w * 0.5, h * 0.52, w * 0.06, w * 0.5, h * 0.5, w * 0.52);
      g.addColorStop(0, hexStr(sHex));
      g.addColorStop(0.52, hexStr(pHex));
      g.addColorStop(0.88, '#2b0a08');
      g.addColorStop(1, '#0c0609');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      // Subtle tiger-flame woodgrain striations
      for (let i = 0; i < 64; i++) {
        x.fillStyle = i % 2 === 0 ? 'rgba(255,230,170,0.06)' : 'rgba(18,6,8,0.08)';
        x.fillRect(0, i * 8, w, 4);
      }
    } else if (kind === 'sparkle') {
      x.fillStyle = hexStr(pHex);
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 950; i++) {
        const px = (i * 137) % w;
        const py = (i * 293) % h;
        const sz = 2 + (i % 3);
        x.fillStyle = i % 4 === 0 ? '#ffffff' : i % 3 === 0 ? hexStr(sHex) : '#ffe6a8';
        x.globalAlpha = 0.45 + (i % 5) * 0.11;
        x.fillRect(px, py, sz, sz);
      }
      x.globalAlpha = 1;
    } else {
      // Iridescent pearloid swirl
      const g = x.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#f7f3ec');
      g.addColorStop(0.35, hexStr(pHex));
      g.addColorStop(0.7, '#2ae8ff');
      g.addColorStop(1, '#f7f3ec');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        x.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(20,24,40,0.09)';
        x.beginPath();
        x.ellipse((i * 89) % w, (i * 127) % h, 56, 22, (i * 0.4) % Math.PI, 0, Math.PI * 2);
        x.fill();
      }
    }
  });

  return new THREE.MeshPhysicalMaterial({
    map: tex,
    color: 0xffffff,
    emissive: pHex,
    emissiveIntensity: kind === 'sparkle' ? 0.14 : 0.08,
    roughness: kind === 'pearl' ? 0.16 : 0.22,
    metalness: kind === 'sparkle' ? 0.72 : 0.38,
    clearcoat: 0.95,
    clearcoatRoughness: 0.07,
  });
}

export function createHardwareMaterial(hw: GuitarHardwareKind): THREE.MeshPhysicalMaterial {
  if (hw === 'gold') {
    return new THREE.MeshPhysicalMaterial({
      color: 0xf4c74c,
      roughness: 0.15,
      metalness: 0.96,
      clearcoat: 0.35,
      clearcoatRoughness: 0.12,
    });
  }
  if (hw === 'black') {
    return new THREE.MeshPhysicalMaterial({
      color: 0x1b1d26,
      roughness: 0.26,
      metalness: 0.88,
      clearcoat: 0.25,
      clearcoatRoughness: 0.18,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: 0xe6edf5,
    roughness: 0.13,
    metalness: 0.96,
    clearcoat: 0.3,
    clearcoatRoughness: 0.10,
  });
}

export function createPickguardMaterial(pg: PickguardKind): THREE.MeshPhysicalMaterial | null {
  if (pg === 'none') return null;
  if (pg === 'white') {
    // Pearloid white sheen matching refs/instruments/guitar-double-cut.png
    const tex = cachedCanvasTex('pickguard:white-pearl', 256, 256, (x, w, h) => {
      x.fillStyle = '#f2eee6';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 55; i++) {
        x.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(205,212,224,0.34)';
        x.beginPath();
        x.ellipse((i * 53) % w, (i * 71) % h, 24, 11, i * 0.7, 0, Math.PI * 2);
        x.fill();
      }
    });
    return new THREE.MeshPhysicalMaterial({
      map: tex,
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.14,
      clearcoat: 0.75,
      clearcoatRoughness: 0.14,
    });
  }
  if (pg === 'black') {
    // Brushed dark carbon/anodized pickguard matching refs/instruments/bass-guitar.png & guitar-zap.png
    const tex = cachedCanvasTex('pickguard:black-anodized', 256, 256, (x, w, h) => {
      x.fillStyle = '#12131a';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        x.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.22)';
        x.fillRect(0, (i * 3) % h, w, 1);
      }
    });
    return new THREE.MeshPhysicalMaterial({
      map: tex,
      color: 0xffffff,
      roughness: 0.30,
      metalness: 0.28,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });
  }
  // Tortoiseshell
  const tex = cachedCanvasTex('pickguard:tortoise', 256, 256, (x, w, h) => {
    x.fillStyle = '#2d0f06';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) {
      x.fillStyle = i % 3 === 0 ? '#9e330d' : i % 2 === 0 ? '#d96e1c' : '#571b08';
      x.beginPath();
      x.ellipse((i * 59) % w, (i * 83) % h, 20, 11, i * 0.5, 0, Math.PI * 2);
      x.fill();
    }
  });
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.80,
    clearcoatRoughness: 0.12,
  });
}

/** Satin maple wood material for guitar/bass neck backs and acoustic hoops. */
export function createMapleWoodMaterial(): THREE.MeshStandardMaterial {
  const tex = cachedCanvasTex('wood:maple', 256, 256, (x, w, h) => {
    x.fillStyle = '#caa06e';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(155,108,58,0.20)' : 'rgba(235,204,158,0.18)';
      x.fillRect((i * 7) % w, 0, 2 + (i % 3), h);
    }
  });
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.04 });
}

/** Dark oiled rosewood / ebony material for instrument fretboards. */
export function createRosewoodMaterial(): THREE.MeshStandardMaterial {
  const tex = cachedCanvasTex('wood:rosewood', 256, 256, (x, w, h) => {
    x.fillStyle = '#281816';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(68,38,32,0.34)' : 'rgba(14,8,9,0.45)';
      x.fillRect((i * 11) % w, 0, 2 + (i % 3), h);
    }
  });
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0.06 });
}

/** Glossy deep crimson wood-lacquer shell material matching refs/instruments/drum-kit.png. */
export function createDrumShellMaterial(): THREE.MeshPhysicalMaterial {
  const tex = cachedCanvasTex('drum:crimson-lacquer', 256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5a0c12');
    g.addColorStop(0.5, '#7e121a');
    g.addColorStop(1, '#3d070b');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(255,140,120,0.06)' : 'rgba(18,2,4,0.18)';
      x.fillRect(0, (i * 5) % h, w, 2);
    }
  });
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.24,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
  });
}

/** Hammered lathed B20 bronze/brass cymbal material matching refs/instruments/drum-kit.png. */
export function createCymbalBrassMaterial(): THREE.MeshPhysicalMaterial {
  const tex = cachedCanvasTex('drum:cymbal-brass', 256, 256, (x, w, h) => {
    x.fillStyle = '#d4aa4c';
    x.fillRect(0, 0, w, h);
    for (let r = 8; r < 128; r += 4) {
      x.strokeStyle = r % 8 === 0 ? 'rgba(255,236,166,0.28)' : 'rgba(92,66,18,0.24)';
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      x.stroke();
    }
    for (let i = 0; i < 70; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const rad = 22 + ((i * 19) % 94);
      x.fillStyle = i % 2 === 0 ? 'rgba(255,244,200,0.14)' : 'rgba(72,48,12,0.16)';
      x.beginPath();
      x.arc(w / 2 + Math.cos(a) * rad, h / 2 + Math.sin(a) * rad, 5, 0, Math.PI * 2);
      x.fill();
    }
  });
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    color: 0xf4d274,
    roughness: 0.22,
    metalness: 0.94,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
  });
}

/** Woven wire-mesh dynamic microphone capsule grille matching refs/instruments/mic-stand.png. */
export function createMicGrilleMaterial(): THREE.MeshStandardMaterial {
  const tex = cachedCanvasTex(
    'mic:wire-grille',
    128,
    128,
    (x, w, h) => {
      x.fillStyle = '#252932';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#cfd8e4';
      x.lineWidth = 3;
      for (let i = -h; i < w + h; i += 10) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i + h, h);
        x.stroke();
        x.beginPath();
        x.moveTo(i + h, 0);
        x.lineTo(i, h);
        x.stroke();
      }
    },
    3,
  );
  return new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xe6edf5,
    roughness: 0.28,
    metalness: 0.88,
  });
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
  const [c, x] = makeCanvas(W, H);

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
