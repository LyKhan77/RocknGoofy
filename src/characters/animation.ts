import * as THREE from 'three';
import type { GameState } from '../core/store';
import type { CharacterRig } from './builder';

export type GuitaristAction = 'strum' | 'windmill' | 'kneelSolo' | 'flinch' | 'overdrive';

export interface GuitaristAnimState {
  action: GuitaristAction;
  actionTimer: number;
  mixer: THREE.AnimationMixer;
  introClip: THREE.AnimationClip;
}

/**
 * Create ADR-0006 keyframe clip running on the Guitarist pivot rig via AnimationMixer.
 */
export function createGuitaristAnimState(rig: CharacterRig): GuitaristAnimState {
  rig.torso.name = 'gtr_torso';
  rig.head.name = 'gtr_head';
  rig.arms[1].sh.name = 'gtr_r_shoulder';

  // Power-pose intro flourish keyframe track on pivot rig (no Blender skinning needed)
  const times = [0, 0.35, 0.75, 1.1];
  const torsoTrack = new THREE.NumberKeyframeTrack('gtr_torso.rotation[x]', times, [0.05, -0.22, -0.18, 0.05]);
  const armTrack = new THREE.NumberKeyframeTrack('gtr_r_shoulder.rotation[x]', times, [-0.46, -2.5, -2.2, -0.46]);
  const introClip = new THREE.AnimationClip('gtr_intro', 1.1, [torsoTrack, armTrack]);

  return {
    action: 'strum',
    actionTimer: 0,
    mixer: new THREE.AnimationMixer(rig.root),
    introClip,
  };
}

export function triggerGuitaristAction(
  anim: GuitaristAnimState,
  action: GuitaristAction,
  durationSec: number,
): void {
  anim.action = action;
  anim.actionTimer = durationSec;
  if (action === 'overdrive') {
    const act = anim.mixer.clipAction(anim.introClip);
    act.reset();
    act.setLoop(THREE.LoopOnce, 1);
    act.play();
  }
}

/**
 * Layered procedural animation (ADR-0006):
 * 1. Audio groove (bass bounce, mid headbang)
 * 2. Action state (strum / windmill / kneelSolo / flinch / overdrive)
 * 3. Personality modifier (per-rig speed & phase)
 * 4. Lightweight fret-hand IK tracking the guitar neck
 */
export function updateGuitaristOrBassist(
  rig: CharacterRig,
  t: number,
  dt: number,
  store: GameState,
  anim?: GuitaristAnimState,
): void {
  const bass = store.bassLevel;
  const mid = store.midLevel;
  const sp = rig.speed;
  const ph = rig.phase;

  let action: GuitaristAction = 'strum';
  if (anim) {
    if (anim.actionTimer > 0) {
      anim.actionTimer = Math.max(0, anim.actionTimer - dt);
      if (anim.actionTimer === 0) anim.action = 'strum';
    }
    if (store.mult >= 4 && anim.action === 'strum') action = 'overdrive';
    else action = anim.action;
  }

  // Layer 1 + 3: Base groove + personality
  rig.pelvis.position.y = Math.max(0, Math.sin(t * 5.6 + ph)) * 0.06 * bass;
  rig.torso.rotation.x = 0.06 + Math.sin(t * sp + ph) * 0.09 * (0.4 + mid);
  rig.torso.rotation.y = Math.sin(t * sp * 0.4 + ph) * 0.12;
  rig.head.rotation.x = Math.sin(t * sp * 2.2 + ph) * (0.16 + mid * 0.58);
  rig.head.rotation.z = Math.sin(t * sp * 0.7 + ph) * 0.10;

  // Layer 4: Lightweight fret-hand IK — arms[0] (-X side) reaches up onto the neck, arms[1] (+X side) strums across body
  const fretWalk = Math.sin(t * 2.4 + ph) * 0.12;
  rig.arms[0].sh.rotation.x = -0.82;
  rig.arms[0].sh.rotation.z = 0.22 + fretWalk * 0.4;
  rig.arms[0].el.rotation.x = -0.88;
  rig.arms[0].el.rotation.z = 0.48 + fretWalk;

  // Right arm strum across guitar body
  rig.arms[1].sh.rotation.x = -0.58 + Math.sin(t * sp * 4 + ph) * (0.14 + mid * 0.22);
  rig.arms[1].sh.rotation.z = -0.26;
  rig.arms[1].el.rotation.x = -0.92;
  rig.arms[1].el.rotation.z = -0.58;

  // Layer 2: Action state overrides (Guitarist signature moves)
  if (action === 'windmill') {
    rig.arms[1].sh.rotation.x = -(t * 14.0) % (Math.PI * 2);
    rig.arms[1].el.rotation.x = -0.18;
    rig.torso.rotation.x = 0.18;
  } else if (action === 'kneelSolo') {
    rig.pelvis.position.y = -0.32;
    rig.torso.rotation.x = -0.24;
    rig.head.rotation.x = -0.30 + Math.sin(t * 10) * 0.14;
  } else if (action === 'flinch') {
    rig.torso.rotation.x = -0.26;
    rig.torso.rotation.z = Math.sin(t * 44) * 0.14;
    rig.head.rotation.z = Math.sin(t * 52) * 0.24;
  } else if (action === 'overdrive') {
    rig.torso.rotation.x = -0.18 + Math.sin(t * 8) * 0.08;
    rig.head.rotation.x = -0.20 + Math.sin(t * 9) * 0.22;
    rig.arms[1].sh.rotation.x = -0.65 + Math.sin(t * 16) * 0.45;
  } else {
    rig.torso.rotation.z = 0;
  }

  if (anim) anim.mixer.update(dt);
}

export function updateVocalist(rig: CharacterRig, t: number, store: GameState): void {
  const bass = store.bassLevel;
  const mid = store.midLevel;
  const ph = rig.phase;

  rig.torso.rotation.x = 0.12 + mid * 0.22;
  rig.torso.rotation.y = Math.sin(t * 1.1 + ph) * 0.22;
  rig.head.rotation.x = -0.14 - mid * 0.26;
  rig.arms[1].sh.rotation.x = -1.30 - mid * 0.18;
  rig.arms[1].sh.rotation.z = -0.16;
  rig.arms[1].el.rotation.x = -0.62;
  rig.arms[1].el.rotation.z = -0.24;

  const raise = Math.min(1, store.combo / 30);
  rig.arms[0].sh.rotation.x = -0.14 - raise * 2.55;
  rig.arms[0].sh.rotation.z = -0.12 - raise * 0.34;
  rig.arms[0].el.rotation.x = -0.30 + raise * 0.22;
  rig.pelvis.position.y = Math.max(0, Math.sin(t * 4.4 + ph)) * 0.07 * (0.3 + bass);
}

export function updateDrummer(rig: CharacterRig, t: number, store: GameState): void {
  const mid = store.midLevel;
  const snare = store.snare;
  const hat = Math.max(0, Math.sin(t * 9.5));

  rig.head.rotation.x = Math.sin(t * 6.8) * (0.10 + mid * 0.34);
  rig.arms[0].sh.rotation.x = -1.02 - hat * 0.20;
  rig.arms[0].sh.rotation.z = -0.52;
  rig.arms[0].el.rotation.x = -0.86 - hat * 0.24;
  rig.arms[1].sh.rotation.x = -0.98 - snare * 0.42;
  rig.arms[1].sh.rotation.z = 0.44;
  rig.arms[1].el.rotation.x = -0.74 - snare * 0.52;
  rig.torso.rotation.x = 0.16 + snare * 0.10;
}
