import * as THREE from 'three';
import { C_BONE, C_CRIMSON, LANE_COLORS, type QualityProfile } from '../core/config';
import type { GameState } from '../core/store';
import { mergeParts, type MergePart } from '../render/utils';
import { VenueProps } from './props';
import { FESTIVAL_VENUE_SPEC, type VenueSpec } from './venueSpec';

export class VenueStage {
  private readonly ledMat: THREE.MeshBasicMaterial;
  private readonly ledCtx: CanvasRenderingContext2D;
  private readonly ledTex: THREE.CanvasTexture;
  private readonly props: VenueProps;
  private ledAccum = 0;
  private ledInterval = 1 / 15;

  constructor(
    scene: THREE.Scene,
    profile: QualityProfile,
    private readonly spec: VenueSpec = FESTIVAL_VENUE_SPEC,
  ) {
    const steel = this.steelTexture();
    this.buildStage(scene, steel);
    this.buildTruss(scene);
    this.ledMat = this.buildAmps(scene, steel);
    this.buildBanner(scene);
    const { ctx, tex } = this.buildLedWall(scene);
    this.ledCtx = ctx;
    this.ledTex = tex;
    this.buildBarricade(scene);
    this.buildProps(scene);
    this.props = new VenueProps(scene, this.spec, profile.tier);
    this.paintLed([0, 0, 0, 0, 0], 3, false, false, 0);
  }

