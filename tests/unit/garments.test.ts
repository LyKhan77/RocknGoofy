import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGuitaristAnimState, updateDrummer, updateGuitaristOrBassist, createMemberActionState, type DrummerAction } from '../../src/characters/animation';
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
