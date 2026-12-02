import * as THREE from 'three';
import { C_BONE } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';
import { buildDrumKitMesh } from '../instruments/drumKitBuilder';
import type { GuitarSpec } from '../instruments/guitarSpec';
import { buildMicStandMesh } from '../instruments/micBuilder';
import {
  createGuitaristAnimState,
  triggerGuitaristAction,
  updateDrummer,
  updateGuitaristOrBassist,
  updateVocalist,
  type GuitaristAnimState,
} from './animation';
import { buildCharacterRig, type CharacterRig } from './builder';
import type { BandLineup } from './lineup';

const DECK_Y = -2.2;
const RISER_Y = -0.4;

/**
 * Band on stage: Kiki Voltage (guitarist) + 3 seed-generated NPC performers
 * built from the unified CharacterSpec builder (ADR-0003).
 */
export class BandRig {
  private readonly scene: THREE.Scene;
  private readonly membersGroup = new THREE.Group();
  private singer!: CharacterRig;
  private gtr!: CharacterRig;
  private bassist!: CharacterRig;
  private drummer!: CharacterRig;
  private gtrAnim!: GuitaristAnimState;
  private readonly cymbals: THREE.Mesh[] = [];
  private kitGroup: THREE.Group | null = null;
  private readonly spot: THREE.SpotLight;
  private readonly wash: THREE.SpotLight;
  private previewYaw = 0.32;

  constructor(scene: THREE.Scene, lineup: BandLineup, guitar: GuitarSpec, bus: EventBus) {
    this.scene = scene;
    scene.add(this.membersGroup);

    const mic = buildMicStandMesh();
    mic.position.set(-0.05, DECK_Y, -20.95);
    scene.add(mic);

    const kit = buildDrumKitMesh();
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

    // Wire gameplay reactions to Guitarist action states (ADR-0006)
    bus.on('hud:judge', ({ text }) => {
      if (text === 'MISS' || text === 'HOLD BROKEN') {
        triggerGuitaristAction(this.gtrAnim, 'flinch', 0.45);
      }
    });
    bus.on('fx:pyro', () => {
      triggerGuitaristAction(this.gtrAnim, 'overdrive', 1.2);
    });
  }

  setLineup(lineup: BandLineup, guitar: GuitarSpec): void {
    while (this.membersGroup.children.length > 0) {
      this.membersGroup.remove(this.membersGroup.children[0]);
    }

    this.singer = buildCharacterRig(lineup.vocalist);
    this.singer.root.position.set(0.3, DECK_Y, -21.5);
    this.singer.root.rotation.y = 0.04;
    this.singer.baseY = DECK_Y;

    this.gtr = buildCharacterRig(lineup.guitarist, { attachInstrument: true, guitar });
    this.gtr.root.position.set(-9, DECK_Y, -25);
    this.gtr.root.rotation.y = this.previewYaw;
    this.gtr.baseY = DECK_Y;
    this.gtrAnim = createGuitaristAnimState(this.gtr);

    this.bassist = buildCharacterRig(lineup.bassist, { attachInstrument: true });
    this.bassist.root.position.set(9, DECK_Y, -25);
    this.bassist.root.rotation.y = -0.32;
    this.bassist.baseY = DECK_Y;

    this.drummer = buildCharacterRig(lineup.drummer, { seated: true });
    this.drummer.root.position.set(0, RISER_Y, -38.4);
    this.drummer.baseY = RISER_Y;

    this.membersGroup.add(this.singer.root, this.gtr.root, this.bassist.root, this.drummer.root);
    void this.scene;
  }

  rotateGuitaristPreview(deltaRad: number): void {
    this.previewYaw += deltaRad;
    this.gtr.root.rotation.y = this.previewYaw;
  }

  resetGuitaristYaw(): void {
    this.previewYaw = 0.32;
    this.gtr.root.rotation.y = this.previewYaw;
  }

  update(t: number, dt: number, focus: THREE.Vector3, store: GameState): void {
    updateGuitaristOrBassist(this.gtr, t, dt, store, this.gtrAnim);
    updateGuitaristOrBassist(this.bassist, t, dt, store);
    updateVocalist(this.singer, t, store);
    updateDrummer(this.drummer, t, store);

    const hat = Math.max(0, Math.sin(t * 9.5));
    for (let i = 0; i < this.cymbals.length; i++) {
      const c = this.cymbals[i];
      const tilt = (c.userData.tilt as number) || 0;
      c.rotation.z = tilt + Math.sin(t * 26 + i) * 0.10 * (i < 2 ? hat * 0.4 : store.snare);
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
