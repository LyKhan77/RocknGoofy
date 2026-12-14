import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { QualityProfile, QualityTier } from '../core/config';
import { mergeParts, type MergePart } from '../render/utils';
import { buildGroundsProp, GROUNDS_MATERIALS } from './groundsProps';
import { GROUNDS_KINDS } from './layout';
import { isTierAtLeast, type PropKind, type VenuePropPlacement, type VenueSpec } from './venueSpec';

/** Untextured static parts collapse into two vertex-coloured batches: lit surfaces and unlit glow. */
const SURFACE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.2 });
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });

/** Merge parts and paint each part's vertices with its colour. */
function mergeColored(items: readonly { part: MergePart; color: THREE.Color }[]): THREE.BufferGeometry {
  const geo = mergeParts(items.map((i) => i.part));
  const col = new Float32Array(geo.getAttribute('position').count * 3);
  let o = 0;
  for (const { part, color } of items) {
    const n = part.geo.index ? part.geo.index.count : part.geo.getAttribute('position').count;
    for (let k = 0; k < n; k++, o += 3) {
      col[o] = color.r;
      col[o + 1] = color.g;
      col[o + 2] = color.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

interface StaticPart {
  tier: QualityTier;
  mat: THREE.Material;
  part: MergePart;
}

/** Record every mesh under `obj` (root space) as a static part gated by `tier`. */
function collect(out: StaticPart[], obj: THREE.Object3D, tier: QualityTier): void {
  obj.updateMatrixWorld(true);
  obj.traverse((o) => {
    if (o instanceof THREE.Mesh) out.push({ tier, mat: o.material as THREE.Material, part: { geo: o.geometry, matrix: o.matrixWorld.clone() } });
  });
}

interface MountedProp {
  spec: VenuePropPlacement;
  slot: THREE.Group;
}

export function buildProceduralProp(
  kind: PropKind,
  targetHeight: number,
  footprint?: readonly [number, number],
): THREE.Group {
  const grounds = footprint ? buildGroundsProp(kind, targetHeight, footprint) : null;
  if (grounds) return grounds;
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161221, roughness: 0.72, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7e90a8, roughness: 0.32, metalness: 0.85 });
  const magMat = new THREE.MeshStandardMaterial({
    color: 0xff2e93,
    emissive: 0xff2e93,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const voltMat = new THREE.MeshStandardMaterial({
    color: 0xffe600,
    emissive: 0xffe600,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x19e3ff,
    emissive: 0x19e3ff,
    emissiveIntensity: 0.3,
    roughness: 0.4,
  });

  if (kind === 'monitor-wedge') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 0.85), darkMat);
    body.position.y = 0.28;
    body.rotation.x = 0.34;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.44, 0.06), steelMat);
    grille.position.set(0, 0.34, 0.42);
    grille.rotation.x = 0.34;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 0.06), cyanMat);
    stripe.position.set(0, 0.14, 0.44);
    g.add(body, grille, stripe);
  } else if (kind === 'confetti-cannon') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.22, 12), darkMat);
    base.position.y = 0.11;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.95, 14), steelMat);
    tube.position.set(0, 0.62, 0);
    tube.rotation.x = 0.22;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.14, 14), magMat);
    band1.position.set(0, 0.78, 0.04);
    band1.rotation.x = 0.22;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.14, 14), voltMat);
    band2.position.set(0, 0.46, -0.03);
    band2.rotation.x = 0.22;
    g.add(base, tube, band1, band2);
  } else if (kind === 'banner-pole') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 10.0, 8), steelMat);
    pole.position.y = 5.0;
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 8), steelMat);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 9.6, 0);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x1a1326, roughness: 0.8, side: THREE.DoubleSide }),
    );
    cloth.position.set(0, 6.9, 0.05);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.6, 0.08), voltMat);
    bolt.position.set(0, 6.9, 0.08);
    bolt.rotation.z = -0.22;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.22, 0.08), magMat);
    trim.position.set(0, 9.45, 0.06);
    g.add(pole, cross, cloth, bolt, trim);
  } else {
    // Lightweight fallback silhouette while async GLB loads (replaced seamlessly on load)
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.55), darkMat);
    box.position.y = 0.5;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.08, 0.57), magMat);
    rim.position.y = 0.92;
    g.add(box, rim);
  }

  // Normalize procedural prop height cleanly to targetHeight with base pivot y=0
  const b = new THREE.Box3().setFromObject(g);
  const h = Math.max(0.01, b.max.y - b.min.y);
  const s = targetHeight / h;
  g.scale.setScalar(s);
  return g;
}

export class VenueProps {
  private readonly root = new THREE.Group();
  private readonly mounted: MountedProp[] = [];
  /** Static grounds props, merged per material over every prop the current tier shows. */
  private readonly statics: StaticPart[] = [];
  private readonly batches: THREE.Mesh[] = [];
  private tier: QualityTier;
  /** Hero GLB materials by name: the procedural palette when known, else the first GLB copy. */
  private readonly sharedMats = new Map<string, THREE.Material>();
  private readonly gltfLoader: GLTFLoader;
  private readonly templateCache = new Map<string, Promise<THREE.Object3D | null>>();
  /** Resolves once every GLB template has been swapped in (or failed to load); the boot screen waits on it. */
  readonly ready: Promise<void>;

