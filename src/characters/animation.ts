import * as THREE from 'three';
import type { GameState } from '../core/store';
import { STICK_LEN, type DrumTarget } from '../instruments/drumKitBuilder';
import { setFretPos } from '../instruments/gripSockets';
import { mouthPoint, type ArmJoint, type CharacterRig } from './builder';
import { reachFor, restShoulder } from './ik';

/** Instrument roll on the strap: neck about 35-40 degrees above horizontal so the fret hand works at shoulder height. */
const GUITAR_TILT = 0.95;
const BASS_TILT = 1.0;

export type GuitaristAction = 'strum' | 'windmill' | 'kneelSolo' | 'flinch' | 'overdrive' | 'bandLeap';
export type VocalistAction = 'sing' | 'micLean' | 'crowdPoint' | 'jumpKick' | 'micGrab' | 'bandLeap';
export type BassistAction = 'groove' | 'lowGroove' | 'neckSwing' | 'groundStomp' | 'bandLeap';
export type DrummerAction = 'beat' | 'doubleCrash' | 'rapidFill' | 'stickTwirl' | 'bandLeap';

/** Full Band Peak leap: everyone off the ground together. */
function leap(rig: CharacterRig, progress: number): void {
  const arc = Math.sin(Math.min(1, progress) * Math.PI);
  rig.pelvis.position.y = 0.55 * arc;
  rig.legs[0].hip.rotation.set(-0.55 * arc, 0, -0.18);
  rig.legs[0].knee.rotation.set(1.05 * arc, 0, 0);
  rig.legs[1].hip.rotation.set(-0.35 * arc, 0, 0.18);
  rig.legs[1].knee.rotation.set(0.9 * arc, 0, 0);
  rig.torso.rotation.x = -0.18 * arc;
}

export interface GuitaristAnimState {
  action: GuitaristAction;
  actionTimer: number;
  actionDuration: number;
  mixer: THREE.AnimationMixer;
  introClip: THREE.AnimationClip;
}

export interface MemberActionState<T extends string> {
  action: T;
  timer: number;
  duration: number;
}

export function createMemberActionState<T extends string>(idle: T): MemberActionState<T> {
  return { action: idle, timer: 0, duration: 1 };
}

export function triggerMemberAction<T extends string>(
  state: MemberActionState<T>,
  action: T,
  durationSec: number,
): void {
  state.action = action;
  state.timer = durationSec;
  state.duration = Math.max(0.1, durationSec);
}

function advanceAction<T extends string>(state: MemberActionState<T>, idle: T, dt: number): number {
  if (state.timer > 0) {
    state.timer = Math.max(0, state.timer - dt);
    if (state.timer === 0) state.action = idle;
  }
  return state.timer > 0 ? 1 - state.timer / state.duration : 0;
}

/**
 * Create ADR-0006 keyframe clip running on the Guitarist pivot rig via AnimationMixer.
 */
