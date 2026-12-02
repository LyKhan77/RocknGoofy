import * as THREE from 'three';
import { C_BONE } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';
import { mergeParts, type MergePart } from '../render/utils';
import {
  createGuitaristAnimState,
  triggerGuitaristAction,
  updateDrummer,
  updateGuitaristOrBassist,
  updateVocalist,
  type GuitaristAnimState,
} from './animation';
import type { GuitarSpec } from '../instruments/guitarSpec';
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

    const chrome = new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.2, metalness: 0.95 });
    const shell = new THREE.MeshStandardMaterial({ color: 0x070203, roughness: 0.32, metalness: 0.6 });
    const drumHead = new THREE.MeshStandardMaterial({ color: 0x2a2823, roughness: 0.62 });
    const brass = new THREE.MeshStandardMaterial({ color: 0x35280c, roughness: 0.28, metalness: 0.92 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x020305, roughness: 0.72, metalness: 0.25 });

    this.micStand(scene, -0.05, DECK_Y, -20.95, chrome, dark);
    this.kit(scene, 0, RISER_Y, -37.2, shell, drumHead, chrome, brass);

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

  private piece(
    list: MergePart[],
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    list.push({
      geo,
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(sx, sy, sz),
      ),
    });
  }

  private micStand(
    scene: THREE.Scene,
    x: number,
    y: number,
    z: number,
    chrome: THREE.Material,
    dark: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ch: MergePart[] = [];
    const dk: MergePart[] = [];
    this.piece(dk, new THREE.CylinderGeometry(0.22, 0.26, 0.05, 12), 0, 0.03, 0);
    this.piece(ch, new THREE.CylinderGeometry(0.035, 0.035, 2.24, 8), 0, 1.13, 0);
    this.piece(ch, new THREE.CylinderGeometry(0.028, 0.028, 0.34, 8), 0, 2.26, 0.12, -Math.PI / 2.6);
    this.piece(dk, new THREE.CylinderGeometry(0.05, 0.04, 0.20, 8), 0, 2.36, 0.26, -Math.PI / 2.6);
    this.piece(ch, new THREE.SphereGeometry(0.06, 8, 6), 0, 2.40, 0.34);
    g.add(new THREE.Mesh(mergeParts(ch), chrome), new THREE.Mesh(mergeParts(dk), dark));
    scene.add(g);
  }

  private kit(
    scene: THREE.Scene,
    x: number,
    y: number,
    z: number,
    shell: THREE.Material,
    drumHead: THREE.Material,
    chrome: THREE.Material,
    brass: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.PI;
    scene.add(g);
    this.kitGroup = g;

    const shellGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    const headGeo = new THREE.CircleGeometry(1, 16);
    const rodGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
    const shells: MergePart[] = [];
    const heads: MergePart[] = [];
    const rods: MergePart[] = [];

    const drum = (px: number, py: number, pz: number, r: number, h: number, rx: number): void => {
      this.piece(shells, shellGeo, px, py, pz, rx, 0, 0, r, h, r);
      const dy = (Math.cos(rx) * h) / 2;
      const dz = (-Math.sin(rx) * h) / 2;
      this.piece(heads, headGeo, px, py + dy, pz + dz, rx - Math.PI / 2, 0, 0, r, r, r);
      this.piece(heads, headGeo, px, py - dy, pz - dz, rx + Math.PI / 2, 0, 0, r, r, r);
    };
    const rod = (px: number, py: number, pz: number, len: number): void =>
      this.piece(rods, rodGeo, px, py, pz, 0, 0, 0, 1, len, 1);

    drum(0, 0.62, 0.35, 0.62, 0.56, Math.PI / 2);
    drum(-0.42, 0.78, -0.10, 0.34, 0.18, 0.10);
    drum(-0.24, 1.16, -0.52, 0.28, 0.30, 0.42);
    drum(0.30, 1.18, -0.56, 0.31, 0.32, 0.42);
    drum(0.92, 0.62, -0.18, 0.40, 0.50, 0.05);
    rod(-0.42, 0.36, -0.10, 0.72);
    rod(0.92, 0.30, -0.18, 0.60);
    rod(-1.00, 0.62, -0.05, 1.24);
    rod(-1.12, 0.86, -0.72, 1.72);
    rod(1.16, 0.90, -0.70, 1.80);
    rod(1.24, 0.72, -0.10, 1.44);
    for (const px of [-0.62, 0.62]) rod(px, 0.10, 0.62, 0.20);

    g.add(
      new THREE.Mesh(mergeParts(shells), shell),
      new THREE.Mesh(mergeParts(heads), drumHead),
      new THREE.Mesh(mergeParts(rods), chrome),
    );

    const cym = (px: number, py: number, pz: number, r: number, tilt: number): void => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 20), brass);
      c.position.set(px, py, pz);
      c.rotation.z = tilt;
      c.userData.tilt = tilt;
      g.add(c);
      this.cymbals.push(c);
    };
    cym(-1.00, 1.26, -0.05, 0.32, 0.06);
    cym(-1.00, 1.18, -0.05, 0.32, 0);
    cym(-1.12, 1.74, -0.72, 0.42, 0.18);
    cym(1.16, 1.82, -0.70, 0.40, -0.16);
    cym(1.24, 1.46, -0.10, 0.50, -0.10);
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
