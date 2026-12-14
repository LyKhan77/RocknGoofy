import * as THREE from 'three';
import { C_DUSK, C_HORIZON, C_ZENITH, type QualityProfile } from '../core/config';
import type { GameState } from '../core/store';
import { QUALITY_POOL_MAX } from '../quality/qualityProfile';
import { getSparkTexture, mergeParts, type MergePart } from '../render/utils';
import { buildHorizon } from './horizon';
import { palmSlots } from './layout';
import { buildFence, buildWheelLegs, wheelHubY } from './perimeter';
import { FESTIVAL_VENUE_SPEC, type VenueSpec } from './venueSpec';

interface DistantGlow {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
  speed: number;
}

export class VenueSky {
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly stars: THREE.Points;
  private readonly starPhase: Float32Array;
  private readonly starCol: Float32Array;
  private readonly palms: THREE.InstancedMesh;
  private readonly wheel: THREE.Group;
  private readonly wheelLamps: THREE.Points;
  private readonly wheelCol: Float32Array;
  private readonly wheelBase: Float32Array;
  private readonly glows: DistantGlow[] = [];
  private readonly towerLamps: THREE.Points;
  private readonly towerCol: Float32Array;

  private activeStars = 0;
  private wheelChase = true;
  private glowsEnabled = true;
  private updateEvery: 1 | 2 | 3 = 1;
  private uploadTick = 0;

