import * as THREE from 'three';
import { C_BONE } from '../core/config';
import type { EventBus } from '../core/eventBus';
import { FLOW_ELEMENTS, type FlowStep } from '../core/flowElements';
import type { GameState } from '../core/store';
import { buildDrumKitMesh, type DrumTarget } from '../instruments/drumKitBuilder';
import type { GuitarSpec } from '../instruments/guitarSpec';
import type { GarmentMaterialTier } from '../core/config';
import { buildMicStandMesh, type MicStandParts } from '../instruments/micBuilder';
import {
  createGripState,
  createGuitaristAnimState,
  onPlayerHit,
  createMemberActionState,
  triggerGuitaristAction,
  triggerMemberAction,
  updateDrummer,
  updateGuitaristOrBassist,
  updateVocalist,
  type BassistAction,
  type DrummerAction,
  type GuitaristAction,
  type GuitaristAnimState,
  type MemberActionState,
  type VocalistAction,
} from './animation';
import { buildCharacterRig, mouthPoint, type CharacterRig } from './builder';
import type { CharacterSpec } from './characterSpec';
import type { BandLineup } from './lineup';

const DECK_Y = -2.2;

/** Rebuilt rigs must release their GPU buffers; materials are shared caches and stay alive. */
function disposeRigGeometry(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
}
const RISER_Y = -0.4;

export type BandSpotlightRole = 'gtr' | 'singer' | 'bass' | 'drums';

/**
 * Band on stage: Kiki Voltage (guitarist) + 3 seed-generated NPC performers
 * with articulated explosive action scenes synchronized with song combo/Overdrive moments.
 */
export class BandRig {
  private readonly scene: THREE.Scene;
  private readonly membersGroup = new THREE.Group();
  private singer!: CharacterRig;
  private gtr!: CharacterRig;
  private bassist!: CharacterRig;
  private drummer!: CharacterRig;
  private gtrAnim!: GuitaristAnimState;
  private readonly vocAnim: MemberActionState<VocalistAction> = createMemberActionState('sing');
  private readonly bassAnim: MemberActionState<BassistAction> = createMemberActionState('groove');
  private readonly gtrGrip = createGripState();
  private micStand: MicStandParts | null = null;
  private flowStep: FlowStep | null = null;
  private flowTimer = 0;
  private micClip: THREE.Object3D | null = null;
  private readonly kitTargets: Record<DrumTarget, THREE.Object3D>;
  private readonly bassGrip = createGripState();
  private readonly drumAnim: MemberActionState<DrummerAction> = createMemberActionState('beat');
  private readonly cymbals: THREE.Mesh[] = [];
  private kitGroup: THREE.Group | null = null;
  private readonly spot: THREE.SpotLight;
  private readonly wash: THREE.SpotLight;
  private previewYaw = 0.32;
  private garmentTier: GarmentMaterialTier = 'pbr';
  private lineup!: BandLineup;
  private guitar!: GuitarSpec;
  private lastComboMilestone = 0;
  private choreoTimer = 5.5;
  private choreoIndex = 0;
  private onSpotlight: ((role: BandSpotlightRole, durationSec: number) => void) | null = null;

