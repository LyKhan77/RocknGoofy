import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildCharacterRig, strapOffset, type CharacterRig } from '../../src/characters/builder';
import { BODY_TYPES, cloneCharacterSpec, DEFAULT_KIKI_SPEC, type BodyType } from '../../src/characters/characterSpec';
import { BODY_FRAMES } from '../../src/characters/body/bodyFrame';
import {
  createGripState,
  createGuitaristAnimState,
  createMemberActionState,
  onPlayerHit,
  triggerGuitaristAction,
  updateGuitaristOrBassist,
  type BassistAction,
  type GripState,
  type GuitaristAnimState,
} from '../../src/characters/animation';
import { createStore } from '../../src/core/store';
import { QUALITY_PROFILES } from '../../src/quality/qualityProfile';
import { BandRig } from '../../src/characters/band';
import { generateBandLineup } from '../../src/characters/lineup';
import { DEFAULT_GUITAR_SPEC } from '../../src/instruments/guitarSpec';
import { EventBus } from '../../src/core/eventBus';

const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
const store = () => {
  const s = createStore('high', QUALITY_PROFILES.high);
  s.phase = 'play';
  return s;
};

function grip(
  role: 'guitarist' | 'bassist',
  body: BodyType,
  prep?: (a: GuitaristAnimState | undefined, g: GripState) => void,
  frames = 1,
) {
  const rig: CharacterRig = buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), role, body }, { attachInstrument: true });
  const s = store();
  const anim = role === 'guitarist' ? createGuitaristAnimState(rig) : undefined;
  const bass = role === 'bassist' ? createMemberActionState<BassistAction>('groove') : undefined;
  const g = createGripState();
  prep?.(anim, g);
  for (let i = 0; i < frames; i++) updateGuitaristOrBassist(rig, 1 + i * 0.016, 0.016, s, anim, bass, g);
  rig.root.updateMatrixWorld(true);
  const hand = (i: 0 | 1) => rig.arms[i].el.getObjectByName('Hand')!;
  const fretSock = rig.instrument!.getObjectByName('FretSocket')!;
  return {
    fret: wp(hand(0)).distanceTo(wp(fretSock)),
    strum: wp(hand(1)).distanceTo(wp(rig.instrument!.getObjectByName('StrumSocket')!)),
    fretY: fretSock.position.y,
  };
}

describe('instrument grip (IK)', () => {
  for (const role of ['guitarist', 'bassist'] as const) {
    for (const body of BODY_TYPES) {
      it(`${role} ${body}: hands sit on the fret and strum sockets`, () => {
        const d = grip(role, body);
        expect(d.fret).toBeLessThan(0.03);
        expect(d.strum).toBeLessThan(0.08);
      });
    }
  }

  it('keeps the fret hand on the neck during a windmill', () => {
    expect(grip('guitarist', 'regular', (a) => triggerGuitaristAction(a!, 'windmill', 2)).fret).toBeLessThan(0.03);
  });

  it('slides the fret hand toward the body for higher lanes', () => {
    const low = grip('guitarist', 'regular', (_, g) => onPlayerHit(g, 0), 30).fretY;
    const high = grip('guitarist', 'regular', (_, g) => onPlayerHit(g, 4), 30).fretY;
    expect(low - high).toBeGreaterThan(0.2);
  });

  it('mounts the strap further forward on a heavy belly', () => {
    expect(strapOffset(BODY_FRAMES.heavy).z - strapOffset(BODY_FRAMES.regular).z).toBeGreaterThan(0.09);
  });
});

function stage() {
  const scene = new THREE.Scene();
  const bus = new EventBus();
  const band = new BandRig(scene, generateBandLineup(DEFAULT_KIKI_SPEC, { vocalist: 1, bassist: 2, drummer: 3 }), DEFAULT_GUITAR_SPEC, bus);
  return { scene, bus, band, s: store() };
}
const named = (root: THREE.Object3D, name: string) => {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name === name) out.push(o);
  });
  return out;
};
const member = (scene: THREE.Scene, role: string) => {
  let r: THREE.Object3D | undefined;
  scene.traverse((o) => {
    if (o.name.startsWith(`char_${role}_`)) r = o;
  });
  return r!;
};

describe('drummer sticks', () => {
  it('gives the drummer a stick in each hand', () => {
    const { scene } = stage();
    expect(named(member(scene, 'drummer'), 'StickTip')).toHaveLength(2);
  });

  it('lands the left stick on the snare at a snare hit', () => {
    const { scene, band, s } = stage();
    s.snare = 1;
    band.update(1, 0.016, new THREE.Vector3(), s);
    scene.updateMatrixWorld(true);
    const [, left] = named(member(scene, 'drummer'), 'StickTip');
    expect(wp(left).distanceTo(wp(scene.getObjectByName('DrumTarget_snare')!))).toBeLessThan(0.05);
  });

  it('lands the right stick on the ride at a beat pulse', () => {
    const { scene, band, s } = stage();
    band.update(Math.PI / 19, 0.016, new THREE.Vector3(), s); // sin(t * 9.5) = 1
    scene.updateMatrixWorld(true);
    const [right] = named(member(scene, 'drummer'), 'StickTip');
    expect(wp(right).distanceTo(wp(scene.getObjectByName('DrumTarget_ride')!))).toBeLessThan(0.05);
  });
});