  constructor(scene: THREE.Scene, profile: QualityProfile, spec: VenueSpec = FESTIVAL_VENUE_SPEC) {
    const sparkTex = getSparkTexture();

    // Sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color(C_ZENITH) },
        uDusk: { value: new THREE.Color(C_DUSK) },
        uHorizon: { value: new THREE.Color(C_HORIZON) },
        uGlow: { value: 1.0 },
        uEmber: { value: new THREE.Color(0xff7a3d) },
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main(){',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}',
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uZenith, uDusk, uHorizon;',
        'uniform float uGlow;',
        'uniform vec3 uEmber;',
        'varying vec3 vDir;',
        'void main(){',
        '  float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);',
        '  vec3 c = mix(uHorizon, uDusk, smoothstep(0.50, 0.66, h));',
        '  c = mix(c, uZenith, smoothstep(0.62, 0.95, h));',
        '  float lobe = max(0.0, -vDir.z) * pow(max(0.0, 1.0 - abs(vDir.y) * 2.2), 3.0);',
        '  c += uHorizon * lobe * 1.9 * uGlow;',
        // thin dusk ember band just above the mountain line, behind the stage only
        '  float band = smoothstep(0.50, 0.555, h) * (1.0 - smoothstep(0.555, 0.62, h));',
        '  c += uEmber * band * pow(max(0.0, -vDir.z), 2.0) * 0.22 * uGlow;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}',
      ].join('\n'),
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), this.skyMat);
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    scene.add(sky);
    scene.add(buildHorizon(spec.layout));
    scene.add(buildFence(spec.layout));

    // Stars pool (up to max 500)
    const maxStars = QUALITY_POOL_MAX.stars;
    const starPos = new Float32Array(maxStars * 3);
    const starCol = new Float32Array(maxStars * 3);
    this.starPhase = new Float32Array(maxStars);
    for (let i = 0; i < maxStars; i++) {
      const o = i * 3;
      const u = Math.random() * Math.PI * 2;
      const v = Math.random() * 0.85 + 0.06;
      const r = 270;
      const sy = Math.sin(v * Math.PI * 0.5);
      const sr = Math.cos(v * Math.PI * 0.5);
      starPos[o] = Math.cos(u) * sr * r;
      starPos[o + 1] = sy * r;
      starPos[o + 2] = Math.sin(u) * sr * r;
      this.starPhase[i] = Math.random() * Math.PI * 2;
      starCol[o] = starCol[o + 1] = starCol[o + 2] = 0.35 + Math.random() * 0.45;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    this.starCol = starCol;
    this.stars = new THREE.Points(
      sg,
      new THREE.PointsMaterial({
        size: 2.2,
        sizeAttenuation: true,
        vertexColors: true,
        map: sparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.stars.frustumCulled = false;
    this.stars.renderOrder = 0;
    scene.add(this.stars);

    const wheelBuilt = this.buildWheel(scene, sparkTex, spec);
    this.wheel = wheelBuilt.wheel;
    this.wheelLamps = wheelBuilt.lamps;
    this.wheelCol = wheelBuilt.col;
    this.wheelBase = wheelBuilt.base;

    const skylineBuilt = this.buildSkyline(scene, sparkTex, spec);
    this.palms = skylineBuilt.palms;
    this.towerLamps = skylineBuilt.towerLamps;
    this.towerCol = skylineBuilt.towerCol;

    this.applyQuality(profile);
  }

  private buildWheel(
    scene: THREE.Scene,
    sparkTex: THREE.CanvasTexture,
    spec: VenueSpec,
  ): { wheel: THREE.Group; lamps: THREE.Points; col: Float32Array; base: Float32Array } {
    const R = spec.layout.wheel.radius;
    const SPOKES = 24;
    const parts: MergePart[] = [];
    const M = new THREE.Matrix4();
    const E = new THREE.Euler();
    const Qt = new THREE.Quaternion();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3(1, 1, 1);

    const put = (
      geo: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
      rz = 0,
      sy = 1,
    ): void => {
      P.set(x, y, z);
      E.set(0, 0, rz);
      Qt.setFromEuler(E);
      S.set(1, sy, 1);
      parts.push({ geo, matrix: M.clone().compose(P, Qt, S) });
    };

    const spoke = new THREE.CylinderGeometry(0.16, 0.16, 1, 5);
    const gond = new THREE.BoxGeometry(1.5, 1.6, 1.2);
    const hub = new THREE.CylinderGeometry(1.5, 1.5, 1.6, 10);
    const rimSeg = new THREE.CylinderGeometry(0.18, 0.18, 1, 5);

    put(hub, 0, 0, 0, Math.PI / 2, 1.6);
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * Math.PI * 2;
      put(spoke, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 0, a - Math.PI / 2, R);
      put(gond, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 1);
      const a2 = ((i + 1) / SPOKES) * Math.PI * 2;
      const mx = (Math.cos(a) + Math.cos(a2)) * 0.5 * R;
      const my = (Math.sin(a) + Math.sin(a2)) * 0.5 * R;
      const len = Math.hypot(Math.cos(a2) - Math.cos(a), Math.sin(a2) - Math.sin(a)) * R;
      put(rimSeg, mx, my, 0, Math.atan2(my, mx), len);
    }

    const wheel = new THREE.Group();
    wheel.position.set(spec.layout.wheel.x, wheelHubY(spec.layout), spec.layout.wheel.z);
    const frame = new THREE.Mesh(mergeParts(parts), new THREE.MeshBasicMaterial({ color: 0x05070c }));
    frame.frustumCulled = false;
    wheel.add(frame);

    const N = SPOKES * 3;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const base = new Float32Array(N);
    let k = 0;
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * Math.PI * 2;
      const a2 = ((i + 0.33) / SPOKES) * Math.PI * 2;
      const a3 = ((i + 0.66) / SPOKES) * Math.PI * 2;
      for (const ang of [a, a2, a3]) {
        const o = k * 3;
        pos[o] = Math.cos(ang) * R;
        pos[o + 1] = Math.sin(ang) * R;
        pos[o + 2] = 0.8;
        base[k] = k / N;
        k++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const lamps = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        size: 2.6,
        sizeAttenuation: true,
        vertexColors: true,
        map: sparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lamps.frustumCulled = false;
    wheel.add(lamps);
    scene.add(wheel);
    return { wheel, lamps, col, base };
  }

  private buildSkyline(
    scene: THREE.Scene,
    sparkTex: THREE.CanvasTexture,
    venue: VenueSpec,
  ): { palms: THREE.InstancedMesh; towerLamps: THREE.Points; towerCol: Float32Array } {
    const l = venue.layout;
    const M = new THREE.Matrix4();
    const E = new THREE.Euler();
    const Qt = new THREE.Quaternion();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3(1, 1, 1);

    const parts: MergePart[] = [];
    const trunk = new THREE.CylinderGeometry(0.28, 0.55, 11, 6);
    P.set(0, 5.5, 0);
    E.set(0, 0, 0.06);
    Qt.setFromEuler(E);
    S.set(1, 1, 1);
    parts.push({ geo: trunk, matrix: M.clone().compose(P, Qt, S) });

    const frond = new THREE.ConeGeometry(0.7, 5.2, 4);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      P.set(Math.cos(a) * 1.9, 11.6, Math.sin(a) * 1.9);
      E.set(Math.sin(a) * 1.05, -a, Math.cos(a) * 1.05 + Math.PI);
      Qt.setFromEuler(E);
      S.set(1, 1, 0.28);
      parts.push({ geo: frond, matrix: M.clone().compose(P, Qt, S) });
    }
    const palmGeo = mergeParts(parts);

    const maxPalms = QUALITY_POOL_MAX.palms;
    const palms = new THREE.InstancedMesh(
      palmGeo,
      new THREE.MeshBasicMaterial({ color: 0x04060a }),
      maxPalms,
    );
    palms.frustumCulled = false;
    // palmSlots round-robins entry / left / right / back so low tiers still line every edge
    const slots = palmSlots(venue, maxPalms, 11);
    for (let i = 0; i < maxPalms; i++) {
      const [x, z] = slots[i];
      P.set(x, l.groundY, z);
      E.set(0, Math.random() * Math.PI * 2, 0);
      Qt.setFromEuler(E);
      const s = 0.8 + Math.random() * 0.6;
      S.set(s, s, s);
      palms.setMatrixAt(i, M.clone().compose(P, Qt, S));
    }
    palms.instanceMatrix.needsUpdate = true;
    scene.add(palms);

    const spec: readonly [number, number, number][] = [
      [-75, 0xff6a2a, 0.9],
      [75, 0x2a7aff, 1.4],
    ];
    for (const [x, hex, speed] of spec) {
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.05,
        map: sparkTex,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true, // additive: draw order is irrelevant, so skip three's per-frame two-pass program swap
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), mat);
      mesh.position.set(x, 2, 140); // town / camp glow beyond the perimeter fence
      mesh.renderOrder = 1;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.glows.push({ mesh, mat, phase: Math.random() * 6.28, speed });
    }

    const mastParts: MergePart[] = [];
    const mast = new THREE.CylinderGeometry(0.22, 0.34, 30, 5);
    const lampPos = new Float32Array(l.masts.length * 3);
    const lampCol = new Float32Array(l.masts.length * 3);
    for (let i = 0; i < l.masts.length; i++) {
      const [x, z] = l.masts[i];
      P.set(x, 7.8, z);
      E.set(0, 0, 0);
      Qt.setFromEuler(E);
      S.set(1, 1, 1);
      mastParts.push({ geo: mast, matrix: M.clone().compose(P, Qt, S) });
      const o = i * 3;
      lampPos[o] = x;
      lampPos[o + 1] = 22.8;
      lampPos[o + 2] = z;
    }
    // wheel A-frames share the masts' silhouette material: one draw call for both
    mastParts.push({ geo: buildWheelLegs(l).geometry, matrix: new THREE.Matrix4() });
    const masts = new THREE.Mesh(mergeParts(mastParts), new THREE.MeshBasicMaterial({ color: 0x04060a }));
    masts.frustumCulled = false;
    scene.add(masts);

    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lampPos, 3));
    lg.setAttribute('color', new THREE.BufferAttribute(lampCol, 3));
    const towerLamps = new THREE.Points(
      lg,
      new THREE.PointsMaterial({
        size: 2.0,
        sizeAttenuation: true,
        vertexColors: true,
        map: sparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    towerLamps.frustumCulled = false;
    scene.add(towerLamps);
    return { palms, towerLamps, towerCol: lampCol };
  }

  applyQuality(profile: QualityProfile): void {
    this.activeStars = Math.min(QUALITY_POOL_MAX.stars, profile.stars);
    this.stars.geometry.setDrawRange(0, this.activeStars);
    this.palms.count = Math.min(QUALITY_POOL_MAX.palms, profile.palms);
    this.wheelChase = profile.wheelChase;
    this.glowsEnabled = profile.glows;
    for (const g of this.glows) g.mesh.visible = this.glowsEnabled;
    this.updateEvery = profile.crowd.updateEvery;
    this.uploadTick = 0;
  }

  update(t: number, dt: number, store: GameState): void {
    this.skyMat.uniforms.uGlow.value = 1.0 + store.bassLevel * 0.08;
    this.wheel.rotation.z += dt * 0.05;

    // Throttle GPU color buffer uploads per tier
    if (this.uploadTick++ % this.updateEvery === 0) {
      const sc = this.starCol;
      for (let i = 0; i < this.activeStars; i++) {
        const o = i * 3;
        const v = 0.35 + Math.abs(Math.sin(t * 0.6 + this.starPhase[i])) * 0.45;
        sc[o] = sc[o + 1] = sc[o + 2] = v;
      }
      (this.stars.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

      const wc = this.wheelCol;
      const wb = this.wheelBase;
      const chase = this.wheelChase ? (t * 0.28) % 1 : 0;
      for (let i = 0; i < wb.length; i++) {
        const o = i * 3;
        let d = wb[i] - chase;
        d -= Math.floor(d);
        const v = this.wheelChase ? 0.25 + Math.pow(1 - d, 6) * 0.95 : 0.55;
        wc[o] = v;
        wc[o + 1] = v * 0.72;
        wc[o + 2] = v * 0.34;
      }
      (this.wheelLamps.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

      const tc = this.towerCol;
      for (let i = 0; i < tc.length / 3; i++) {
        const o = i * 3;
        const v = Math.sin(t * 1.4 + i * 1.9) > 0.72 ? 1.0 : 0.06;
        tc[o] = v;
        tc[o + 1] = v * 0.08;
        tc[o + 2] = v * 0.05;
      }
      (this.towerLamps.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    if (this.glowsEnabled) {
      for (let i = 0; i < this.glows.length; i++) {
        const g2 = this.glows[i];
        g2.mat.opacity = 0.035 + Math.abs(Math.sin(t * g2.speed * 0.35 + g2.phase)) * 0.055;
      }
    }
  }
}