export function createGuitaristAnimState(rig: CharacterRig): GuitaristAnimState {
  rig.torso.name = 'gtr_torso';
  rig.head.name = 'gtr_head';
  rig.arms[1].sh.name = 'gtr_r_shoulder';

  const times = [0, 0.35, 0.75, 1.1];
  const torsoTrack = new THREE.NumberKeyframeTrack('gtr_torso.rotation[x]', times, [0.05, -0.24, -0.18, 0.05]);
  const armTrack = new THREE.NumberKeyframeTrack('gtr_r_shoulder.rotation[x]', times, [-0.46, -2.55, -2.2, -0.46]);
  const introClip = new THREE.AnimationClip('gtr_intro', 1.1, [torsoTrack, armTrack]);

  return {
    action: 'strum',
    actionTimer: 0,
    actionDuration: 1.0,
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
  anim.actionDuration = Math.max(0.1, durationSec);
  if (action === 'overdrive') {
    const act = anim.mixer.clipAction(anim.introClip);
    act.reset();
    act.setLoop(THREE.LoopOnce, 1);
    act.play();
  }
}

function resetStandingLegs(rig: CharacterRig, bounce: number, wide = 0.14): void {
  rig.pelvis.position.set(0, bounce, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.legs[0].hip.rotation.set(-0.08 - bounce * 0.35, 0, -wide);
  rig.legs[0].knee.rotation.set(0.14 + bounce * 0.45, 0, 0);
  rig.legs[1].hip.rotation.set(-0.08 - bounce * 0.35, 0, wide);
  rig.legs[1].knee.rotation.set(0.14 + bounce * 0.45, 0, 0);
}

/**
 * Explosive layered procedural animation for Kiki (Guitarist) and Bassist:
 * 1. Audio groove (bass bounce, knee flex, spine twist, mid headbang)
 * 2. Explosive signature action scenes (Power-Slide / Windmill / Overdrive Jump-Split / Low-Stance Groove / Neck-Swing)
 * 3. Personality modifier & fret-hand IK tracking
 */
export function updateGuitaristOrBassist(
  rig: CharacterRig,
  t: number,
  dt: number,
  store: GameState,
  anim?: GuitaristAnimState,
  bassAnim?: MemberActionState<BassistAction>,
  grip?: GripState,
): void {
  const bass = store.bassLevel;
  const mid = store.midLevel;
  const sp = rig.speed;
  const ph = rig.phase;
  const energy = store.phase === 'play' ? 0.55 + Math.min(1, store.combo / 25) * 0.65 : 0.7;

  let action: GuitaristAction = 'strum';
  let gProgress = 0;
  if (anim) {
    if (anim.actionTimer > 0) {
      anim.actionTimer = Math.max(0, anim.actionTimer - dt);
      if (anim.actionTimer === 0) anim.action = 'strum';
    }
    gProgress = anim.actionTimer > 0 ? 1 - anim.actionTimer / anim.actionDuration : 0;
    if (store.mult >= 4 && anim.action === 'strum') action = 'overdrive';
    else action = anim.action;
  }

  const bProgress = bassAnim ? advanceAction(bassAnim, 'groove', dt) : 0;
  restShoulder(rig.arms[0]);
  restShoulder(rig.arms[1]);

  // Base energetic rock stance with articulated knee bounce & spine twist
  const grooveBounce = Math.max(0, Math.sin(t * 6.0 + ph)) * (0.08 + bass * 0.12) * energy;
  resetStandingLegs(rig, grooveBounce, 0.16);
  rig.torso.rotation.x = 0.08 + Math.sin(t * sp + ph) * 0.12 * (0.5 + mid);
  rig.torso.rotation.y = Math.sin(t * sp * 0.55 + ph) * 0.22 * energy;
  rig.torso.rotation.z = Math.sin(t * sp * 0.7 + ph) * 0.08;
  rig.head.rotation.x = Math.sin(t * sp * 2.3 + ph) * (0.20 + mid * 0.62);
  rig.head.rotation.z = Math.sin(t * sp * 0.8 + ph) * 0.14;

  // Default instrument angle
  if (rig.instrument) {
    rig.instrument.rotation.z = rig.spec.role === 'bassist' ? BASS_TILT : GUITAR_TILT;
  }


  // ---- KIKI (GUITARIST) EXPLOSIVE ACTION SCENES ----
  if (action === 'windmill') {
    // 360° high-speed windmill strum + rhythmic jump!
    const hop = Math.abs(Math.sin(gProgress * Math.PI * 3)) * 0.34;
    rig.pelvis.position.y = hop;
    rig.legs[0].hip.rotation.set(-0.35 - hop * 0.6, 0, -0.28);
    rig.legs[0].knee.rotation.set(0.55 + hop * 0.8, 0, 0);
    rig.legs[1].hip.rotation.set(0.25, 0, 0.28);
    rig.legs[1].knee.rotation.set(0.42, 0, 0);
    rig.arms[1].sh.rotation.set(-(t * 17.5) % (Math.PI * 2), 0, -0.26);
    rig.arms[1].el.rotation.set(-0.14, 0, 0);
    rig.torso.rotation.x = 0.22;
    rig.torso.rotation.y = Math.sin(t * 8) * 0.32;
    rig.head.rotation.x = Math.sin(t * 14) * 0.38;
  } else if (action === 'kneelSolo') {
    // Power-Slide / Knee-Drop Anime Shred Pose (matches refs/characters/anime-guitarist-kiki.png)
    const env = Math.sin(Math.min(1, gProgress) * Math.PI);
    rig.pelvis.position.set(0, -0.36 * env, 0.24 * env);
    rig.pelvis.rotation.y = -0.28 * env;
    rig.legs[0].hip.rotation.set(-1.12 * env, 0, -0.30 * env);
    rig.legs[0].knee.rotation.set(1.38 * env, 0, 0);
    rig.legs[1].hip.rotation.set(0.58 * env, 0, 0.34 * env);
    rig.legs[1].knee.rotation.set(1.25 * env, 0, 0);
    rig.torso.rotation.x = -0.34 * env;
    rig.torso.rotation.z = 0.16 * env;
    rig.head.rotation.x = -0.32 * env + Math.sin(t * 13) * 0.18;
    if (rig.instrument) rig.instrument.rotation.z = GUITAR_TILT + 0.34 * env;
  } else if (action === 'flinch') {
    // Amp-Shock Recoil
    rig.pelvis.position.z = -0.18;
    rig.torso.rotation.x = -0.32;
    rig.torso.rotation.z = Math.sin(t * 48) * 0.22;
    rig.head.rotation.z = Math.sin(t * 56) * 0.30;
    rig.legs[0].hip.rotation.x = -0.26;
    rig.legs[1].hip.rotation.x = -0.26;
    rig.arms[0].sh.rotation.set(-0.84, 0, 0.24);
    rig.arms[0].el.rotation.set(-0.88, 0, 0.48);
    rig.arms[1].sh.rotation.set(-0.58, 0, -0.26);
    rig.arms[1].el.rotation.set(-0.92, 0, -0.58);
  } else if (action === 'overdrive') {
    // Explosive Overdrive Jump-Split + Lightning Guitar Lift!
    const jumpArc = Math.abs(Math.sin(t * 5.2)) * 0.62;
    rig.pelvis.position.y = jumpArc;
    rig.legs[0].hip.rotation.set(-0.35 * jumpArc, 0, -0.24 - jumpArc * 0.52);
    rig.legs[0].knee.rotation.set(0.32 + jumpArc * 0.85, 0, 0);
    rig.legs[1].hip.rotation.set(-0.35 * jumpArc, 0, 0.24 + jumpArc * 0.52);
    rig.legs[1].knee.rotation.set(0.32 + jumpArc * 0.85, 0, 0);
    rig.torso.rotation.x = -0.22 + Math.sin(t * 9) * 0.12;
    rig.torso.rotation.y = Math.sin(t * 6.5) * 0.38;
    rig.head.rotation.x = -0.24 + Math.sin(t * 11) * 0.26;
    if (rig.instrument) rig.instrument.rotation.z = GUITAR_TILT + 0.28 + Math.sin(t * 10) * 0.12;
  } else if (action === 'bandLeap') {
    leap(rig, gProgress);
  }

  // ---- BASSIST EXPLOSIVE ACTION SCENES ----
  if (bassAnim && bassAnim.action === 'lowGroove') {
    const env = Math.sin(bProgress * Math.PI);
    const bounce = Math.sin(t * 11.5) * 0.09;
    rig.pelvis.position.y = -0.24 * env + bounce;
    rig.legs[0].hip.rotation.set(-0.55 * env, 0, -0.36 * env);
    rig.legs[0].knee.rotation.set(0.95 * env, 0, 0);
    rig.legs[1].hip.rotation.set(-0.55 * env, 0, 0.36 * env);
    rig.legs[1].knee.rotation.set(0.95 * env, 0, 0);
    rig.torso.rotation.x = 0.24 * env;
    rig.head.rotation.x = Math.sin(t * 12) * 0.42;
  } else if (bassAnim && bassAnim.action === 'neckSwing') {
    const env = Math.sin(bProgress * Math.PI);
    rig.pelvis.position.y = 0.18 * env;
    rig.torso.rotation.y = 0.42 * env;
    rig.torso.rotation.z = -0.24 * env;
    rig.legs[0].hip.rotation.set(-0.30 * env, 0, -0.28);
    rig.legs[1].hip.rotation.set(0.24 * env, 0, 0.28);
    if (rig.instrument) rig.instrument.rotation.z = BASS_TILT + 0.55 * env;
  } else if (bassAnim && bassAnim.action === 'groundStomp') {
    // Knee up, then slam the boot down on the beat
    const lift = bProgress < 0.55 ? Math.sin((bProgress / 0.55) * (Math.PI / 2)) : Math.max(0, 1 - (bProgress - 0.55) / 0.12);
    const slam = bProgress > 0.55 && bProgress < 0.8 ? 1 : 0;
    rig.legs[1].hip.rotation.set(-1.15 * lift, 0, 0.16);
    rig.legs[1].knee.rotation.set(1.45 * lift, 0, 0);
    rig.pelvis.position.y = 0.08 * lift - 0.12 * slam;
    rig.torso.rotation.x = 0.28 * lift + 0.2 * slam;
    if (rig.instrument) rig.instrument.rotation.z = BASS_TILT + 0.3 * lift;
  } else if (bassAnim && bassAnim.action === 'bandLeap') {
    leap(rig, bProgress);
  }

  if (anim) anim.mixer.update(dt);

  // Hands lock onto the instrument (FK only for the windmill strum arm and the flinch recoil)
  if (rig.instrument && action !== 'flinch') {
    const g = grip ?? defaultGrip(rig);
    g.fretPos += (g.fretTarget - g.fretPos) * (1 - Math.exp(-dt / 0.12));
    g.strumKick *= Math.exp(-dt / 0.08);
    setFretPos(rig.instrument, g.fretPos);
    const fret = rig.instrument.getObjectByName('FretSocket');
    const strum = rig.instrument.getObjectByName('StrumSocket');
    if (fret) lockHand(rig, rig.arms[0], fret.getWorldPosition(_target), -1);
    if (strum && action !== 'windmill') {
      const swing = Math.sin(t * sp * 4.4 + ph) * (0.02 + mid * 0.03) * (action === 'overdrive' ? 2 : 1) + g.strumKick * 0.05;
      lockHand(rig, rig.arms[1], strum.getWorldPosition(_target).add(_up.set(0, swing, 0)), 1);
    }
  }
}

/** Palm-on-instrument state driven by the player's hits: fret hand slides with the lane, strum hand kicks. */
export interface GripState {
  fretPos: number;
  fretTarget: number;
  strumKick: number;
}

export function createGripState(): GripState {
  return { fretPos: 0.45, fretTarget: 0.45, strumKick: 0 };
}

/** Lane 0 frets by the nut, lane 4 up by the body; every hit also kicks one strum. */
export function onPlayerHit(grip: GripState, lane: number): void {
  grip.fretTarget = 0.15 + Math.max(0, Math.min(4, lane)) * 0.15;
  grip.strumKick = 1;
}

const _target = new THREE.Vector3();
const _up = new THREE.Vector3();
const _pole = new THREE.Vector3();
const fallbackGrips = new WeakMap<CharacterRig, GripState>();

function defaultGrip(rig: CharacterRig): GripState {
  let g = fallbackGrips.get(rig);
  if (!g) fallbackGrips.set(rig, (g = createGripState()));
  return g;
}

/** IK one arm onto a world target; the elbow points down, back and out to its own side (side = -1 / +1). */
function lockHand(rig: CharacterRig, arm: ArmJoint, target: THREE.Vector3, side: number): void {
  rig.torso.localToWorld(_pole.set(side * 0.9 + arm.sh.position.x, arm.sh.position.y - 0.7, -0.35));
  reachFor(arm, target, _pole);
}

/**
 * Explosive Vocalist animation with Mic-Stand Lean-Back Scream, Stage-Edge Crowd Point, and Jump-Kick.
 */
export function updateVocalist(
  rig: CharacterRig,
  t: number,
  store: GameState,
  dt = 0.016,
  actionState?: MemberActionState<VocalistAction>,
  mic?: MicRig,
): void {
  restShoulder(rig.arms[0]);
  restShoulder(rig.arms[1]);
  const bass = store.bassLevel;
  const mid = store.midLevel;
  const ph = rig.phase;
  const progress = actionState ? advanceAction(actionState, 'sing', dt) : 0;
  const act = actionState?.action ?? 'sing';

  const bounce = Math.max(0, Math.sin(t * 5.2 + ph)) * (0.07 + bass * 0.11);
  resetStandingLegs(rig, bounce, 0.15);

  rig.torso.rotation.x = 0.12 + mid * 0.24;
  rig.torso.rotation.y = Math.sin(t * 1.6 + ph) * 0.28;
  rig.torso.rotation.z = Math.sin(t * 2.1 + ph) * 0.08;
  rig.head.rotation.x = -0.14 - mid * 0.30;
  rig.head.rotation.z = Math.sin(t * 2.6 + ph) * 0.12;

  // Right arm gripping mic, left arm pumping to crowd
  rig.arms[1].sh.rotation.set(-1.32 - mid * 0.20, 0, -0.16);
  rig.arms[1].el.rotation.set(-0.62, 0, -0.24);
  const raise = Math.min(1, store.combo / 25);
  rig.arms[0].sh.rotation.set(-0.18 - raise * 2.55, 0, -0.14 - raise * 0.38);
  rig.arms[0].el.rotation.set(-0.30 + raise * 0.22, 0, 0);

  if (act === 'micLean') {
    // Dramatic lean-back rock scream!
    const env = Math.sin(progress * Math.PI);
    rig.pelvis.position.set(0, -0.12 * env, -0.16 * env);
    rig.legs[0].hip.rotation.set(-0.44 * env, 0, -0.22);
    rig.legs[0].knee.rotation.set(0.62 * env, 0, 0);
    rig.legs[1].hip.rotation.set(0.32 * env, 0, 0.22);
    rig.legs[1].knee.rotation.set(0.45 * env, 0, 0);
    rig.torso.rotation.x = -0.38 * env;
    rig.head.rotation.x = -0.42 * env;
    rig.arms[0].sh.rotation.set(-2.85 * env, 0, -0.45 * env);
  } else if (act === 'crowdPoint') {
    // Stage-edge power lunge pointing out to festival crowd
    const env = Math.sin(progress * Math.PI);
    rig.pelvis.position.set(0, -0.16 * env, 0.30 * env);
    rig.legs[0].hip.rotation.set(-0.65 * env, 0, -0.20);
    rig.legs[0].knee.rotation.set(0.85 * env, 0, 0);
    rig.legs[1].hip.rotation.set(0.55 * env, 0, 0.20);
    rig.legs[1].knee.rotation.set(0.28 * env, 0, 0);
    rig.torso.rotation.x = 0.34 * env;
    rig.arms[0].sh.rotation.set(-1.55 * env, 0, -0.10);
    rig.arms[0].el.rotation.set(-0.08, 0, 0);
  } else if (act === 'jumpKick') {
    // Explosive aerial anime rock jump-kick!
    const arc = Math.sin(progress * Math.PI);
    rig.pelvis.position.y = arc * 0.72;
    rig.pelvis.rotation.y = 0.35 * arc;
    rig.legs[0].hip.rotation.set(-1.28 * arc, 0, -0.22);
    rig.legs[0].knee.rotation.set(0.16 * arc, 0, 0);
    rig.legs[1].hip.rotation.set(0.48 * arc, 0, 0.28);
    rig.legs[1].knee.rotation.set(1.15 * arc, 0, 0);
    rig.torso.rotation.x = -0.26 * arc;
    rig.arms[0].sh.rotation.set(-2.35 * arc, 0, -0.75 * arc);
    rig.arms[1].sh.rotation.set(-2.15 * arc, 0, 0.65 * arc);
  } else if (act === 'bandLeap') {
    leap(rig, progress);
    rig.arms[0].sh.rotation.set(-2.6 * Math.sin(progress * Math.PI), 0, -0.4);
  } else if (act === 'micGrab') {
    // Mic off the stand: step in, lean toward the crowd at the peak
    const env = Math.sin(progress * Math.PI);
    rig.pelvis.position.set(0, -0.08 * env, 0.22 * env);
    rig.torso.rotation.x = 0.2 * env;
    rig.arms[0].sh.rotation.set(-2.4 * env, 0, -0.5 * env);
  }

  if (mic) holdMic(rig, mic, act, progress, t);
}

/** The stage mic and the clip it rests in on the stand. */
export interface MicRig {
  mic: THREE.Object3D;
  clip: THREE.Object3D;
}

const _mouth = new THREE.Vector3();
const _micGoal = new THREE.Vector3();
const _crowd = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _handQ = new THREE.Quaternion();
const MIC_AXIS = new THREE.Vector3(0, 1, 0);

function seatMic(m: MicRig): void {
  if (m.mic.parent === m.clip) return;
  m.clip.add(m.mic);
  m.mic.position.set(0, 0, 0);
  m.mic.quaternion.identity();
}

/** Mic hand (arms[1]): rests on the stand mic, or carries it to the mouth and out to the crowd during micGrab. */
function holdMic(rig: CharacterRig, m: MicRig, act: VocalistAction, progress: number, t: number): void {
  const arm = rig.arms[1];
  const hand = arm.el.getObjectByName('Hand');
  if (!hand) return;
  rig.torso.localToWorld(_pole.set(0.9 + arm.sh.position.x, arm.sh.position.y - 0.7, -0.35));
  mouthPoint(rig, _mouth);
  if (act === 'micGrab' && progress > 0.15 && progress < 0.85) {
    const out = Math.sin(((progress - 0.15) / 0.7) * Math.PI);
    rig.root.localToWorld(_crowd.set(0.32, 0, 0.75));
    _crowd.y = _mouth.y + 0.18;
    rig.root.localToWorld(_micGoal.set(0.06, 0, 0.16));
    _micGoal.y = _mouth.y - 0.12;
    _micGoal.lerp(_crowd, out);
    reachFor(arm, _micGoal, _pole);
    if (m.mic.parent !== hand) {
      hand.add(m.mic);
      m.mic.position.set(0, 0, 0);
    }
    // Capsule at the lips while singing, tipped out to the crowd at the peak
    _aim.subVectors(_mouth, hand.getWorldPosition(_micGoal)).normalize();
    _crowd.sub(_mouth).normalize();
    _aim.lerp(_crowd, out).normalize();
    hand.getWorldQuaternion(_handQ).invert();
    m.mic.quaternion.setFromUnitVectors(MIC_AXIS, _aim.applyQuaternion(_handQ));
    return;
  }
  seatMic(m);
  if (act === 'micGrab' || (act === 'sing' && Math.floor(t / 4) % 2 === 1)) reachFor(arm, m.mic.getWorldPosition(_micGoal), _pole);
}

/**
 * Explosive Drummer animation with Double-Stick Overhead Cymbal Crash and Rapid Double-Kick Fill.
 */
export function updateDrummer(
  rig: CharacterRig,
  t: number,
  store: GameState,
  dt = 0.016,
  actionState?: MemberActionState<DrummerAction>,
  targets?: Record<DrumTarget, THREE.Object3D>,
): void {
  restShoulder(rig.arms[0]);
  restShoulder(rig.arms[1]);
  const mid = store.midLevel;
  const snare = store.snare;
  const hat = Math.max(0, Math.sin(t * 9.5));
  const progress = actionState ? advanceAction(actionState, 'beat', dt) : 0;
  const act = actionState?.action ?? 'beat';
  let restY = rig.pelvis.userData.restY as number | undefined;
  if (restY === undefined) rig.pelvis.userData.restY = restY = rig.pelvis.position.y;
  rig.pelvis.position.y = restY;
  if (act === 'stickTwirl') rig.pelvis.position.y = restY + 0.45 * Math.sin(progress * Math.PI);
  else if (act === 'bandLeap') rig.pelvis.position.y = restY + 0.6 * Math.sin(progress * Math.PI);

  rig.head.rotation.x = Math.sin(t * 7.2) * (0.14 + mid * 0.38);
  rig.head.rotation.z = Math.sin(t * 3.6) * 0.10;
  rig.torso.rotation.x = 0.16 + snare * 0.14;
  rig.torso.rotation.y = Math.sin(t * 3.2) * 0.14;

  rig.arms[0].sh.rotation.set(-1.02 - hat * 0.24, 0, -0.52);
  rig.arms[0].el.rotation.set(-0.86 - hat * 0.26, 0, 0);
  rig.arms[1].sh.rotation.set(-0.98 - snare * 0.46, 0, 0.44);
  rig.arms[1].el.rotation.set(-0.74 - snare * 0.54, 0, 0);

  // Double-kick foot bounce on seated legs
  rig.legs[0].knee.rotation.x = Math.max(0, Math.sin(t * 10)) * 0.14;
  rig.legs[1].knee.rotation.x = store.kick * 0.28;

  if (act === 'doubleCrash') {
    // Both arms flung sky-high crashing both overhead brass cymbals!
    const slam = Math.sin(progress * Math.PI);
    const strike = progress > 0.55 ? (progress - 0.55) / 0.45 : 0;
    const armX = -2.65 * slam + strike * 1.45;
    rig.arms[0].sh.rotation.set(armX, 0, -0.78 * slam);
    rig.arms[0].el.rotation.set(-0.22, 0, 0);
    rig.arms[1].sh.rotation.set(armX, 0, 0.78 * slam);
    rig.arms[1].el.rotation.set(-0.22, 0, 0);
    rig.torso.rotation.x = -0.18 * slam + strike * 0.45;
    rig.head.rotation.x = -0.35 * slam + strike * 0.55;
  } else if (act === 'rapidFill') {
    // Turbo alternating snare/tom fill + furious double-kick + wild headbang
    const roll = Math.sin(t * 34);
    rig.arms[0].sh.rotation.set(-1.18 + roll * 0.48, 0, -0.38);
    rig.arms[0].el.rotation.set(-0.75 - roll * 0.52, 0, 0);
    rig.arms[1].sh.rotation.set(-1.18 - roll * 0.48, 0, 0.38);
    rig.arms[1].el.rotation.set(-0.75 + roll * 0.52, 0, 0);
    rig.torso.rotation.y = Math.sin(t * 14) * 0.28;
    rig.head.rotation.x = Math.sin(t * 18) * 0.45;
    rig.legs[0].knee.rotation.x = Math.abs(Math.sin(t * 22)) * 0.28;
    rig.legs[1].knee.rotation.x = Math.abs(Math.cos(t * 22)) * 0.28;
  }

  // Sticks land on the kit without crossing arms: right hand keeps time on the ride, left hand plays the snare
  if (targets) {
    let leftT: DrumTarget = 'snare';
    let rightT: DrumTarget = 'ride';
    let leftEnv = snare;
    let rightEnv = hat;
    if (act === 'doubleCrash') {
      leftT = 'crashL';
      rightT = 'crashR';
      leftEnv = rightEnv = Math.sin(progress * Math.PI);
    } else if (act === 'stickTwirl' || act === 'bandLeap') {
      // Up off the throne, sticks over the crashes; the twirl ends in a double crash
      leftT = 'crashL';
      rightT = 'crashR';
      leftEnv = rightEnv = act === 'stickTwirl' && progress > 0.7 ? Math.sin(((progress - 0.7) / 0.3) * Math.PI) : 0;
    } else if (act === 'rapidFill') {
      const toms: DrumTarget[] = ['tom1', 'tom2', 'floorTom'];
      rightT = toms[Math.floor(progress * 12) % 3];
      const roll = Math.sin(t * 34);
      rightEnv = Math.max(0, roll);
      leftEnv = Math.max(0, -roll);
    }
    strike(rig, rig.arms[0], targets[rightT], rightEnv, -1);
    strike(rig, rig.arms[1], targets[leftT], leftEnv, 1);
    if (act === 'stickTwirl' && progress < 0.7) rig.arms[0].el.getObjectByName('DrumStick')?.rotateX(t * 22);
  }
}

const _tip = new THREE.Vector3();
const _shoulder = new THREE.Vector3();
const _stickDir = new THREE.Vector3();
const _grip = new THREE.Vector3();
const _flat = new THREE.Vector3();

/** Stick tip travels from 0.25 above the strike point (env 0) onto it (env 1); the wrist aims the stick at the tip goal. */
function strike(rig: CharacterRig, arm: ArmJoint, target: THREE.Object3D, env: number, side: number): void {
  const stick = arm.el.getObjectByName('DrumStick');
  if (!stick) return;
  target.getWorldPosition(_tip);
  _tip.y += 0.25 * (1 - Math.max(0, Math.min(1, env)));
  arm.sh.getWorldPosition(_shoulder);
  // Aim between the shoulder-to-tip line (max reach) and a forward, slightly downward stick (natural grip)
  _stickDir.subVectors(_tip, _shoulder).normalize();
  _flat.set(_stickDir.x, 0, _stickDir.z).normalize();
  _flat.y = -0.35;
  _stickDir.add(_flat.normalize()).normalize();
  _grip.copy(_tip).addScaledVector(_stickDir, -STICK_LEN);
  rig.torso.localToWorld(_pole.set(side * 0.9 + arm.sh.position.x, arm.sh.position.y - 0.7, -0.35));
  reachFor(arm, _grip, _pole);
  stick.lookAt(_tip);
}
