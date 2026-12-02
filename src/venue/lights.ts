import * as THREE from 'three';
import { C_BONE, C_CRIMSON, C_STEEL, type QualityProfile } from '../core/config';
import type { GameState } from '../core/store';
import { mergeParts, type MergePart } from '../render/utils';

interface SpotRig {
  pivot: THREE.Object3D;
  mat: THREE.MeshBasicMaterial;
  phase: number;
  dir: number;
  baseColor: number;
}

interface HazeLayer {
  mat: THREE.MeshBasicMaterial;
  tex: THREE.CanvasTexture;
  drift: number;
  base: number;
}

export class VenueLights {
  private readonly spots: SpotRig[] = [];
  private readonly spotLights: THREE.SpotLight[] = [];
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.PointLight;
  private readonly strobeLight: THREE.PointLight;
  private readonly blindMesh: THREE.Mesh;
  private readonly blindMat: THREE.MeshBasicMaterial;
  private readonly blindLight: THREE.PointLight;
  private readonly haze: HazeLayer[] = [];
  private dynamicBudget = 6;
  private blindersEnabled = true;

  constructor(scene: THREE.Scene, profile: QualityProfile) {
    scene.add(new THREE.AmbientLight(0x1a2436, 1.1));
    scene.add(new THREE.HemisphereLight(C_STEEL, 0x05070c, 0.55));
    this.keyLight = new THREE.DirectionalLight(C_BONE, 0.45);
    this.keyLight.position.set(0, 24, 14);
    scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight(C_CRIMSON, 1.6, 70, 2);
    this.rimLight.position.set(0, 8, -18);
    scene.add(this.rimLight);

    this.strobeLight = new THREE.PointLight(C_BONE, 0, 90, 2);
    this.strobeLight.position.set(0, 14, -10);
    scene.add(this.strobeLight);

    this.buildSpots(scene);
    this.buildHaze(scene);
    const blind = this.buildBlinders(scene);
    this.blindMesh = blind.mesh;
    this.blindMat = blind.mat;
    this.blindLight = blind.light;

    this.applyQuality(profile);
  }

