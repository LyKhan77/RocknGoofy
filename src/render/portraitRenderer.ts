import * as THREE from 'three';
import { buildCharacterRig } from '../characters/builder';
import {
  ART_PALETTE_TINTS,
  cloneCharacterSpec,
  type CharacterSpec,
  type GarmentId,
  type GarmentSegment,
} from '../characters/characterSpec';
import { SEGMENT_LAYER } from '../characters/garments/build';

const PORTRAIT_SIZE = 256;
const THUMB_SIZE = 128;

const ROLE_BG: Record<CharacterSpec['role'], [string, string, string]> = {
  guitarist: ['#2b0a28', '#ff2e93', '#ffe600'],
  vocalist: ['#092538', '#19e3ff', '#ff2e93'],
  bassist: ['#20103a', '#9c5cff', '#19e3ff'],
  drummer: ['#321608', '#ff5e3a', '#ffe600'],
  crowd: ['#141824', '#467599', '#f4efe6'],
};

function specCacheKey(s: CharacterSpec): string {
  return [
    s.role,
    s.body,
    s.skinTone,
    s.hair.style,
    s.hair.color,
    s.face,
    s.top.id, s.top.color, s.top.accent,
    s.bottom.id, s.bottom.color, s.bottom.accent,
    s.shoes.id, s.shoes.color, s.shoes.accent,
    s.accessory ?? 'none',
  ].join(':');
}

/**
 * Offscreen 3D Anime Avatar Portrait renderer for Band Lineup concert poster cards.
 * Lives in src/render/ so src/ui/ remains 100% free of Three.js imports.
 * Reuses one tiny 256x256 WebGLRenderer and caches PNG data URLs per CharacterSpec signature.
 */