const isUnder = (o: THREE.Object3D, root: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true;
  return false;
};
const flat = (v: THREE.Vector3) => new THREE.Vector2(v.x, v.z);

describe('vocal mic', () => {
  it('puts the capsule in front of the singer face', () => {
    const { scene, band, s } = stage();
    band.update(1, 0.016, new THREE.Vector3(), s);
    scene.updateMatrixWorld(true);
    const head = wp(named(member(scene, 'vocalist'), 'HeadSphere')[0]);
    const cap = wp(scene.getObjectByName('MicCapsule')!);
    const base = wp(scene.getObjectByName('MicStand')!);
    expect(cap.distanceTo(head)).toBeLessThan(0.45);
    expect(flat(cap).distanceTo(flat(head))).toBeLessThan(flat(base).distanceTo(flat(head)) - 0.2);
  });

  it('raises the capsule for a tall singer', () => {
    const capY = (body: BodyType) => {
      const { scene, band, s } = stage();
      const lineup = generateBandLineup(DEFAULT_KIKI_SPEC, { vocalist: 1, bassist: 2, drummer: 3 });
      band.setLineup({ ...lineup, vocalist: { ...lineup.vocalist, body } }, DEFAULT_GUITAR_SPEC);
      band.update(1, 0.016, new THREE.Vector3(), s);
      scene.updateMatrixWorld(true);
      return wp(scene.getObjectByName('MicCapsule')!).y;
    };
    expect(capY('tall') - capY('short')).toBeGreaterThan(0.1);
  });

  it('hands the mic to the singer during micGrab and returns it', () => {
    const { scene, band, s } = stage();
    band.perform('singer', 'micGrab', 2.4);
    for (let i = 0; i < 60; i++) band.update(1 + i * 0.016, 0.016, new THREE.Vector3(), s);
    expect(isUnder(scene.getObjectByName('Mic')!, member(scene, 'vocalist'))).toBe(true);
    for (let i = 0; i < 160; i++) band.update(2 + i * 0.016, 0.016, new THREE.Vector3(), s);
    expect(isUnder(scene.getObjectByName('Mic')!, scene.getObjectByName('MicStand')!)).toBe(true);
  });
});

const pelvisY = (scene: THREE.Scene, role: string) => {
  let y = 0;
  member(scene, role).traverse((o) => {
    if (o.name === 'Pelvis') y = wp(o).y;
  });
  return y;
};
const tick = (band: BandRig, s: ReturnType<typeof store>, from: number, sec: number) => {
  for (let t = 0; t < sec; t += 0.016) band.update(from + t, 0.016, new THREE.Vector3(), s);
};

describe('Flow attractions', () => {
  it('spotlights the drummer when BLAZE starts, and nobody for the Full Band Peak', () => {
    const { bus, band } = stage();
    const calls: string[] = [];
    band.setSpotlightListener((role) => calls.push(role));
    bus.emit('flow:start', { step: 1 });
    bus.emit('flow:start', { step: 5 });
    expect(calls).toEqual(['drums']);
  });

  it('stands the drummer up for the BLAZE attraction', () => {
    const { scene, bus, band, s } = stage();
    s.phase = 'menu'; // no choreography timer in the way
    tick(band, s, 0, 0.1);
    scene.updateMatrixWorld(true);
    const seated = pelvisY(scene, 'drummer');
    bus.emit('flow:start', { step: 1 });
    tick(band, s, 0.1, 0.8);
    scene.updateMatrixWorld(true);
    expect(pelvisY(scene, 'drummer') - seated).toBeGreaterThan(0.2);
  });

  it('lifts all four members for the Full Band Peak leap, and stops when Flow ends', () => {
    const { scene, bus, band, s } = stage();
    s.phase = 'menu';
    tick(band, s, 0, 0.1);
    scene.updateMatrixWorld(true);
    const roles = ['vocalist', 'guitarist', 'bassist', 'drummer'];
    const base = roles.map((r) => pelvisY(scene, r));
    bus.emit('flow:start', { step: 5 });
    tick(band, s, 0.1, 0.6);
    scene.updateMatrixWorld(true);
    roles.forEach((r, i) => expect(pelvisY(scene, r) - base[i]).toBeGreaterThan(0.15));
    bus.emit('flow:break', { lost: 100 });
    tick(band, s, 0.7, 4.5);
    scene.updateMatrixWorld(true);
    roles.forEach((r, i) => expect(Math.abs(pelvisY(scene, r) - base[i])).toBeLessThan(0.1));
  });
});
