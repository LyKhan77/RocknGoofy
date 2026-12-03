import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGuitaristAnimState, updateDrummer, updateGuitaristOrBassist, updateVocalist, createMemberActionState, type DrummerAction, type VocalistAction } from '../../src/characters/animation';
import { BandRig } from '../../src/characters/band';
import { buildCharacterRig } from '../../src/characters/builder';
import {
  BODY_TYPES,
  BOTTOM_IDS,
  cloneCharacterSpec,
  DEFAULT_KIKI_SPEC,
  SHOE_IDS,
  TOP_IDS,
} from '../../src/characters/characterSpec';
import { createFabricMaterial } from '../../src/characters/garments/fabricKit';
import { GARMENT_DEFS } from '../../src/characters/garments/catalog';
import { generateBandLineup } from '../../src/characters/lineup';
import { EventBus } from '../../src/core/eventBus';
import { createStore } from '../../src/core/store';
import { DEFAULT_GUITAR_SPEC } from '../../src/instruments/guitarSpec';
import { QUALITY_PROFILES } from '../../src/quality/qualityProfile';
import { countPokeThrough } from './helpers/clearance';

describe('Garment shells (Task 8)', () => {
  it('has zero skin poke-through for default garments on all 5 bodies at rest, seated, and 9 groove frames (t = 0..2 step 0.25)', () => {
    const store = createStore('high', QUALITY_PROFILES.high);
    for (const body of BODY_TYPES) {
      const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body }, { attachInstrument: true });
      const rest = countPokeThrough(rig.root);
      expect(rest.checked, `${body} rest checked`).toBeGreaterThan(0);
      expect(rest.pokes, `${body} rest`).toBe(0);
      const anim = createGuitaristAnimState(rig);
      for (let t = 0; t <= 2.0001; t += 0.25) {
        updateGuitaristOrBassist(rig, t, 1 / 60, store, anim);
        expect(countPokeThrough(rig.root).pokes, `${body} groove t=${t}`).toBe(0);
      }
      const seated = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body, role: 'drummer' });
      updateDrummer(seated, 0, store, 1 / 60, createMemberActionState<DrummerAction>('beat'));
      expect(countPokeThrough(seated.root).pokes, `${body} seated`).toBe(0);
    }
  });

  it('resolves every GarmentId to a def', () => {
    for (const id of [...TOP_IDS, ...BOTTOM_IDS, ...SHOE_IDS]) expect(GARMENT_DEFS[id], id).toBeDefined();
  });

  it('maps tiers to materials: toon→MeshToonMaterial, pbr→MeshPhysicalMaterial', () => {
    expect(createFabricMaterial('cotton', 0xff2e93, 'toon')).toBeInstanceOf(THREE.MeshToonMaterial);
    expect(createFabricMaterial('cotton', 0xff2e93, 'pbr')).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(createFabricMaterial('leather', 0x0e0a14, 'pbrMapped')).toBeInstanceOf(THREE.MeshPhysicalMaterial);
  });

  it('uses the exact hex for fixed-color pieces (gold buttons on metal)', () => {
    const m = createFabricMaterial('metal', 0xd4a640, 'pbr', true) as THREE.MeshPhysicalMaterial;
    expect(m.color.getHex()).toBe(new THREE.Color(0xd4a640).getHex());
  });

  it('keeps denim blue-dominant even with a magenta palette tint', () => {
    const m = createFabricMaterial('denim', 0xff2e93, 'pbr') as THREE.MeshPhysicalMaterial;
    expect(m.color.b).toBeGreaterThan(m.color.g);
  });

  it('BandRig.setGarmentTier keeps the guitarist preview yaw', () => {
    const scene = new THREE.Scene();
    const lineup = generateBandLineup(DEFAULT_KIKI_SPEC, { vocalist: 1, bassist: 2, drummer: 3 });
    const band = new BandRig(scene, lineup, DEFAULT_GUITAR_SPEC, new EventBus());
    band.rotateGuitaristPreview(0.5);
    const yaw = () => {
      let y = NaN;
      scene.traverse((o) => { if (o.name.startsWith('char_guitarist_')) y = o.rotation.y; });
      return y;
    };
    const before = yaw();
    band.setGarmentTier('toon');
    expect(yaw()).toBeCloseTo(before, 10);
    let toon = 0;
    scene.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.layer === 2 && o.material instanceof THREE.MeshToonMaterial) toon++; });
    expect(toon).toBeGreaterThan(0);
  });
});