export class PortraitRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly cache = new Map<string, string>();
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(32, 1, 0.05, 20);

  constructor() {
    const amb = new THREE.AmbientLight(0xb8c8e8, 1.35);
    const key = new THREE.DirectionalLight(0xfff5e8, 1.85);
    key.position.set(1.4, 2.2, 2.8);
    const rimL = new THREE.DirectionalLight(0xff2e93, 1.45);
    rimL.position.set(-2.4, 1.2, -1.2);
    const rimR = new THREE.DirectionalLight(0x19e3ff, 1.35);
    rimR.position.set(2.4, 1.0, -1.0);
    this.scene.add(amb, key, rimL, rimR);
  }

  private ensureRenderer(): THREE.WebGLRenderer | null {
    if (this.renderer) return this.renderer;
    if (typeof document === 'undefined') return null;
    try {
      const r = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
      });
      r.setSize(PORTRAIT_SIZE, PORTRAIT_SIZE);
      r.setPixelRatio(1);
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.08;
      r.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer = r;
      return r;
    } catch {
      return null;
    }
  }

  private readonly thumbs = new Map<string, string>();
  private readonly queue: { key: string; spec: CharacterSpec; segment: GarmentSegment }[] = [];

  /**
   * Cached 3D thumbnail of one garment worn on the creator's current body (spec §5.5).
   * Returns '' while the render is queued or when no WebGL context exists; call pump() each frame.
   */
  renderSegmentThumb(base: CharacterSpec, segment: GarmentSegment, id: GarmentId): string {
    const pick = base[segment];
    const key = [segment, id, pick.color, pick.accent, base.body, base.skinTone].join(':');
    const hit = this.thumbs.get(key);
    if (hit) return hit;
    if (typeof document === 'undefined') return '';
    if (!this.queue.some((q) => q.key === key)) {
      const spec = { ...cloneCharacterSpec(base), role: 'vocalist', [segment]: { ...pick, id } } as CharacterSpec;
      this.queue.push({ key, segment, spec });
    }
    return '';
  }

  /** Render at most one queued thumbnail (keeps the creator hitch-free); true when one was produced. */
  pump(): boolean {
    const job = this.queue.shift();
    if (!job) return false;
    const renderer = this.ensureRenderer();
    if (!renderer) {
      this.queue.splice(0);
      return false;
    }
    const rig = buildCharacterRig(job.spec);
    rig.root.rotation.y = 0.35;
    this.scene.add(rig.root);
    rig.root.updateMatrixWorld(true);
    const layer = SEGMENT_LAYER[job.segment];
    const box = new THREE.Box3();
    rig.root.traverse((o) => {
      if (o instanceof THREE.Mesh && typeof o.userData.layer === 'number' && Math.ceil(o.userData.layer) === layer) box.expandByObject(o);
    });
    const c = box.getCenter(new THREE.Vector3());
    const span = Math.max(...box.getSize(new THREE.Vector3()).toArray(), 0.4) * 1.25;
    this.cam.position.set(c.x, c.y + span * 0.08, c.z + span * 1.9);
    this.cam.lookAt(c);
    renderer.setClearColor(0x1a1326, 1);
    renderer.render(this.scene, this.cam);
    const out = document.createElement('canvas');
    out.width = THUMB_SIZE;
    out.height = THUMB_SIZE;
    out.getContext('2d')?.drawImage(renderer.domElement, 0, 0, THUMB_SIZE, THUMB_SIZE);
    this.thumbs.set(job.key, out.toDataURL('image/png'));
    this.scene.remove(rig.root);
    rig.root.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    return true;
  }

  renderPortrait(spec: CharacterSpec): string {
    const key = specCacheKey(spec);
    const cached = this.cache.get(key);
    if (cached) return cached;

    const renderer = this.ensureRenderer();
    if (!renderer) return '';

    const rig = buildCharacterRig(spec, { seated: false, attachInstrument: false });
    // Slight heroic 3/4 portrait turn looking right at the camera
    rig.root.rotation.y = spec.role === 'bassist' ? -0.18 : 0.16;
    rig.head.rotation.y = spec.role === 'bassist' ? 0.10 : -0.10;
    rig.head.rotation.x = -0.04;
    this.scene.add(rig.root);
    rig.root.updateMatrixWorld(true);

    // Compute tight bounding box of the head + hair so every hairstyle/body type frames cleanly
    const headBox = new THREE.Box3().setFromObject(rig.head);
    const headCenter = headBox.getCenter(new THREE.Vector3());
    const headSize = headBox.getSize(new THREE.Vector3());
    const frameSpan = Math.max(headSize.x, headSize.y, 0.72);

    // Shift look slightly downward to include collar/shoulders for a rock-poster bust shot
    const targetY = headCenter.y - frameSpan * 0.11;
    const dist = frameSpan * 2.15;
    this.cam.position.set(0, targetY + frameSpan * 0.06, headCenter.z + dist);
    this.cam.lookAt(headCenter.x, targetY, headCenter.z);

    renderer.setClearColor(0x000000, 0);
    renderer.render(this.scene, this.cam);

    // Composite over a bold Manga-Rock radial sunburst + halftone backdrop
    const out = document.createElement('canvas');
    out.width = PORTRAIT_SIZE;
    out.height = PORTRAIT_SIZE;
    const ctx = out.getContext('2d')!;
    const [bgDark, bgAccent, bgPop] = ROLE_BG[spec.role];
    const tintHex = '#' + (ART_PALETTE_TINTS[spec.top.color % ART_PALETTE_TINTS.length] & 0xffffff).toString(16).padStart(6, '0');

    const grad = ctx.createRadialGradient(128, 122, 16, 128, 128, 168);
    grad.addColorStop(0, bgAccent);
    grad.addColorStop(0.58, bgDark);
    grad.addColorStop(1, '#09060f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

    // Manga speedline sunburst rays behind character bust
    ctx.save();
    ctx.translate(128, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-10, -190);
      ctx.lineTo(10, -190);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Subtle manga halftone dot matrix at corners
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 8; y < PORTRAIT_SIZE; y += 14) {
      for (let x = 8; x < PORTRAIT_SIZE; x += 14) {
        const d = Math.hypot(x - 128, y - 128);
        if (d > 82) {
          ctx.beginPath();
          ctx.arc(x, y, Math.min(4.2, (d - 80) * 0.045), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Accent diagonal graphic stripe
    ctx.fillStyle = tintHex;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.moveTo(0, 210);
    ctx.lineTo(256, 150);
    ctx.lineTo(256, 192);
    ctx.lineTo(0, 252);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Draw rendered 3D anime character bust
    ctx.drawImage(renderer.domElement, 0, 0);

    // Crisp comic corner accent bracket
    ctx.strokeStyle = bgPop;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, PORTRAIT_SIZE - 8, PORTRAIT_SIZE - 8);

    // Clean up temporary rig geometries (keep shared cached toon/face materials intact)
    this.scene.remove(rig.root);
    rig.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });

    const dataUrl = out.toDataURL('image/png');
    // Cap cache size to prevent unbounded memory growth after hundreds of rerolls
    if (this.cache.size > 48) {
      const first = this.cache.keys().next().value;
      if (first) this.cache.delete(first);
    }
    this.cache.set(key, dataUrl);
    return dataUrl;
  }
}