  constructor(scene: THREE.Scene, spec: VenueSpec, initialTier: QualityTier) {
    this.tier = initialTier;
    const draco = new DRACOLoader();
    draco.setDecoderPath('./draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(draco);

    const loads: Promise<void>[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    for (const p of spec.props) {
      if (GROUNDS_KINDS.has(p.kind) && p.footprint && !p.glbUrl) {
        const slotM = new THREE.Matrix4().compose(
          new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
          new THREE.Quaternion().setFromAxisAngle(up, p.rotY),
          one,
        );
        const prop = buildProceduralProp(p.kind, p.targetHeight, p.footprint);
        prop.applyMatrix4(slotM);
        collect(this.statics, prop, p.minTier);
        continue;
      }
      const slot = new THREE.Group();
      slot.name = p.id;
      slot.position.set(p.pos[0], p.pos[1], p.pos[2]);
      slot.rotation.y = p.rotY;
      slot.visible = isTierAtLeast(initialTier, p.minTier);

      // Start with procedural prop (for procedural kinds) or light placeholder until GLB lands
      const placeholder = buildProceduralProp(p.kind, p.targetHeight, p.footprint);
      slot.add(placeholder);
      this.root.add(slot);
      this.mounted.push({ spec: p, slot });

      if (p.glbUrl) {
        loads.push(this.loadTemplate(p.glbUrl).then((tpl) => {
          if (!tpl) return;
          const clone = tpl.clone(true);
          const box = new THREE.Box3().setFromObject(clone);
          const h = Math.max(0.01, box.max.y - box.min.y);
          const scale = p.targetHeight / h;
          clone.scale.setScalar(scale);
          // Re-seat base cleanly onto y = 0 regardless of source pivot
          const scaledBox = new THREE.Box3().setFromObject(clone);
          clone.position.y -= scaledBox.min.y;
          clone.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          slot.clear();
          slot.add(clone);
          if (GROUNDS_KINDS.has(p.kind)) {
            clone.traverse((o) => {
              if (!(o instanceof THREE.Mesh)) return;
              const name = (o.material as THREE.Material).name;
              if (!this.sharedMats.has(name)) this.sharedMats.set(name, GROUNDS_MATERIALS[name] ?? (o.material as THREE.Material));
              o.material = this.sharedMats.get(name)!;
            });
            // static grounds prop: fold into the field-wide batches like the procedural ones
            slot.updateMatrixWorld(true);
            collect(this.statics, clone, p.minTier);
            slot.clear();
          }
        }));
      }
    }
    this.rebuildBatches();
    this.ready = Promise.all(loads).then(() => this.rebuildBatches());

    scene.add(this.root);
  }

  /** One mesh per material over the static parts the current tier shows (rebuilt on tier change). */
  private rebuildBatches(): void {
    for (const b of this.batches) {
      this.root.remove(b);
      b.geometry.dispose();
    }
    this.batches.length = 0;
    const textured = new Map<THREE.Material, MergePart[]>();
    const surface: { part: MergePart; color: THREE.Color }[] = [];
    const glow: { part: MergePart; color: THREE.Color }[] = [];
    for (const s of this.statics) {
      if (!isTierAtLeast(this.tier, s.tier)) continue;
      const m = s.mat as THREE.MeshStandardMaterial;
      if (m.map) {
        textured.set(s.mat, [...(textured.get(s.mat) ?? []), s.part]);
      } else if (m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) {
        glow.push({ part: s.part, color: m.emissive.clone().multiplyScalar(m.emissiveIntensity) });
      } else {
        surface.push({ part: s.part, color: (m.color ?? new THREE.Color(0x222222)).clone() });
      }
    }
    const groups: [THREE.Material, THREE.BufferGeometry][] = [...textured].map(([mat, parts]) => [mat, mergeParts(parts)]);
    if (surface.length) groups.push([SURFACE_MAT, mergeColored(surface)]);
    if (glow.length) groups.push([GLOW_MAT, mergeColored(glow)]);
    for (const [mat, geo] of groups) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'GroundsBatch';
      mesh.castShadow = false; // field-wide batch: never culled, would redraw in every shadow pass
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.batches.push(mesh);
    }
  }

  private loadTemplate(url: string): Promise<THREE.Object3D | null> {
    const existing = this.templateCache.get(url);
    if (existing) return existing;
    const task = new Promise<THREE.Object3D | null>((resolve) => {
      this.gltfLoader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        () => resolve(null),
      );
    });
    this.templateCache.set(url, task);
    return task;
  }

  applyQuality(profile: QualityProfile): void {
    for (const m of this.mounted) {
      m.slot.visible = isTierAtLeast(profile.tier, m.spec.minTier);
    }
    if (profile.tier !== this.tier) {
      this.tier = profile.tier;
      this.rebuildBatches();
    }
  }
}