describe('TOP catalog (Task 12)', () => {
  // plan: distinct when position.count OR bbox volume differs by more than 5%
  const topSignature = (id: (typeof TOP_IDS)[number]): [number, number] => {
    const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: 'regular' as const, top: { id, color: 0, accent: 2 } };
    const rig = buildCharacterRig(spec);
    rig.root.updateMatrixWorld(true);
    let verts = 0;
    const box = new THREE.Box3();
    rig.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.layer === 2) {
        verts += o.geometry.attributes.position.count;
        box.expandByObject(o);
      }
    });
    const sz = box.getSize(new THREE.Vector3());
    return [verts, sz.x * sz.y * sz.z];
  };

  it('each TOP has a dedicated builder, zero poke-through on 5 bodies (rest, seated, groove), and a silhouette distinct from bandTee', () => {
    const store = createStore('high', QUALITY_PROFILES.high);
    const [teeV, teeVol] = topSignature('bandTee');
    for (const id of TOP_IDS) {
      expect(GARMENT_DEFS[id].placeholder, id).toBeFalsy();
      if (id !== 'bandTee') {
        const [v, vol] = topSignature(id);
        expect(Math.max(Math.abs(v - teeV) / teeV, Math.abs(vol - teeVol) / teeVol), `${id} distinct`).toBeGreaterThan(0.05);
      }
      for (const body of BODY_TYPES) {
        const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body, top: { id, color: 3, accent: 4 } };
        const rig = buildCharacterRig(spec, { attachInstrument: true });
        expect(countPokeThrough(rig.root).pokes, `${id}/${body} rest`).toBe(0);
        const anim = createGuitaristAnimState(rig);
        for (const t of [0, 0.75, 1.5]) {
          updateGuitaristOrBassist(rig, t, 1 / 60, store, anim);
          expect(countPokeThrough(rig.root).pokes, `${id}/${body} t=${t}`).toBe(0);
        }
        const seated = buildCharacterRig({ ...spec, role: 'drummer' });
        updateDrummer(seated, 0, store, 1 / 60, createMemberActionState<DrummerAction>('beat'));
        expect(countPokeThrough(seated.root).pokes, `${id}/${body} seated`).toBe(0);
      }
    }
  }, 60000);
});

describe('Coverage with disjoint ranges', () => {
  it('keeps belly skin between the jeans waistband and a cropped TOP', () => {
    const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: 'regular', top: { id: 'raverMesh', color: 0, accent: 3 } });
    rig.root.updateMatrixWorld(true);
    const skin = rig.torso.children.find((c) => c instanceof THREE.Mesh && c.userData.layer === 0) as THREE.Mesh | undefined;
    expect(skin).toBeDefined();
    skin!.geometry.computeBoundingBox();
    const bb = skin!.geometry.boundingBox!;
    const L = 0.84;
    expect(bb.min.y).toBeLessThan(0.15);
    expect(bb.max.y).toBeGreaterThan(0.4 * L);
  });
});

