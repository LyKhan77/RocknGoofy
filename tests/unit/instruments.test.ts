import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildStandaloneBassMesh } from '../../src/instruments/bassBuilder';
import { buildDrumKitMesh } from '../../src/instruments/drumKitBuilder';
import { buildStandaloneGuitarMesh } from '../../src/instruments/guitarBuilder';
import { DEFAULT_GUITAR_SPEC, GUITAR_BODIES } from '../../src/instruments/guitarSpec';
import { buildMicStandMesh } from '../../src/instruments/micBuilder';
import { buildAmpHudModel } from '../../src/render/ampHud3d';

function assertValidGroup(group: THREE.Group, minMeshes: number): void {
  const meshes: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });
  expect(meshes.length).toBeGreaterThanOrEqual(minMeshes);
  for (const m of meshes) {
    const pos = m.geometry.attributes.position as THREE.BufferAttribute;
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
  }
}

// Full mesh builds take ~2.6 s alone; the 5 s default has no headroom when the suite runs files in parallel.
describe('Procedural Instrument Builders (Slice 2)', { timeout: 20_000 }, () => {
  it('builds all 4 lead guitar silhouettes with detailed semantic sub-meshes', () => {
    for (const body of GUITAR_BODIES) {
      const grp = buildStandaloneGuitarMesh({ ...DEFAULT_GUITAR_SPEC, body, finish: { kind: 'solid', primary: 0 } });
      assertValidGroup(grp, 9);
      const names = new Set(grp.children.map((c) => c.name));
      expect(names.has('GuitarBody')).toBe(true);
      expect(names.has('Fretboard')).toBe(true);
      expect(names.has('Frets')).toBe(true);
      expect(names.has('GuitarHardware')).toBe(true);
      expect(names.has('GuitarStrings')).toBe(true);
    }
  });

  it('builds 4-string offset bass guitar with dedicated frets, pickups, hardware, and strings', () => {
    const bass = buildStandaloneBassMesh({ ...DEFAULT_GUITAR_SPEC, finish: { kind: 'solid', primary: 4 }, pickguard: 'none' });
    assertValidGroup(bass, 8);
    expect(bass.children.some((c) => c.name === 'BassStrings')).toBe(true);
  });

  it('builds 5-piece drum kit with 5 animated brass cymbals and mic stand with grille + cable', () => {
    const kit = buildDrumKitMesh();
    expect(kit.cymbals.length).toBe(5);
    assertValidGroup(kit.group, 10);

    const { stand, mic } = buildMicStandMesh({ capsuleY: 2.38 });
    assertValidGroup(stand, 5);
    expect(stand.children.some((c) => c.name === 'MicXLRCable')).toBe(true);
    expect(mic.getObjectByName('MicCapsule')).toBeTruthy();
  });

  it('builds 3D explosive AMP-TO-11 widget with rotating knob, 2 speakers, 2 vacuum tubes, and 11 arc segments', () => {
    const amp = buildAmpHudModel();
    assertValidGroup(amp.root, 12);
    expect(amp.speakers.length).toBe(2);
    expect(amp.tubeCores.length).toBe(2);
    expect(amp.arcMats.length).toBe(11);
    expect(amp.knobGroup.name).toBe('DialKnob0To11');
  });
});