  private beamTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0.0, '#000000');
    g.addColorStop(0.18, '#2a2a2a');
    g.addColorStop(0.62, '#9a9a9a');
    g.addColorStop(1.0, '#ffffff');
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  private buildSpots(scene: THREE.Scene): void {
    const H = 26;
    const geo = new THREE.ConeGeometry(3.6, H, 26, 1, true);
    const beam = this.beamTexture();
    for (let i = 0; i < 6; i++) {
      const pivot = new THREE.Object3D();
      const x = -18 + i * 7.2;
      pivot.position.set(x, 17.6, i % 2 ? -24 : -34);
      const baseColor = i % 2 ? C_CRIMSON : C_STEEL;
      const mat = new THREE.MeshBasicMaterial({
        color: baseColor,
        map: beam,
        transparent: true,
        opacity: 0.10,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(geo, mat);
      cone.position.y = -H / 2;
      pivot.add(cone);

      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.7, 1.5, 10),
        new THREE.MeshStandardMaterial({ color: 0x141c2e, metalness: 0.9, roughness: 0.35 }),
      );
      can.position.y = 0.4;
      pivot.add(can);

      scene.add(pivot);
      this.spots.push({ pivot, mat, phase: i * 1.05, dir: i % 2 ? 1 : -1, baseColor });

      if (i < 2) {
        const sl = new THREE.SpotLight(baseColor, 2.2, 90, 0.42, 0.55, 1.4);
        sl.position.copy(pivot.position);
        sl.target.position.set(x * 0.3, -4, -18);
        scene.add(sl);
        scene.add(sl.target);
        this.spotLights.push(sl);
      }
    }
  }

  private hazeTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d')!;
    x.fillStyle = '#000';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) {
      const px = Math.random() * 128;
      const py = Math.random() * 128;
      const r = 14 + Math.random() * 34;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      const a = 0.05 + Math.random() * 0.10;
      g.addColorStop(0, `rgba(104,128,164,${a.toFixed(3)})`);
      g.addColorStop(1, 'rgba(104,128,164,0)');
      x.fillStyle = g;
      x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  private buildHaze(scene: THREE.Scene): void {
    const tex = this.hazeTexture();
    const spec: readonly [number, number, number, number][] = [
      [-16, 3.0, 96, 30],
      [-27, 5.0, 108, 34],
      [-38, 6.5, 116, 38],
    ];
    for (let i = 0; i < spec.length; i++) {
      const [z, y, w, h] = spec[i];
      const t = tex.clone();
      t.needsUpdate = true;
      t.repeat.set(2.2, 1);
      const mat = new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        opacity: 0.012,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(0, y, z);
      m.renderOrder = 2;
      scene.add(m);
      this.haze.push({ mat, tex: t, drift: 0.006 + i * 0.004, base: 0.009 + i * 0.004 });
    }
  }

  private buildBlinders(scene: THREE.Scene): {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    light: THREE.PointLight;
  } {
    const geo = new THREE.PlaneGeometry(1.5, 1.5);
    const parts: MergePart[] = [];
    const M = new THREE.Matrix4();
    for (const sx of [-1, 1]) {
      for (let col = 0; col < 4; col++) {
        for (let row = 0; row < 2; row++) {
          parts.push({
            geo,
            matrix: M.clone().makeTranslation(sx * (7.0 + col * 1.7), 14.2 + row * 1.7, -21.6),
          });
        }
      }
    }
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe2b0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(mergeParts(parts), mat);
    mesh.renderOrder = 3;
    scene.add(mesh);

    const light = new THREE.PointLight(0xffe2b0, 0, 80, 1.6);
    light.position.set(0, 13, -18);
    scene.add(light);
    return { mesh, mat, light };
  }

  applyQuality(profile: QualityProfile): void {
    this.dynamicBudget = profile.dynamicLights;
    this.blindersEnabled = profile.blinders;

    // Gate dynamic lights cleanly by tier budget (2: key+rim, 4: +strobe+spot0, 6: +spot1)
    this.keyLight.visible = true;
    this.rimLight.visible = this.dynamicBudget >= 2;
    this.strobeLight.visible = this.dynamicBudget >= 3;
    if (this.spotLights[0]) this.spotLights[0].visible = this.dynamicBudget >= 4;
    if (this.spotLights[1]) this.spotLights[1].visible = this.dynamicBudget >= 6;
    this.blindMesh.visible = this.blindersEnabled;
    this.blindLight.visible = this.blindersEnabled;
    if (!this.blindersEnabled) this.blindLight.intensity = 0;
  }

  update(t: number, dt: number, cinePos: THREE.Vector3, store: GameState): void {
    const bass = store.bassLevel;

    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i];
      s.pivot.rotation.z = Math.sin(t * 0.55 + s.phase) * 0.55 * s.dir;
      s.pivot.rotation.x = 0.42 + Math.sin(t * 0.37 + s.phase * 1.7) * 0.26;
      let beat = 0.055 + bass * 0.115 + Math.abs(Math.sin(t * 2.1 + s.phase)) * 0.03;
      const d = cinePos.distanceTo(s.pivot.position);
      if (d < 22) beat *= Math.max(0, (d - 5) / 17);
      s.mat.opacity = beat;
      const strobeSnap = !store.reduceFlashing && store.strobe > 0.5;
      s.mat.color.setHex(strobeSnap ? C_BONE : store.overdrive ? 0xffe600 : s.baseColor);
    }

    for (let i = 0; i < this.spotLights.length; i++) {
      const sl = this.spotLights[i];
      if (!sl.visible) continue;
      sl.intensity = 0.7 + bass * 1.6;
      sl.target.position.x = Math.sin(t * 0.6 + i * 2) * 14;
      sl.target.position.z = -18 + Math.cos(t * 0.4 + i) * 8;
    }

    if (this.strobeLight.visible) {
      this.strobeLight.intensity = store.reduceFlashing ? 0 : store.strobe * 4.5;
    }
    if (this.rimLight.visible) this.rimLight.intensity = 0.6 + bass * 1.7;

    for (let i = 0; i < this.haze.length; i++) {
      const hz = this.haze[i];
      hz.tex.offset.x = (hz.tex.offset.x + hz.drift * dt) % 1;
      hz.mat.opacity = hz.base * (0.7 + bass * 0.9);
    }

    if (this.blindersEnabled) {
      const wantBlind = store.reduceFlashing
        ? 0
        : (store.phase === 'play' && (store.mult >= 4 || store.overdrive) ? 0.55 : 0) + store.strobe * 0.45;
      store.blind += (wantBlind - store.blind) * Math.min(1, dt * 9);
      this.blindMat.opacity = store.blind * 0.85;
      this.blindLight.intensity = store.blind * 3.2;
    }
  }
}
