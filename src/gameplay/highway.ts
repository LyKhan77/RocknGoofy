import * as THREE from 'three';
import {
  C_BONE,
  C_STEEL,
  DIFF,
  GEM_POOL,
  LANE_COLORS,
  LANE_W,
  LANE_X,
  PARTICLES,
  TAIL_POOL,
  TRAVEL_DIST,
} from '../core/config';
import type { EventBus } from '../core/eventBus';
import { FLOW_ELEMENTS, type FlowStep } from '../core/flowElements';
import type { GameState } from '../core/store';
import { parseHexColor, type NeckSkin } from '../instruments/guitarSpec';
import { createNeckSkinTexture } from '../instruments/materialKit';
import { getSparkTexture } from '../render/utils';
import { FlowFx } from './flowFx';

export class HighwayView {
  private readonly group: THREE.Group;
  private readonly deckMat: THREE.MeshStandardMaterial;
  private readonly fretMats: THREE.MeshBasicMaterial[] = [];
  private readonly gemGeos: THREE.BufferGeometry[] = [];
  private readonly gems: THREE.Mesh[] = [];
  private readonly tails: THREE.Mesh[] = [];
  private readonly gemMats: THREE.MeshStandardMaterial[] = [];
  private readonly tailMats: THREE.MeshBasicMaterial[] = [];
  private readonly receptors: THREE.Mesh[] = [];
  private readonly receptorGlow: THREE.Mesh[] = [];
  private readonly laneBeams: THREE.Mesh[] = [];
  private readonly sparks: THREE.Points;
  private readonly sparkPos: Float32Array;
  private readonly sparkCol: Float32Array;
  private readonly sparkVel: Float32Array;
  private readonly sparkLife: Float32Array;
  private readonly sparkBase: Float32Array;
  private sparksDirty = false;
  private readonly flowFx: FlowFx;
  private lastSkin: NeckSkin | null = null;
  private flowStep: FlowStep | null = null;

  constructor(playScene: THREE.Scene, bus: EventBus) {
    // Slice 1 repositioning: sleek low-angle perspective (+4.5 deg) with top horizon fade-out
    // so the highway occupies only the lower ~42% of the viewport, leaving ~58% upper stage unobstructed.
    this.group = new THREE.Group();
    this.group.rotation.x = THREE.MathUtils.degToRad(4.5);
    this.group.position.set(0, 0.9, 2.0);
    playScene.add(this.group);

    const L = 40;

    // Smooth top horizon fade-out alphaMap (dissolves top ~38% of fretboard seamlessly into stage)
    const fadeCanvas = document.createElement('canvas');
    fadeCanvas.width = 4;
    fadeCanvas.height = 256;
    const fCtx = fadeCanvas.getContext('2d')!;
    const grad = fCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#000000');
    grad.addColorStop(0.38, '#ffffff');
    grad.addColorStop(0.94, '#ffffff');
    grad.addColorStop(1.0, '#666666');
    fCtx.fillStyle = grad;
    fCtx.fillRect(0, 0, 4, 256);
    const fadeAlpha = new THREE.CanvasTexture(fadeCanvas);
    fadeAlpha.wrapS = fadeAlpha.wrapT = THREE.ClampToEdgeWrapping;

    this.deckMat = new THREE.MeshStandardMaterial({
      color: 0x0d1224,
      roughness: 0.45,
      metalness: 0.45,
      transparent: true,
      opacity: 0.80,
      alphaMap: fadeAlpha,
      depthWrite: false,
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(LANE_W * 5 + 0.6, L), this.deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0, -L / 2 + 3.5);
    this.group.add(deck);

    const lineMat = new THREE.MeshBasicMaterial({
      color: C_STEEL,
      transparent: true,
      opacity: 0.55,
      alphaMap: fadeAlpha,
      depthWrite: false,
    });
    for (let i = 0; i <= 5; i++) {
      const x = -LANE_W * 2.5 + i * LANE_W;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.055, L), lineMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.02, -L / 2 + 3.5);
      this.group.add(m);
    }

    for (let z = 0; z > -L + 3.5; z -= 3.5) {
      const distFrac = Math.max(0, Math.min(1, (-z) / (L - 3.5)));
      const fade = distFrac > 0.55 ? Math.max(0, 1 - (distFrac - 0.55) / 0.45) : 1;
      const fretMat = new THREE.MeshBasicMaterial({
        color: C_STEEL,
        transparent: true,
        opacity: 0.28 * fade,
        depthWrite: false,
      });
      this.fretMats.push(fretMat);
      const m = new THREE.Mesh(new THREE.BoxGeometry(LANE_W * 5, 0.02, 0.06), fretMat);
      m.position.set(0, 0.015, z);
      this.group.add(m);
    }