describe('BOTTOM catalog (Task 15)', () => {
  it('each BOTTOM has a dedicated builder, zero poke-through on 5 bodies (rest, seated, groove), and a silhouette distinct from rippedJeans', () => {
    const store = createStore('high', QUALITY_PROFILES.high);
    // plan: distinct when position.count OR bbox volume differs by more than 5%
    const sig = (id: (typeof BOTTOM_IDS)[number]): [number, number] => {
      const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: 'regular', bottom: { id, color: 0, accent: 2 } });
      rig.root.updateMatrixWorld(true);
      let v = 0;
      const box = new THREE.Box3();
      rig.root.traverse((o) => {
        if (o instanceof THREE.Mesh && (o.userData.layer ?? 0) > 0 && o.userData.layer < 2) {
          v += o.geometry.attributes.position.count;
          box.expandByObject(o);
        }
      });
      const s = box.getSize(new THREE.Vector3());
      return [v, s.x * s.y * s.z];
    };
    const [baseV, baseVol] = sig('rippedJeans');
    for (const id of BOTTOM_IDS) {
      expect(GARMENT_DEFS[id].placeholder, id).toBeFalsy();
      if (id !== 'rippedJeans') {
        const [v, vol] = sig(id);
        expect(Math.max(Math.abs(v - baseV) / baseV, Math.abs(vol - baseVol) / baseVol), `${id} distinct`).toBeGreaterThan(0.05);
      }
      for (const body of BODY_TYPES) {
        const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body, bottom: { id, color: 1, accent: 3 } };
        const rig = buildCharacterRig(spec, { attachInstrument: true });
        expect(countPokeThrough(rig.root).pokes, `${id}/${body} rest`).toBe(0);
        const anim = createGuitaristAnimState(rig);
        for (const t of [0, 0.75, 1.5]) {
          updateGuitaristOrBassist(rig, t, 1 / 60, store, anim);
          expect(countPokeThrough(rig.root).pokes, `${id}/${body} t=${t}`).toBe(0);
        }
        const seated = buildCharacterRig({ ...spec, role: 'drummer' });
        updateDrummer(seated, 0, store, 1 / 60, createMemberActionState<DrummerAction>('beat'));
        expect(countPokeThrough(seated.root).pokes, `${id}/${body} seated`).toBe(0);
      }
    }
  }, 60000);

  it('plaidSkirt has zero thigh poke-through when seated', () => {
    const store = createStore('high', QUALITY_PROFILES.high);
    for (const body of BODY_TYPES) {
      const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body, role: 'drummer', bottom: { id: 'plaidSkirt', color: 6, accent: 0 } });
      updateDrummer(rig, 0, store, 1 / 60, createMemberActionState<DrummerAction>('beat'));
      const r = countPokeThrough(rig.root);
      expect(r.pokes, body).toBe(0);
    }
  });
});

describe('FEET catalog (Task 16)', () => {
  it('each FEET item has a dedicated builder, zero poke-through on 5 bodies (rest, seated, groove), and a silhouette distinct from combatBoots', () => {
    const store = createStore('high', QUALITY_PROFILES.high);
    const sig = (id: (typeof SHOE_IDS)[number]): [number, number] => {
      const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: 'regular', shoes: { id, color: 0, accent: 2 } });
      rig.root.updateMatrixWorld(true);
      let v = 0;
      const box = new THREE.Box3();
      rig.root.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.layer === 3) { v += o.geometry.attributes.position.count; box.expandByObject(o); } });
      const s = box.getSize(new THREE.Vector3());
      return [v, s.x * s.y * s.z];
    };
    const [bv, bvol] = sig('combatBoots');
    for (const id of SHOE_IDS) {
      expect(GARMENT_DEFS[id].placeholder, id).toBeFalsy();
      if (id !== 'combatBoots') {
        const [v, vol] = sig(id);
        expect(Math.max(Math.abs(v - bv) / bv, Math.abs(vol - bvol) / bvol), `${id} distinct`).toBeGreaterThan(0.05);
      }
      for (const body of BODY_TYPES) {
        const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body, shoes: { id, color: 1, accent: 3 } };
        const rig = buildCharacterRig(spec, { attachInstrument: true });
        expect(countPokeThrough(rig.root).pokes, `${id}/${body} rest`).toBe(0);
        const anim = createGuitaristAnimState(rig);
        for (const t of [0, 0.75, 1.5]) {
          updateGuitaristOrBassist(rig, t, 1 / 60, store, anim);
          expect(countPokeThrough(rig.root).pokes, `${id}/${body} t=${t}`).toBe(0);
        }
        const seated = buildCharacterRig({ ...spec, role: 'drummer' });
        updateDrummer(seated, 0, store, 1 / 60, createMemberActionState<DrummerAction>('beat'));
        expect(countPokeThrough(seated.root).pokes, `${id}/${body} seated`).toBe(0);
      }
    }
  }, 60000);

  it('lowest shoe vertex sits at deck level (|minY| <= 0.01) for every shoe and body', () => {
    for (const id of SHOE_IDS) {
      for (const body of BODY_TYPES) {
        const rig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body, shoes: { id, color: 0, accent: 2 } });
        rig.root.updateMatrixWorld(true);
        const box = new THREE.Box3();
        rig.root.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.layer === 3) box.expandByObject(o); });
        expect(Math.abs(box.min.y), `${id}/${body}`).toBeLessThanOrEqual(0.01);
      }
    }
  });

  it('has no GarmentDef still marked placeholder', () => {
    for (const id of [...TOP_IDS, ...BOTTOM_IDS, ...SHOE_IDS]) expect(GARMENT_DEFS[id].placeholder, id).toBeFalsy();
  });
});