  private steelTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#0d1321';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = 20 + Math.random() * 70;
      x.fillStyle = `rgba(${v | 0},${(v * 1.15) | 0},${(v * 1.4) | 0},${(Math.random() * 0.35).toFixed(2)})`;
      x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    x.strokeStyle = 'rgba(70,117,153,0.30)';
    x.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i, 256);
      x.stroke();
      x.beginPath();
      x.moveTo(0, i);
      x.lineTo(256, i);
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  private bannerTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#0a0e18';
    x.fillRect(0, 0, 1024, 256);
    x.strokeStyle = '#ba1200';
    x.lineWidth = 10;
    x.strokeRect(14, 14, 996, 228);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 128px Impact, "Arial Black", sans-serif';
    x.setTransform(1, 0, -0.18, 1, 40, 0);
    x.fillStyle = '#ba1200';
    x.fillText(this.spec.bannerTitle, 512 + 7, 128 + 6);
    x.fillStyle = '#f2f4f3';
    x.fillText(this.spec.bannerTitle, 512, 128);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.font = '28px "Arial Narrow", Arial, sans-serif';
    x.fillStyle = '#467599';
    x.fillText(this.spec.bannerSubtitle, 512, 214);
    return new THREE.CanvasTexture(c);
  }

  private buildStage(scene: THREE.Scene, steel: THREE.CanvasTexture): void {
    const floorTex = steel.clone();
    floorTex.needsUpdate = true;
    floorTex.repeat.set(16, 16);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ map: floorTex, color: 0x161c2e, roughness: 0.78, metalness: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -7.2, -20);
    floor.receiveShadow = true;
    scene.add(floor);

    const deckTex = steel.clone();
    deckTex.needsUpdate = true;
    deckTex.repeat.set(8, 4);
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(44, 2.4, 26),
      new THREE.MeshStandardMaterial({ map: deckTex, color: 0x202944, roughness: 0.34, metalness: 0.74 }),
    );
    deck.position.set(0, -3.4, -30);
    deck.receiveShadow = true;
    scene.add(deck);

    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(5, 5.6, 1.8, 24),
      new THREE.MeshStandardMaterial({ color: 0x151d30, roughness: 0.48, metalness: 0.72 }),
    );
    riser.position.set(0, -1.3, -38);
    riser.castShadow = true;
    riser.receiveShadow = true;
    scene.add(riser);
  }

  private buildTruss(scene: THREE.Scene): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x18223a, roughness: 0.35, metalness: 0.95 });
    const tube = new THREE.CylinderGeometry(0.22, 0.22, 1, 8);
    const parts: MergePart[] = [];
    const M = new THREE.Matrix4();
    const E = new THREE.Euler();
    const S = new THREE.Vector3();
    const P = new THREE.Vector3();
    const Q = new THREE.Quaternion();

    const put = (x: number, y: number, z: number, len: number, rx: number, rz: number): void => {
      P.set(x, y, z);
      E.set(rx || 0, 0, rz || 0);
      Q.setFromEuler(E);
      S.set(1, len, 1);
      parts.push({ geo: tube, matrix: M.clone().compose(P, Q, S) });
    };
    const beam = (x: number, y: number, z: number, len: number, axis: 'x' | 'y' | 'z'): void =>
      put(x, y, z, len, axis === 'z' ? Math.PI / 2 : 0, axis === 'x' ? Math.PI / 2 : 0);

    for (const y of [15.5, 18.2]) {
      for (const z of [-24, -34]) {
        beam(0, y, z, 44, 'x');
        for (let x = -21; x <= 21; x += 3) {
          put(x, y + 1.35, z, 3.4, 0, (x / 3) % 2 === 0 ? 0.72 : -0.72);
        }
      }
      beam(-21, y, -29, 12, 'z');
      beam(21, y, -29, 12, 'z');
    }
    for (const x of [-21, 21]) {
      for (const z of [-24, -34]) {
        beam(x, 6, z, 22, 'y');
        for (let y = -2; y < 16; y += 3) put(x, y, z, 3.2, 0.7, 0);
      }
    }
    scene.add(new THREE.Mesh(mergeParts(parts), mat));
  }

  private buildAmps(scene: THREE.Scene, steel: THREE.CanvasTexture): THREE.MeshBasicMaterial {
    const grill = steel.clone();
    grill.needsUpdate = true;
    grill.repeat.set(3, 2);
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x0b1019, map: grill, roughness: 0.9, metalness: 0.25 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x1d2740, roughness: 0.3, metalness: 0.9 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x05080e, roughness: 1 });
    const ledMat = new THREE.MeshBasicMaterial({ color: C_CRIMSON });

    const cabGeo = new THREE.BoxGeometry(6.2, 4.0, 3.2);
    const headGeo = new THREE.BoxGeometry(6.0, 1.5, 3.0);
    const spkGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.22, 16);
    const ledGeo = new THREE.SphereGeometry(0.13, 8, 6);

    const cabs: MergePart[] = [];
    const spks: MergePart[] = [];
    const heads: MergePart[] = [];
    const leds: MergePart[] = [];
    const M = new THREE.Matrix4();
    const L = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const E = new THREE.Euler();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3(1, 1, 1);

    const push = (
      list: MergePart[],
      geo: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
      rx: number,
      base: THREE.Matrix4,
    ): void => {
      P.set(x, y, z);
      E.set(rx || 0, 0, 0);
      Q.setFromEuler(E);
      L.compose(P, Q, S);
      list.push({ geo, matrix: new THREE.Matrix4().multiplyMatrices(base, L) });
    };

    // Keep backline outer wall silhouettes behind the hero GLB amp-stacks so there is zero overlap
    for (const sx of [-1, 1]) {
      const stack = 2;
      P.set(sx * (14.8 + stack * 0.6), 0, -35.5);
      E.set(0, -sx * 0.24, 0);
      Q.setFromEuler(E);
      const base = M.clone().compose(P, Q, S);
      for (let k = 0; k < 3; k++) {
        const cy = -2 + k * 4.05;
        push(cabs, cabGeo, 0, cy, 0, 0, base);
        for (const dx of [-1.5, 1.5]) {
          for (const dy of [-1, 1]) push(spks, spkGeo, dx, cy + dy, 1.65, Math.PI / 2, base);
        }
      }
      push(heads, headGeo, 0, 10.5, 0, 0, base);
      push(leds, ledGeo, 2.4, 10.5, 1.6, 0, base);
    }
    scene.add(new THREE.Mesh(mergeParts(cabs), cabMat));
    scene.add(new THREE.Mesh(mergeParts(spks), coneMat));
    scene.add(new THREE.Mesh(mergeParts(heads), headMat));
    scene.add(new THREE.Mesh(mergeParts(leds), ledMat));
    return ledMat;
  }

  private buildBanner(scene: THREE.Scene): void {
    const tex = this.bannerTexture();
    const b = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 7.5),
      new THREE.MeshBasicMaterial({ map: tex, transparent: false }),
    );
    b.position.set(0, 11.5, -48);
    scene.add(b);

    for (const sx of [-1, 1]) {
      const s = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 22),
        new THREE.MeshStandardMaterial({ color: 0x0a0f1a, roughness: 1, side: THREE.DoubleSide }),
      );
      s.position.set(sx * 24, 8, -44);
      s.rotation.y = -sx * 0.5;
      scene.add(s);
    }
  }

  private buildLedWall(scene: THREE.Scene): { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 72;
    const ctx = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 7.4), new THREE.MeshBasicMaterial({ map: tex }));
    wall.position.set(0, 5.2, -46);
    scene.add(wall);

    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(27.4, 8.8),
      new THREE.MeshStandardMaterial({ color: 0x04060a, roughness: 0.9 }),
    );
    frame.position.set(0, 5.2, -46.3);
    scene.add(frame);
    return { ctx, tex };
  }

  private paintLed(
    bands: readonly number[],
    stage: 1 | 2 | 3 | 4 | 5,
    overdrive: boolean,
    reduceFlashing: boolean,
    clock: number,
  ): void {
    const x = this.ledCtx;
    const W = 256;
    const H = 72;
    x.fillStyle = overdrive ? '#1a1004' : stage >= 4 ? '#15081d' : '#05070c';
    x.fillRect(0, 0, W, H);

    const bw = W / 5;
    for (let i = 0; i < 5; i++) {
      const lvl = Math.min(1, bands[i] * (stage === 1 ? 0.55 : stage >= 4 ? 1.18 : 1.0));
      let hex = '#' + LANE_COLORS[i].toString(16).padStart(6, '0');
      if (overdrive) hex = i % 2 === 0 ? '#ffe600' : '#ff2e93';
      else if (stage === 1) hex = '#324866';
      else if (stage === 4) hex = i % 2 === 0 ? '#ff2e93' : '#19e3ff';
      for (let cell = 0; cell < 12; cell++) {
        const on = lvl > (cell + 0.5) / 12;
        x.fillStyle = on ? hex : '#0b1018';
        x.globalAlpha = on ? 1 : 0.45;
        x.fillRect(i * bw + 3, H - 6 - cell * 5.4, bw - 6, 4.2);
      }
    }
    x.globalAlpha = 1;

    // Kinetic festival LED graphics tied to Crowd Energy Stage (Art Bible §7)
    if (overdrive || stage === 5) {
      const shift = reduceFlashing ? 0 : Math.floor((clock * 64) % 32);
      x.fillStyle = '#ffe600';
      for (let sx = -32; sx < W + 32; sx += 32) {
        x.fillRect(sx + shift, 2, 14, 6);
        x.fillRect(sx - shift, H - 8, 14, 6);
      }
      x.font = 'bold 26px Impact, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#000000';
      x.fillText('TURNED TO 11!!!', W / 2 + 2, H / 2 + 2);
      x.fillStyle = '#ffe600';
      x.fillText('TURNED TO 11!!!', W / 2, H / 2);
    } else if (stage === 4) {
      x.fillStyle = 'rgba(255,46,147,0.85)';
      x.fillRect(0, 2, W, 5);
      x.fillStyle = 'rgba(25,227,255,0.85)';
      x.fillRect(0, H - 7, W, 5);
      x.font = 'bold 22px Impact, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#f4efe6';
      x.fillText('CROWD SURF!', W / 2, H / 2);
    }

    x.fillStyle = 'rgba(0,0,0,0.32)';
    for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1);
    this.ledTex.needsUpdate = true;
  }

  private buildBarricade(scene: THREE.Scene): void {
    const rails: MergePart[] = [];
    const panels: MergePart[] = [];
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3(1, 1, 1);
    const rail = new THREE.CylinderGeometry(0.07, 0.07, 1, 8);
    const panel = new THREE.BoxGeometry(2.2, 1.0, 0.06);
    const post = new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6);
    const put = (
      list: MergePart[],
      geo: THREE.BufferGeometry,
      px: number,
      py: number,
      pz: number,
      rz = 0,
      sy = 1,
    ): void => {
      P.set(px, py, pz);
      Q.setFromEuler(new THREE.Euler(0, 0, rz));
      S.set(1, sy, 1);
      list.push({ geo, matrix: M.clone().compose(P, Q, S) });
    };
    const y0 = -6.4;
    const z = -14.0;
    for (let sx = -10; sx <= 10; sx++) {
      const px = sx * 2.3;
      put(rails, post, px, y0 + 0.68, z);
      put(panels, panel, px + 1.15, y0 + 0.60, z);
    }
    put(rails, rail, 0, y0 + 1.36, z, Math.PI / 2, 48);
    put(rails, rail, 0, y0 + 0.70, z, Math.PI / 2, 48);
    scene.add(
      new THREE.Mesh(
        mergeParts(rails),
        new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.35, metalness: 0.9 }),
      ),
    );
    scene.add(
      new THREE.Mesh(
        mergeParts(panels),
        new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: 0.8, metalness: 0.3 }),
      ),
    );
  }

  private buildProps(scene: THREE.Scene): void {
    const cases: MergePart[] = [];
    const hangs: MergePart[] = [];
    const M = new THREE.Matrix4();
    const box = new THREE.BoxGeometry(1, 1, 1);
    const put = (
      list: MergePart[],
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      ry = 0,
    ): void => {
      const P = new THREE.Vector3(x, y, z);
      const Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
      list.push({ geo: box, matrix: M.clone().compose(P, Q, new THREE.Vector3(w, h, d)) });
    };
    for (const sx of [-1, 1]) {
      put(cases, sx * 7.4, -1.65, -40.5, 2.4, 1.1, 1.4, sx * 0.18);
      put(cases, sx * 9.6, -1.65, -41.2, 1.8, 1.1, 1.2, sx * 0.34);
      put(cases, sx * 8.2, -0.55, -40.5, 2.0, 1.1, 1.2, sx * 0.10);
    }
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        put(hangs, sx * 16.5, 13.4 - k * 1.16, -20.5, 2.5, 1.0, 1.7, -sx * 0.12);
      }
    }
    scene.add(
      new THREE.Mesh(
        mergeParts(cases),
        new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.65, metalness: 0.35 }),
      ),
    );
    scene.add(
      new THREE.Mesh(
        mergeParts(hangs),
        new THREE.MeshStandardMaterial({ color: 0x070910, roughness: 0.7, metalness: 0.4 }),
      ),
    );
  }

  /** Boot waits on this so GLB props never pop in after the menu appears (ui-redesign spec §7.3). */
  get propsReady(): Promise<void> {
    return this.props.ready;
  }

  applyQuality(profile: QualityProfile): void {
    this.ledInterval = 1 / Math.max(1, profile.ledHz);
    this.props.applyQuality(profile);
  }

  update(dt: number, store: GameState): void {
    const ampColor = !store.reduceFlashing && store.strobe > 0.5 ? C_BONE : store.overdrive ? 0xffe600 : C_CRIMSON;
    this.ledMat.color.setHex(ampColor);
    this.ledAccum += dt;
    if (this.ledAccum >= this.ledInterval) {
      this.ledAccum %= this.ledInterval;
      this.paintLed(store.bands, store.crowdStage, store.overdrive, store.reduceFlashing, store.clock);
    }
  }
}