    for (let i = 0; i < 5; i++) {
      const col = LANE_COLORS[i];

      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(LANE_W - 0.14, L - 6),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.09,
          alphaMap: fadeAlpha,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(LANE_X[i], 0.03, -L / 2 + 3);
      this.group.add(beam);
      this.laneBeams.push(beam);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.075, 8, 26),
        new THREE.MeshStandardMaterial({
          color: C_BONE,
          emissive: col,
          emissiveIntensity: 0.5,
          roughness: 0.25,
          metalness: 0.9,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(LANE_X[i], 0.10, 0);
      this.group.add(ring);
      this.receptors.push(ring);

      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(0.72, 24),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(LANE_X[i], 0.06, 0);
      this.group.add(glow);
      this.receptorGlow.push(glow);
    }

    const hitLine = new THREE.Mesh(
      new THREE.BoxGeometry(LANE_W * 5 + 0.5, 0.03, 0.14),
      new THREE.MeshBasicMaterial({ color: C_BONE, transparent: true, opacity: 0.85 }),
    );
    hitLine.position.set(0, 0.05, 0);
    this.group.add(hitLine);

    for (let i = 0; i < 5; i++) {
      this.gemMats.push(
        new THREE.MeshStandardMaterial({
          color: LANE_COLORS[i],
          emissive: LANE_COLORS[i],
          emissiveIntensity: 0.55,
          metalness: 0.85,
          roughness: 0.18,
          flatShading: true,
        }),
      );
      this.tailMats.push(
        new THREE.MeshBasicMaterial({
          color: LANE_COLORS[i],
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
    }

    // 5 unique gem geometries per lane (circle, triangle, square, diamond, 5-point star)
    // so colorblind players or custom NeckSkin palettes stay 100% readable.
    const starShape = new THREE.Shape();
    for (let p = 0; p < 10; p++) {
      const a = (p / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = p % 2 === 0 ? 0.50 : 0.23;
      if (p === 0) starShape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else starShape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 1,
    });
    starGeo.rotateX(-Math.PI / 2);
    starGeo.center();

    this.gemGeos = [
      new THREE.CylinderGeometry(0.44, 0.44, 0.28, 18), // Lane 0: Circle / Disc
      new THREE.CylinderGeometry(0.48, 0.48, 0.28, 3),  // Lane 1: Triangle
      new THREE.BoxGeometry(0.68, 0.28, 0.68),          // Lane 2: Square
      new THREE.OctahedronGeometry(0.46, 0),            // Lane 3: Diamond
      starGeo,                                          // Lane 4: 5-Point Star
    ];

    for (let i = 0; i < GEM_POOL; i++) {
      const m = new THREE.Mesh(this.gemGeos[0], this.gemMats[0]);
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      this.gems.push(m);
    }

    const tailGeo = new THREE.BoxGeometry(LANE_W * 0.42, 0.16, 1);
    for (let i = 0; i < TAIL_POOL; i++) {
      const m = new THREE.Mesh(tailGeo, this.tailMats[0]);
      m.visible = false;
      this.group.add(m);
      this.tails.push(m);
    }

    this.sparkPos = new Float32Array(PARTICLES * 3);
    this.sparkCol = new Float32Array(PARTICLES * 3);
    this.sparkVel = new Float32Array(PARTICLES * 3);
    this.sparkLife = new Float32Array(PARTICLES);
    this.sparkBase = new Float32Array(PARTICLES * 3);
    for (let i = 0; i < PARTICLES; i++) this.sparkPos[i * 3 + 1] = -9999;

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));
    this.sparks = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        size: 0.34,
        sizeAttenuation: true,
        vertexColors: true,
        map: getSparkTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);

    bus.on('fx:burst', ({ lane, count, color }) => this.burst(lane, count, color));

    this.flowFx = new FlowFx(this.group);
    bus.on('flow:start', ({ step }) => this.setFlow(step));
    bus.on('flow:cash', () => this.setFlow(null));
    bus.on('flow:break', () => this.setFlow(null));
    bus.on('flow:state', (f) => {
      if (f.phase !== 'active' && this.flowStep !== null) this.setFlow(null);
    });
  }