describe('Crowd low LOD (Task 22)', () => {
  it('low LOD rig stays <= 3k tris and uses only MeshToonMaterial / outline-free meshes', () => {
    for (const body of BODY_TYPES) {
      for (const top of TOP_IDS) {
        const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), role: 'crowd' as const, body, top: { id: top, color: 2, accent: 3 } };
        const rig = buildCharacterRig(spec, { lod: 'low', garmentTier: 'toon' });
        let tris = 0;
        rig.root.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          expect(o.name, `${body}/${top}`).not.toBe('AnimeInkOutline');
          if (o.name !== 'FaceDecal') expect(o.material, `${body}/${top} ${o.name}`).toBeInstanceOf(THREE.MeshToonMaterial);
          const g = o.geometry;
          tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
        });
        expect(tris, `${body}/${top}`).toBeLessThanOrEqual(3000);
      }
    }
  });
});

describe('Band rebuild memory (final review #1)', () => {
  const makeBand = () => {
    const scene = new THREE.Scene();
    const lineup = generateBandLineup(DEFAULT_KIKI_SPEC, { vocalist: 1, bassist: 2, drummer: 3 });
    return { scene, lineup, band: new BandRig(scene, lineup, DEFAULT_GUITAR_SPEC, new EventBus()) };
  };
  const memberRoots = (scene: THREE.Scene): THREE.Object3D[] => {
    const out: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o.name.startsWith('char_')) out.push(o); });
    return out;
  };
  const geometries = (roots: THREE.Object3D[]): THREE.BufferGeometry[] => {
    const out: THREE.BufferGeometry[] = [];
    for (const r of roots) r.traverse((o) => { if (o instanceof THREE.Mesh) out.push(o.geometry); });
    return out;
  };

  it('setLineup disposes the geometry of the members it replaces', () => {
    const { scene, lineup, band } = makeBand();
    const old = geometries(memberRoots(scene));
    const disposed = new Set<THREE.BufferGeometry>();
    for (const g of old) g.addEventListener('dispose', () => disposed.add(g));
    band.setLineup(lineup, DEFAULT_GUITAR_SPEC);
    expect(disposed.size).toBe(new Set(old).size);
  });

  it('previewGuitarist swaps only the guitarist rig and disposes the replaced one', () => {
    const { scene, band } = makeBand();
    const before = memberRoots(scene);
    const oldGtr = before.find((r) => r.name.startsWith('char_guitarist_'))!;
    const disposed = new Set<THREE.BufferGeometry>();
    const oldGeos = geometries([oldGtr]);
    for (const g of oldGeos) g.addEventListener('dispose', () => disposed.add(g));
    band.previewGuitarist({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), top: { id: 'hoodie', color: 7, accent: 5 } });
    const after = memberRoots(scene);
    expect(after.filter((r) => !r.name.startsWith('char_guitarist_'))).toEqual(before.filter((r) => !r.name.startsWith('char_guitarist_')));
    expect(after.find((r) => r.name.startsWith('char_guitarist_'))).not.toBe(oldGtr);
    expect(disposed.size).toBe(new Set(oldGeos).size);
  });
});