  constructor(scene: THREE.Scene, lineup: BandLineup, guitar: GuitarSpec, bus: EventBus) {
    this.scene = scene;
    scene.add(this.membersGroup);

    const kit = buildDrumKitMesh();
    this.kitTargets = kit.targets;
    kit.group.position.set(0, RISER_Y, -37.2);
    kit.group.rotation.y = Math.PI;
    scene.add(kit.group);
    this.kitGroup = kit.group;
    this.cymbals.push(...kit.cymbals);

    this.setLineup(lineup, guitar);

    this.spot = new THREE.SpotLight(C_BONE, 1.35, 65, 0.34, 0.7, 1.3);
    this.spot.position.set(0, 15, -14);
    scene.add(this.spot, this.spot.target);
    this.spot.target.position.set(0, -1, -26);

    this.wash = new THREE.SpotLight(0xffd9a8, 0.35, 70, 0.62, 0.85, 1.2);
    this.wash.position.set(0, 9, -6);
    this.wash.target.position.set(0, -1.5, -30);
    scene.add(this.wash, this.wash.target);

    // The guitarist frets the lane the player just hit; the bassist follows a lane behind
    bus.on('fx:burst', ({ lane, count }) => {
      if (count < 7) return; // hold sparkles are not new hits
      onPlayerHit(this.gtrGrip, lane);
      onPlayerHit(this.bassGrip, Math.max(0, lane - 1));
    });

    // Adrenaline Flow: the member whose turn it is performs a peak attraction every 4 s
    bus.on('flow:start', ({ step }) => this.startFlow(step));
    bus.on('flow:cash', () => (this.flowStep = null));
    bus.on('flow:break', () => {
      this.flowStep = null;
      triggerGuitaristAction(this.gtrAnim, 'flinch', 0.48);
    });
    bus.on('flow:state', (f) => {
      if (f.phase !== 'active') this.flowStep = null;
    });

    // Wire gameplay reactions to explosive band choreography
    bus.on('hud:judge', ({ text }) => {
      if (text === 'MISS' || text === 'HOLD BROKEN') {
        triggerGuitaristAction(this.gtrAnim, 'flinch', 0.48);
        this.lastComboMilestone = 0;
      }
    });
    bus.on('fx:pyro', () => {
      // Whole band goes explosive on Overdrive / Pyro climax!
      triggerGuitaristAction(this.gtrAnim, 'overdrive', 2.4);
      triggerMemberAction(this.vocAnim, 'jumpKick', 1.4);
      triggerMemberAction(this.bassAnim, 'neckSwing', 1.6);
      triggerMemberAction(this.drumAnim, 'doubleCrash', 1.5);
      this.onSpotlight?.('gtr', 3.2);
    });
  }

  /** Register a Director camera spotlight callback fired whenever a band member performs a signature move. */
  setSpotlightListener(fn: (role: BandSpotlightRole, durationSec: number) => void): void {
    this.onSpotlight = fn;
  }

  /** Rebuild every member with the garment material path of the new quality tier; preview yaw is kept. */
  setGarmentTier(tier: GarmentMaterialTier): void {
    if (tier === this.garmentTier) return;
    this.garmentTier = tier;
    this.setLineup(this.lineup, this.guitar);
  }

  private startFlow(step: FlowStep): void {
    this.flowStep = step;
    this.flowTimer = 4;
    this.flowAttraction(step);
    const role = FLOW_ELEMENTS[step].spotlight;
    if (role) this.onSpotlight?.(role, 3);
  }

  private flowAttraction(step: FlowStep): void {
    if (step === 1) this.perform('drums', 'stickTwirl', 1.6);
    else if (step === 2) this.perform('bass', 'groundStomp', 1.4);
    else if (step === 3) this.perform('singer', 'micGrab', 2.4);
    else if (step === 4) this.perform('gtr', 'kneelSolo', 2.2);
    else for (const role of ['gtr', 'singer', 'bass', 'drums'] as const) this.perform(role, 'bandLeap', 1.2);
  }

  /** Trigger any member's action: role picks the member, action must be one of that member's actions. */
  perform(role: BandSpotlightRole, action: string, durationSec: number): void {
    if (role === 'gtr') triggerGuitaristAction(this.gtrAnim, action as GuitaristAction, durationSec);
    else if (role === 'singer') triggerMemberAction(this.vocAnim, action as VocalistAction, durationSec);
    else if (role === 'bass') triggerMemberAction(this.bassAnim, action as BassistAction, durationSec);
    else triggerMemberAction(this.drumAnim, action as DrummerAction, durationSec);
  }

  /** Mic stand faces the singer with the capsule just in front of the mouth (rebuilt per singer). */
  private placeMicStand(): void {
    this.removeMicStand();
    this.singer.root.updateMatrixWorld(true);
    const mouth = mouthPoint(this.singer);
    const parts = buildMicStandMesh({ capsuleY: mouth.y - DECK_Y });
    const yaw = this.singer.root.rotation.y;
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    parts.stand.position.copy(mouth).addScaledVector(fwd, 0.08 + parts.reach).setY(DECK_Y);
    parts.stand.rotation.y = yaw + Math.PI;
    this.scene.add(parts.stand);
    this.micStand = parts;
    this.micClip = parts.stand.getObjectByName('MicClip') ?? null;
  }