  private setFlow(step: FlowStep | null): void {
    this.flowStep = step;
    this.applyFlowSkin(step);
    this.flowFx.setElement(step);
  }

  /**
   * Recolour the neck for an Adrenaline Flow element (null restores the player's neck skin). Gem shapes and
   * the lane-coloured target rings stay as they are so lanes remain readable for colour-blind players.
   */
  applyFlowSkin(step: FlowStep | null): void {
    if (step === null) {
      this.deckMat.emissive.setHex(0x000000);
      if (this.lastSkin) this.applyNeckSkin(this.lastSkin);
      return;
    }
    const e = FLOW_ELEMENTS[step];
    this.deckMat.color.set(e.core).lerp(new THREE.Color(e.acc), 0.55);
    this.deckMat.emissive.set(e.hot);
    this.deckMat.emissiveIntensity = 0.22;
    for (const fm of this.fretMats) {
      fm.color.set(e.acc);
      fm.opacity = Math.max(fm.opacity, 0.45);
    }
    for (let i = 0; i < 5; i++) {
      const acc = FLOW_ELEMENTS[step === 5 ? (((i % 4) + 1) as FlowStep) : step].acc;
      (this.laneBeams[i].material as THREE.MeshBasicMaterial).color.set(acc);
      this.gemMats[i].color.set(acc);
      this.gemMats[i].emissive.set(acc);
      this.tailMats[i].color.set(acc);
    }
  }

  applyNeckSkin(skin: NeckSkin): void {
    this.lastSkin = skin;
    this.deckMat.map = createNeckSkinTexture(skin.surface, skin.inlay);
    this.deckMat.color.setHex(skin.surface === 'maple' ? 0xd9c3a5 : 0xffffff);
    this.deckMat.roughness = skin.surface === 'carbon' ? 0.35 : skin.surface === 'neon' ? 0.40 : 0.62;
    this.deckMat.needsUpdate = true;

    for (let i = 0; i < this.fretMats.length; i++) {
      const fm = this.fretMats[i];
      const frac = i / Math.max(1, this.fretMats.length - 1);
      const fade = frac > 0.65 ? Math.max(0, 1 - (frac - 0.65) / 0.35) : 1;
      fm.color.setHex(skin.fretGlow ? 0x19e3ff : C_STEEL);
      fm.opacity = (skin.fretGlow ? 0.62 : 0.22) * fade;
    }

    for (let i = 0; i < 5; i++) {
      const hex = parseHexColor(skin.laneColors[i]);
      (this.laneBeams[i].material as THREE.MeshBasicMaterial).color.setHex(hex);
      (this.receptors[i].material as THREE.MeshStandardMaterial).emissive.setHex(hex);
      (this.receptorGlow[i].material as THREE.MeshBasicMaterial).color.setHex(hex);
      this.gemMats[i].color.setHex(hex);
      this.gemMats[i].emissive.setHex(hex);
      this.tailMats[i].color.setHex(hex);
    }
  }

  burst(lane: number, count: number, color: number): void {
    const r = ((color >> 16) & 255) / 255;
    const g = ((color >> 8) & 255) / 255;
    const b = (color & 255) / 255;
    let spawned = 0;
    for (let i = 0; i < PARTICLES && spawned < count; i++) {
      if (this.sparkLife[i] > 0) continue;
      const o = i * 3;
      this.sparkLife[i] = 0.42 + Math.random() * 0.25;
      this.sparkPos[o] = LANE_X[lane] + (Math.random() - 0.5) * 0.35;
      this.sparkPos[o + 1] = 0.22;
      this.sparkPos[o + 2] = (Math.random() - 0.5) * 0.35;
      this.sparkVel[o] = (Math.random() - 0.5) * 5.0;
      this.sparkVel[o + 1] = 2.2 + Math.random() * 4.2;
      this.sparkVel[o + 2] = 1.0 + Math.random() * 3.4;
      this.sparkBase[o] = r;
      this.sparkBase[o + 1] = g;
      this.sparkBase[o + 2] = b;
      spawned++;
    }
    this.sparksDirty = true;
  }