describe('Clipping across every role idle loop (final review #2)', () => {
  it('has zero poke-through for every TOP on vocalist sing and drummer beat frames (t = 0..2 step 0.125)', () => {
    const store = createStore('high', QUALITY_PROFILES.high);
    for (const body of BODY_TYPES) {
      for (const id of TOP_IDS) {
        const base = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body, top: { id, color: 0, accent: 2 } };
        const singer = buildCharacterRig({ ...base, role: 'vocalist' });
        const drummer = buildCharacterRig({ ...base, role: 'drummer' });
        const voc = createMemberActionState<VocalistAction>('sing');
        const drum = createMemberActionState<DrummerAction>('beat');
        for (let t = 0; t <= 2.0001; t += 0.125) {
          updateVocalist(singer, t, store, 1 / 60, voc);
          const v = countPokeThrough(singer.root);
          expect(v.checked, `${id}/${body} vocalist checked`).toBeGreaterThan(0);
          expect(v.pokes, `${id}/${body} vocalist t=${t}`).toBe(0);
          updateDrummer(drummer, t, store, 1 / 60, drum);
          expect(countPokeThrough(drummer.root).pokes, `${id}/${body} drummer t=${t}`).toBe(0);
        }
      }
    }
  }, 120000);
});

describe('Mesh budget across the catalog (final review #3)', () => {
  const meshCount = (root: THREE.Object3D, skip: THREE.Object3D | null): number => {
    let n = 0;
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === skip) return;
      n++;
    });
    return n;
  };

  it('every TOP × BOTTOM × FEET combination stays within the hero budget (<= 36 meshes, instrument excluded)', () => {
    let worst = 0;
    for (const top of TOP_IDS) for (const bottom of BOTTOM_IDS) for (const shoes of SHOE_IDS) {
      const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: 'heavy' as const, top: { id: top, color: 2, accent: 3 }, bottom: { id: bottom, color: 1, accent: 5 }, shoes: { id: shoes, color: 0, accent: 2 } };
      const rig = buildCharacterRig(spec, { attachInstrument: true });
      const n = meshCount(rig.root, rig.instrument);
      worst = Math.max(worst, n);
      expect(n, `${top}/${bottom}/${shoes}`).toBeLessThanOrEqual(36);
    }
    expect(worst).toBeGreaterThan(0);
  }, 120000);

  // pre-Fase-2 hero = 26 meshes; Low tier may add at most 2 (4 members → ≤ +8 draw calls, ~4% of Low's ~200)
  it('Low-tier band members (lod low) stay within 2 meshes of the pre-Fase-2 baseline (26) for every combination', () => {
    for (const top of TOP_IDS) for (const bottom of BOTTOM_IDS) for (const shoes of SHOE_IDS) {
      const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), top: { id: top, color: 2, accent: 3 }, bottom: { id: bottom, color: 1, accent: 5 }, shoes: { id: shoes, color: 0, accent: 2 } };
      const rig = buildCharacterRig(spec, { attachInstrument: true, lod: 'low', garmentTier: 'toon' });
      expect(meshCount(rig.root, rig.instrument), `${top}/${bottom}/${shoes}`).toBeLessThanOrEqual(28);
    }
  }, 120000);

  it('BandRig builds members with lod low on the toon (Low) tier but keeps hero hair and ink outlines', () => {
    const scene = new THREE.Scene();
    const band = new BandRig(scene, generateBandLineup(DEFAULT_KIKI_SPEC, { vocalist: 1, bassist: 2, drummer: 3 }), DEFAULT_GUITAR_SPEC, new EventBus());
    band.setGarmentTier('toon');
    let gtr: THREE.Object3D | null = null;
    scene.traverse((o) => { if (o.name.startsWith('char_guitarist_')) gtr = o; });
    let outlines = 0;
    let hairLocks = 0;
    gtr!.traverse((o) => {
      if (o.name === 'AnimeInkOutline') outlines++;
      if (o instanceof THREE.Mesh && o.name === 'HairMain') hairLocks += o.geometry.attributes.position.count;
    });
    expect(outlines).toBeGreaterThan(0);
    expect(hairLocks).toBeGreaterThan(1000); // full locks, not the crowd cap
    let laces = 0;
    gtr!.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.layer === 3) laces++; });
    expect(laces).toBeLessThanOrEqual(4); // shoes: leather + rubber per foot, no laces/eyelets
  });
});