  private removeMicStand(): void {
    const parts = this.micStand;
    if (!parts) return;
    if (this.micClip && parts.mic.parent !== this.micClip) this.micClip.add(parts.mic);
    this.scene.remove(parts.stand);
    parts.stand.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
    this.micStand = null;
    this.micClip = null;
  }

  setLineup(lineup: BandLineup, guitar: GuitarSpec): void {
    this.removeMicStand();
    this.lineup = lineup;
    this.guitar = guitar;
    const garmentTier = this.garmentTier;
    while (this.membersGroup.children.length > 0) {
      const old = this.membersGroup.children[0];
      disposeRigGeometry(old);
      this.membersGroup.remove(old);
    }

    this.singer = buildCharacterRig(lineup.vocalist, { garmentTier, lod: this.lod() });
    this.singer.root.position.set(0.3, DECK_Y, -21.5);
    this.singer.root.rotation.y = 0.04;
    this.singer.baseY = DECK_Y;
    this.placeMicStand();

    this.buildGuitarist(lineup.guitarist);

    this.bassist = buildCharacterRig(lineup.bassist, { attachInstrument: true, garmentTier, lod: this.lod() });
    this.bassist.root.position.set(9, DECK_Y, -25);
    this.bassist.root.rotation.y = -0.32;
    this.bassist.baseY = DECK_Y;

    this.drummer = buildCharacterRig(lineup.drummer, { seated: true, garmentTier, lod: this.lod() });
    this.drummer.root.position.set(0, RISER_Y, -37.95); // close enough for arm + stick to reach the kit
    this.drummer.baseY = RISER_Y;

    this.membersGroup.add(this.singer.root, this.gtr.root, this.bassist.root, this.drummer.root);
    void this.scene;
  }

  private instrumentVisible = true;

  /** Low tier (toon garments) also drops garment detail pieces so band draw calls stay at the pre-Fase-2 level. */
  private lod(): 'hero' | 'low' {
    return this.garmentTier === 'toon' ? 'low' : 'hero';
  }

  private buildGuitarist(spec: CharacterSpec): void {
    this.gtr = buildCharacterRig(spec, { attachInstrument: true, guitar: this.guitar, garmentTier: this.garmentTier, lod: this.lod() });
    this.gtr.root.position.set(-9, DECK_Y, -25);
    this.gtr.root.rotation.y = this.previewYaw;
    this.gtr.baseY = DECK_Y;
    this.gtrAnim = createGuitaristAnimState(this.gtr);
    if (this.gtr.strap) this.gtr.strap.visible = this.instrumentVisible;
  }

  /** Creator hover try-on: rebuild only the guitarist (NPCs untouched) and free the replaced rig's GPU buffers. */
  previewGuitarist(spec: CharacterSpec): void {
    const old = this.gtr.root;
    this.buildGuitarist(spec);
    this.membersGroup.add(this.gtr.root);
    disposeRigGeometry(old);
    this.membersGroup.remove(old);
  }

  /** Creator segment tabs hide the guitar so the outfit under it is readable; survives lineup rebuilds. */
  setGuitaristInstrumentVisible(visible: boolean): void {
    this.instrumentVisible = visible;
    if (this.gtr?.strap) this.gtr.strap.visible = visible;
  }

  /** World-space point the creator camera frames for a segment of the guitarist (head, torso, hips, feet). */
  getGuitaristFocus(part: 'head' | 'torso' | 'hips' | 'feet'): THREE.Vector3 {
    const rig = this.gtr;
    rig.root.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    if (part === 'head') return rig.head.getWorldPosition(p).add(new THREE.Vector3(0, 0.3, 0));
    if (part === 'torso') return rig.torso.getWorldPosition(p).add(new THREE.Vector3(0, 0.4, 0));
    if (part === 'hips') return rig.legs[0].hip.getWorldPosition(p).lerp(rig.legs[0].knee.getWorldPosition(new THREE.Vector3()), 0.5).setX(rig.root.position.x);
    return rig.legs[0].knee.getWorldPosition(p).setX(rig.root.position.x).setY(rig.baseY + 0.25);
  }

