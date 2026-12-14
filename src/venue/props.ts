import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { QualityProfile, QualityTier } from '../core/config';
import { mergeParts, type MergePart } from '../render/utils';
import { buildGroundsProp } from './groundsProps';
import { GROUNDS_KINDS } from './layout';
import { isTierAtLeast, type PropKind, type VenuePropPlacement, type VenueSpec } from './venueSpec';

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
  /** Static grounds props merged per (minTier, material) to keep draw calls flat. */
  private readonly batches: THREE.Mesh[] = [];
  private readonly gltfLoader: GLTFLoader;
  private readonly templateCache = new Map<string, Promise<THREE.Object3D | null>>();
  /** Resolves once every GLB template has been swapped in (or failed to load); the boot screen waits on it. */
  readonly ready: Promise<void>;

  constructor(scene: THREE.Scene, spec: VenueSpec, initialTier: QualityTier) {
    const draco = new DRACOLoader();
    draco.setDecoderPath('./draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(draco);

    const loads: Promise<void>[] = [];
    const buckets = new Map<string, { tier: QualityTier; mat: THREE.Material; parts: MergePart[] }>();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    for (const p of spec.props) {
      if (GROUNDS_KINDS.has(p.kind) && p.footprint && !p.glbUrl) {
        const slotM = new THREE.Matrix4().compose(
          new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
          new THREE.Quaternion().setFromAxisAngle(up, p.rotY),
          one,
        );
        buildProceduralProp(p.kind, p.targetHeight, p.footprint).traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const mat = o.material as THREE.Material;
          const key = p.minTier + '|' + mat.uuid;
          const b = buckets.get(key) ?? { tier: p.minTier, mat, parts: [] };
          o.updateMatrix();
          b.parts.push({ geo: o.geometry, matrix: slotM.clone().multiply(o.matrix) });
          buckets.set(key, b);
        });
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
        }));
      }
    }
    for (const b of buckets.values()) {
      const mesh = new THREE.Mesh(mergeParts(b.parts), b.mat);
      mesh.name = 'GroundsBatch';
      mesh.userData.minTier = b.tier;
      mesh.castShadow = false; // field-wide batch: never culled, would redraw in every shadow pass
      mesh.receiveShadow = true;
      mesh.visible = isTierAtLeast(initialTier, b.tier);
      this.root.add(mesh);
      this.batches.push(mesh);
    }
    this.ready = Promise.all(loads).then(() => {});

    scene.add(this.root);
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
    for (const b of this.batches) b.visible = isTierAtLeast(profile.tier, b.userData.minTier as QualityTier);
  }
}