  private updateParticles(dt: number): void {
    if (!this.sparksDirty) return;
    let alive = 0;
    const P = this.sparkPos;
    const V = this.sparkVel;
    const C = this.sparkCol;
    const B = this.sparkBase;
    const L = this.sparkLife;

    for (let i = 0; i < PARTICLES; i++) {
      if (L[i] <= 0) continue;
      const o = i * 3;
      L[i] -= dt;
      if (L[i] <= 0) {
        L[i] = 0;
        P[o + 1] = -9999;
        C[o] = C[o + 1] = C[o + 2] = 0;
        continue;
      }
      alive++;
      P[o] += V[o] * dt;
      P[o + 1] += V[o + 1] * dt;
      P[o + 2] += V[o + 2] * dt;
      V[o + 1] -= 11 * dt;
      const f = Math.min(1, L[i] * 2.2);
      C[o] = B[o] * f;
      C[o + 1] = B[o + 1] * f;
      C[o + 2] = B[o + 2] * f;
    }
    (this.sparks.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.sparks.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    if (alive === 0) this.sparksDirty = false;
  }

  draw(now: number, t: number, dt: number, store: GameState): void {
    const approach = DIFF[store.diff].approach;
    const speed = TRAVEL_DIST / approach;
    const chart = store.chart;
    let gi = 0;
    let ti = 0;

    while (store.windowStart < chart.length) {
      const n = chart[store.windowStart];
      if (n.time + n.duration < now - 0.6) store.windowStart++;
      else break;
    }

    for (let i = store.windowStart; i < chart.length; i++) {
      const n = chart[i];
      const delta = n.time - now;
      if (delta > approach + 0.15) break;

      const headZ = -delta * speed;
      const tailZ = -(delta + n.duration) * speed;

      if (n.duration > 0 && ti < TAIL_POOL) {
        const zTop = Math.min(headZ, 0.0);
        const startZ = n.holding || n.hit ? Math.min(zTop, 0) : headZ;
        const a = Math.min(startZ, 0.2);
        const b = Math.max(tailZ, -36);
        if (b < a) {
          const m = this.tails[ti++];
          m.visible = true;
          const mat = this.tailMats[n.lane];
          m.material = mat;
          m.position.set(LANE_X[n.lane], 0.14, (a + b) / 2);
          m.scale.z = a - b;
          m.scale.y = n.holding ? 1.8 : 1.0;
          m.scale.x = n.broken ? 0.4 : 1.0;
          mat.opacity = n.broken ? 0.14 : n.holding ? 0.85 : 0.42;
        }
      }

      if (headZ < 2.2 && headZ > -37 && !(n.hit || n.missed) && gi < GEM_POOL) {
        const m = this.gems[gi++];
        m.visible = true;
        m.geometry = this.gemGeos[n.lane];
        m.material = this.gemMats[n.lane];
        m.position.set(LANE_X[n.lane], 0.34, headZ);
        // Keep triangle, square, and star silhouettes clearly recognizable while spinning gently
        m.rotation.y = n.lane === 3 ? t * 1.9 + i : Math.sin(t * 1.8 + i) * 0.22;
        m.rotation.z = Math.sin(t * 2 + i) * 0.08;
        // Scale gems in smoothly at the faded far horizon so they emerge cleanly
        const appear = headZ < -27 ? Math.max(0.08, 1 - (-headZ - 27) / 10) : 1;
        const pulse = (1 + Math.max(0, 1 - Math.abs(headZ) / 3) * 0.18) * appear;
        const sy = n.lane === 3 ? 0.58 * pulse : pulse;
        m.scale.set(pulse, sy, pulse);
      }
    }

    for (; gi < GEM_POOL; gi++) this.gems[gi].visible = false;
    for (; ti < TAIL_POOL; ti++) this.tails[ti].visible = false;

    for (let i = 0; i < 5; i++) {
      const pressed = store.held[i];
      const fl = store.laneFlash[i];
      const r = this.receptors[i];
      const s = pressed ? 0.82 : 1 + fl * 0.55;
      r.scale.setScalar(s);
      (r.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + fl * 2.6 + (pressed ? 0.8 : 0);
      (this.receptorGlow[i].material as THREE.MeshBasicMaterial).opacity = fl * 0.75 + (pressed ? 0.22 : 0);
      this.receptorGlow[i].scale.setScalar(1 + fl * 0.9);
      (this.laneBeams[i].material as THREE.MeshBasicMaterial).opacity = 0.10 + fl * 0.16 + (pressed ? 0.06 : 0);
    }

    this.updateParticles(dt);

    this.flowFx.setQuality(store.qualityTier);
    this.flowFx.setReduceFlashing(store.reduceFlashing);
    const beat = store.bpm ? ((((store.songTime * store.bpm) / 60) % 1) + 1) % 1 : 1 - Math.min(1, store.bassLevel);
    this.flowFx.update(t, dt, beat);
  }
}