  rotateGuitaristPreview(deltaRad: number): void {
    this.previewYaw += deltaRad;
    this.gtr.root.rotation.y = this.previewYaw;
  }

  resetGuitaristYaw(): void {
    this.previewYaw = 0.32;
    this.gtr.root.rotation.y = this.previewYaw;
  }

  private triggerChoreoBeat(cycle: number): void {
    const slot = cycle % 4;
    if (slot === 0) {
      triggerGuitaristAction(this.gtrAnim, cycle % 8 === 0 ? 'kneelSolo' : 'windmill', 2.2);
      this.onSpotlight?.('gtr', 3.0);
    } else if (slot === 1) {
      triggerMemberAction(this.vocAnim, cycle % 8 === 1 ? 'micLean' : 'crowdPoint', 2.2);
      this.onSpotlight?.('singer', 2.8);
    } else if (slot === 2) {
      triggerMemberAction(this.bassAnim, cycle % 8 === 2 ? 'lowGroove' : 'neckSwing', 2.2);
      this.onSpotlight?.('bass', 2.8);
    } else {
      triggerMemberAction(this.drumAnim, cycle % 8 === 3 ? 'doubleCrash' : 'rapidFill', 2.0);
      this.onSpotlight?.('drums', 2.8);
    }
  }

  update(t: number, dt: number, focus: THREE.Vector3, store: GameState): void {
    // Trigger signature band performance scenes on combo milestones (every 15 notes)
    // and rhythmic showcase intervals so the stage is constantly alive & explosive!
    if (this.flowStep !== null) {
      this.flowTimer -= dt;
      if (this.flowTimer <= 0) {
        this.flowTimer = 4;
        this.flowAttraction(this.flowStep);
      }
    } else if (store.phase === 'play') {
      const milestone = Math.floor(store.combo / 15);
      if (milestone > this.lastComboMilestone && milestone > 0) {
        this.lastComboMilestone = milestone;
        this.triggerChoreoBeat(milestone - 1);
      }
      this.choreoTimer -= dt;
      if (this.choreoTimer <= 0) {
        this.choreoTimer = 6.5;
        this.triggerChoreoBeat(this.choreoIndex++);
      }
    }

    updateGuitaristOrBassist(this.gtr, t, dt, store, this.gtrAnim, undefined, this.gtrGrip);
    updateGuitaristOrBassist(this.bassist, t, dt, store, undefined, this.bassAnim, this.bassGrip);
    updateVocalist(
      this.singer,
      t,
      store,
      dt,
      this.vocAnim,
      this.micStand && this.micClip ? { mic: this.micStand.mic, clip: this.micClip } : undefined,
    );
    updateDrummer(this.drummer, t, store, dt, this.drumAnim, this.kitTargets);

    const hat = Math.max(0, Math.sin(t * 9.5));
    const crashBoost = this.drumAnim.action === 'doubleCrash' ? 0.24 : 0;
    for (let i = 0; i < this.cymbals.length; i++) {
      const c = this.cymbals[i];
      const tilt = (c.userData.tilt as number) || 0;
      c.rotation.z =
        tilt +
        Math.sin(t * 26 + i) * (0.10 * (i < 2 ? hat * 0.4 : store.snare) + (i >= 2 ? crashBoost : 0));
    }
    if (this.kitGroup) this.kitGroup.position.z = -37.2 + store.kick * 0.04;

    const tgt = this.spot.target.position;
    tgt.x += (focus.x - tgt.x) * 0.08;
    tgt.y += (focus.y - tgt.y) * 0.08;
    tgt.z += (focus.z - tgt.z) * 0.08;
    this.spot.intensity = 1.15 + store.bassLevel * 1.25;
    this.wash.intensity = 0.28 + store.midLevel * 0.24;
  }
}
