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
