import * as THREE from 'three';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';
import { createHardwareMaterial } from '../instruments/materialKit';
import { createStageEnvironment } from './stageEnv';
import { mergeParts, type MergePart } from './utils';

function addPart(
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

function makeGrilleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#18140e';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 6) {
    x.fillStyle = i % 12 === 0 ? '#7a6544' : '#3a2e1e';
    x.fillRect(i, 0, 2, 128);
    x.fillStyle = i % 12 === 0 ? '#9e8458' : '#4a3c28';
    x.fillRect(0, i, 128, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  return tex;
}

function makeTolexTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#171920';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const px = (i * 47) % 128;
    const py = (i * 89) % 128;
    x.fillStyle = i % 2 === 0 ? '#242731' : '#0e1016';
    x.fillRect(px, py, 3, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeSpeakerConeGeo(radius = 0.25): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.04),
    new THREE.Vector2(radius * 0.30, 0.036),
    new THREE.Vector2(radius * 0.34, 0.004),
    new THREE.Vector2(radius * 0.84, 0.068),
    new THREE.Vector2(radius * 0.94, 0.088),
    new THREE.Vector2(radius, 0.072),
  ];
  const g = new THREE.LatheGeometry(pts, 22);
  g.rotateX(Math.PI / 2);
  return g;
}

function makeKnobGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.22, 0.04),
    new THREE.Vector2(0.195, 0.05),
    new THREE.Vector2(0.185, 0.19),
    new THREE.Vector2(0.165, 0.21),
    new THREE.Vector2(0.0, 0.21),
  ];
  const g = new THREE.LatheGeometry(pts, 24);
  g.rotateX(Math.PI / 2);
  return g;
}

export interface AmpHudModelParts {
  root: THREE.Group;
  cabinetGroup: THREE.Group;
  headGroup: THREE.Group;
  knobGroup: THREE.Group;
  speakers: THREE.Mesh[];
  tubeCores: THREE.MeshStandardMaterial[];
  jewelMat: THREE.MeshStandardMaterial;
  arcMats: THREE.MeshBasicMaterial[];
}

/**
 * High-detail procedural 3D Mini Guitar Tube Amp Head + Speaker Cabinet
 * modeled directly from refs/amp/amp-to-11-ref.png.
 * Shared between runtime AmpHud3D viewport and GLTFExporter (exports/glb/amp-dial-3d.glb).
 */
export function buildAmpHudModel(): AmpHudModelParts {
  const root = new THREE.Group();
  root.name = 'AmpDial3D';

  const tolexMat = new THREE.MeshStandardMaterial({
    map: makeTolexTexture(),
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.12,
  });
  const chromeMat = createHardwareMaterial('chrome');
  const faceplateMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2ccd8,
    roughness: 0.24,
    metalness: 0.90,
    clearcoat: 0.35,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4b2a1a, roughness: 0.62, metalness: 0.06 });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x0a090e, roughness: 0.85, metalness: 0.15 });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: makeGrilleTexture(),
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.38,
    transparent: true,
    opacity: 0.68,
  });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x3b3f4a, roughness: 0.48, metalness: 0.42 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff0d4,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.38,
    clearcoat: 1.0,
  });

  // =========================================================================
  // 1. LOWER SPEAKER CABINET (dual pumping 3D woofers behind woven grille)
  // =========================================================================
  const cabinetGroup = new THREE.Group();
  cabinetGroup.name = 'AmpCabinet';
  root.add(cabinetGroup);

  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.64, 0.84), tolexMat);
  cabBody.position.set(0, -0.40, 0);
  cabBody.name = 'CabinetChassis';
  cabinetGroup.add(cabBody);

  const cabRecess = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 0.08), darkRecessMat);
  cabRecess.position.set(0, -0.40, 0.39);
  cabinetGroup.add(cabRecess);

  const cabChrome: MergePart[] = [];
  const cornerGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addPart(cabChrome, cornerGeo, sx * 0.79, -0.40 + sy * 0.27, sz * 0.37);
      }
    }
    // Rubber feet underneath cabinet
    addPart(cabChrome, new THREE.CylinderGeometry(0.08, 0.09, 0.06, 10), sx * 0.62, -0.75, 0.26);
    addPart(cabChrome, new THREE.CylinderGeometry(0.08, 0.09, 0.06, 10), sx * 0.62, -0.75, -0.26);
  }
  const cabCorners = new THREE.Mesh(mergeParts(cabChrome), chromeMat);
  cabCorners.name = 'CabinetCorners';
  cabinetGroup.add(cabCorners);

  // Dual 3D woofer cones (physically pump on bass/kick!)
  const speakers: THREE.Mesh[] = [];
  const coneGeo = makeSpeakerConeGeo(0.22);
  for (const sx of [-1, 1]) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(sx * 0.38, -0.40, 0.36);
    cone.name = sx < 0 ? 'SpeakerConeLeft' : 'SpeakerConeRight';
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), chromeMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.028;
    cone.add(cap);
    cabinetGroup.add(cone);
    speakers.push(cone);
  }

  // Woven speaker grille mesh slightly proud of cones
  const grilleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.46), grilleMat);
  grilleMesh.position.set(0, -0.40, 0.445);
  grilleMesh.name = 'SpeakerGrille';
  cabinetGroup.add(grilleMesh);

  // =========================================================================
  // 2. UPPER TUBE AMP HEAD (blows off crooked when Amp Blown!)
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.name = 'AmpHead';
  root.add(headGroup);

  // Outer tolex shell framing the tube bay & control faceplate
  const headParts: MergePart[] = [];
  addPart(headParts, new THREE.BoxGeometry(1.56, 0.92, 0.56), 0, 0.40, -0.10); // rear core
  addPart(headParts, new THREE.BoxGeometry(1.56, 0.10, 0.24), 0, 0.81, 0.28);  // top bezel
  addPart(headParts, new THREE.BoxGeometry(1.56, 0.08, 0.24), 0, -0.02, 0.28); // bottom bezel
  addPart(headParts, new THREE.BoxGeometry(0.14, 0.88, 0.24), -0.71, 0.40, 0.28); // left pillar
  addPart(headParts, new THREE.BoxGeometry(0.14, 0.88, 0.24), 0.71, 0.40, 0.28);  // right pillar
  const headShell = new THREE.Mesh(mergeParts(headParts), tolexMat);
  headShell.name = 'AmpHeadChassis';
  headGroup.add(headShell);

  // Dark tube bay interior backdrop
  const bayBack = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.42), darkRecessMat);
  bayBack.position.set(0, 0.58, 0.19);
  headGroup.add(bayBack);

  // Brushed chrome corner guards + tube bay trim + handle brackets
  const headChrome: MergePart[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addPart(headChrome, cornerGeo, sx * 0.73, 0.40 + sy * 0.41, sz * 0.34);
      }
    }
    // Handle chrome brackets on top
    addPart(headChrome, new THREE.BoxGeometry(0.14, 0.05, 0.12), sx * 0.40, 0.88, 0.04);
  }
  // Tube bay chrome bezel frame
  addPart(headChrome, new THREE.BoxGeometry(1.26, 0.035, 0.05), 0, 0.76, 0.36);
  addPart(headChrome, new THREE.BoxGeometry(1.26, 0.035, 0.05), 0, 0.39, 0.36);
  addPart(headChrome, new THREE.BoxGeometry(0.035, 0.40, 0.05), -0.62, 0.575, 0.36);
  addPart(headChrome, new THREE.BoxGeometry(0.035, 0.40, 0.05), 0.62, 0.575, 0.36);
  const headChromeMesh = new THREE.Mesh(mergeParts(headChrome), chromeMat);
  headChromeMesh.name = 'AmpHeadChrome';
  headGroup.add(headChromeMesh);

  // Curved stitched leather carry handle on top
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.38, 0.88, 0.04),
    new THREE.Vector3(-0.20, 0.99, 0.04),
    new THREE.Vector3(0.0, 1.02, 0.04),
    new THREE.Vector3(0.20, 0.99, 0.04),
    new THREE.Vector3(0.38, 0.88, 0.04),
  ]);
  const handleMesh = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 16, 0.045, 8, false), leatherMat);
  handleMesh.scale.set(1, 0.72, 1.35);
  handleMesh.name = 'CarryHandle';
  headGroup.add(handleMesh);

  // Two Glowing Glass Vacuum Tubes inside the upper bay
  const tubeCores: THREE.MeshStandardMaterial[] = [];
  for (const sx of [-1, 1]) {
    const tx = sx * 0.28;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.06, 16), chromeMat);
    base.position.set(tx, 0.43, 0.27);
    headGroup.add(base);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffa030,
      emissive: 0xff7a12,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    tubeCores.push(coreMat);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.20, 12), coreMat);
    core.position.set(tx, 0.55, 0.27);
    core.name = sx < 0 ? 'VacuumTubeLeftCore' : 'VacuumTubeRightCore';
    headGroup.add(core);

    const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.14, 6, 16), glassMat);
    bulb.position.set(tx, 0.58, 0.27);
    bulb.name = sx < 0 ? 'VacuumTubeLeftGlass' : 'VacuumTubeRightGlass';
    headGroup.add(bulb);
  }

  // Brushed metallic control faceplate
  const faceplate = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.36, 0.04), faceplateMat);
  faceplate.position.set(0, 0.20, 0.36);
  faceplate.name = 'ControlFaceplate';
  headGroup.add(faceplate);

  // Glowing 11-segment semicircular meter arc surrounding the 3D rotary knob
  const arcMats: THREE.MeshBasicMaterial[] = [];
  const segCount = 11;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const colHex = i < 3 ? 0x467599 : i < 7 ? 0x19e3ff : i < 10 ? 0xff2e93 : 0xffe600;
    const mat = new THREE.MeshBasicMaterial({ color: colHex });
    arcMats.push(mat);
    // Angle spans +130deg (left = 0) clockwise to -130deg (right = 11)
    const ang = THREE.MathUtils.degToRad(215 - t * 250);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.016), mat);
    seg.position.set(Math.cos(ang) * 0.245, 0.19 + Math.sin(ang) * 0.245, 0.384);
    seg.rotation.z = ang + Math.PI / 2;
    headGroup.add(seg);
  }

  // Oversized Physical 3D Knurled Rotary Dial Knob (0 -> 11)
  const knobGroup = new THREE.Group();
  knobGroup.position.set(0, 0.19, 0.382);
  knobGroup.name = 'DialKnob0To11';
  const knobMesh = new THREE.Mesh(makeKnobGeo(), chromeMat);
  knobGroup.add(knobMesh);
  // High-contrast volt-yellow pointer indicator notch on knob face
  const pointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.135, 0.025),
    new THREE.MeshBasicMaterial({ color: 0xffe600 }),
  );
  pointer.position.set(0, 0.072, 0.205);
  knobGroup.add(pointer);
  headGroup.add(knobGroup);

  // Faceted Pilot Jewel Lamp on right of faceplate
  const jewelMat = new THREE.MeshStandardMaterial({
    color: 0x19e3ff,
    emissive: 0x19e3ff,
    emissiveIntensity: 1.5,
    roughness: 0.12,
    metalness: 0.25,
  });
  const jewelBezel = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 8, 16), chromeMat);
  jewelBezel.position.set(0.42, 0.20, 0.386);
  const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 10), jewelMat);
  jewel.position.set(0.42, 0.20, 0.392);
  jewel.scale.set(1, 1, 0.65);
  jewel.name = 'PilotJewel';
  headGroup.add(jewelBezel, jewel);

  // Input jack nut on left of faceplate
  const jack = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.010, 6, 12), chromeMat);
  jack.position.set(-0.44, 0.16, 0.386);
  headGroup.add(jack);

  return {
    root,
    cabinetGroup,
    headGroup,
    knobGroup,
    speakers,
    tubeCores,
    jewelMat,
    arcMats,
  };
}

/**
 * Interactive 3D AMP-TO-11 HUD renderer nested inside #ampDialWrap.
 * Renders physical rotating 0->11 knob, bass-pumping speaker cones, glowing vacuum tubes,
 * Overdrive 3D Volt-Yellow lightning arcs + shockwave ring, and Amp Blown top-blow + 3D smoke/sparks.
 */
export class AmpHud3D {
  private readonly renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(34, 220 / 196, 0.1, 20);
  private readonly amp: AmpHudModelParts;
  private readonly tubeLight: THREE.PointLight;
  private readonly overdriveArcs: THREE.Line[] = [];
  private readonly shockRing: THREE.Mesh;
  private readonly shockMat: THREE.MeshBasicMaterial;
  private readonly smokePuffs: THREE.Mesh[] = [];
  private readonly sparkPuffs: THREE.Mesh[] = [];
  private blown = false;
  private blownTime = 0;
  private displayDial = 5.5;
  private frameTick = 0;

  constructor(bus: EventBus) {
    this.amp = buildAmpHudModel();
    this.amp.root.rotation.y = -0.22;
    this.amp.root.rotation.x = 0.06;
    this.scene.add(this.amp.root);

    const amb = new THREE.AmbientLight(0x8ea4c8, 1.0);
    const key = new THREE.DirectionalLight(0xfff4e6, 2.2);
    key.position.set(2.2, 3.2, 3.8);
    const rimL = new THREE.DirectionalLight(0xff2e93, 1.4);
    rimL.position.set(-3.0, 1.5, -1.8);
    const rimR = new THREE.DirectionalLight(0x19e3ff, 1.4);
    rimR.position.set(3.0, 1.2, -1.5);
    this.tubeLight = new THREE.PointLight(0xff8c1a, 2.2, 4.5, 1.4);
    this.tubeLight.position.set(0, 0.62, 0.55);
    this.scene.add(amb, key, rimL, rimR, this.tubeLight);

    // 3 Dynamic 3D Volt-Yellow Overdrive electric lightning arcs around chassis
    for (let i = 0; i < 3; i++) {
      const pts = new Float32Array(10 * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({
        color: i === 2 ? 0x19e3ff : 0xffe600,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.amp.root.add(line);
      this.overdriveArcs.push(line);
    }

    // Expanding Overdrive 3D shockwave ring behind amp
    this.shockMat = new THREE.MeshBasicMaterial({
      color: 0xffe600,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true, // additive: draw order is irrelevant, so skip three's per-frame two-pass program swap
    });
    this.shockRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.88, 28), this.shockMat);
    this.shockRing.position.set(0, 0.15, -0.35);
    this.scene.add(this.shockRing);

    // 3D Smoke & Orange Fuse Sparks for Amp Blown explosion!
    const smokeGeo = new THREE.IcosahedronGeometry(0.18, 1);
    const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshStandardMaterial({
          color: 0x262832,
          roughness: 0.95,
          transparent: true,
          opacity: 0.75,
        }),
      );
      s.visible = false;
      this.scene.add(s);
      this.smokePuffs.push(s);

      const sp = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff5e1a : 0xffe600 }),
      );
      sp.visible = false;
      this.scene.add(sp);
      this.sparkPuffs.push(sp);
    }

    this.cam.position.set(0, 0.24, 3.65);
    this.cam.lookAt(0, 0.08, 0);

    const canvas = typeof document !== 'undefined' ? (document.getElementById('amp3dCanvas') as HTMLCanvasElement | null) : null;
    if (canvas) {
      try {
        const r = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          powerPreference: 'low-power',
        });
        r.setSize(220, 196, false);
        r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        r.toneMapping = THREE.ACESFilmicToneMapping;
        r.toneMappingExposure = 1.15;
        r.outputColorSpace = THREE.SRGBColorSpace;
        this.scene.environment = createStageEnvironment(r);
        this.scene.environmentIntensity = 0.95;
        this.renderer = r;
      } catch {
        this.renderer = null;
      }
    }

    bus.on('hud:ampBlown', ({ on }) => {
      this.blown = on;
      if (on) this.blownTime = 0;
    });
  }

  private updateLightningArcs(t: number, active: boolean, reduceFlashing: boolean): void {
    const anchors: [[number, number, number], [number, number, number]][] = [
      [[-0.64, 0.56, 0.40], [-0.52, -0.10, 0.44]],
      [[0.62, 0.62, 0.40], [0.56, -0.08, 0.44]],
      [[-0.45, 0.84, 0.36], [0.45, 0.84, 0.36]],
    ];
    for (let i = 0; i < this.overdriveArcs.length; i++) {
      const line = this.overdriveArcs[i];
      line.visible = active;
      if (!active) continue;
      // Reduce flashing freezes jagged flicker to a gentle steady glow
      const stepT = reduceFlashing ? Math.floor(t * 2) : Math.floor(t * 18);
      const pos = line.geometry.attributes.position as THREE.BufferAttribute;
      const [a, b] = anchors[i];
      for (let k = 0; k < 10; k++) {
        const f = k / 9;
        const env = Math.sin(f * Math.PI);
        const seed = Math.sin(stepT * 12.7 + i * 31.3 + k * 7.9);
        const seed2 = Math.cos(stepT * 15.1 + i * 19.7 + k * 5.3);
        pos.setXYZ(
          k,
          THREE.MathUtils.lerp(a[0], b[0], f) + seed * 0.14 * env,
          THREE.MathUtils.lerp(a[1], b[1], f) + seed2 * 0.12 * env,
          THREE.MathUtils.lerp(a[2], b[2], f) + Math.abs(seed) * 0.10 * env,
        );
      }
      pos.needsUpdate = true;
    }
  }

  update(t: number, dt: number, store: GameState): void {
    if (!this.renderer || store.phase !== 'play') return;
    // Throttle to half rate on Low tier to keep low-end laptops silky smooth
    if (store.quality.tier === 'low' && this.frameTick++ % 2 === 1) return;

    // Smoothly track dial 0 -> 11
    this.displayDial += (store.dial - this.displayDial) * Math.min(1, dt * 14);
    const frac = THREE.MathUtils.clamp(this.displayDial / 11, 0, 1);
    const isOverdrive = store.overdrive && !this.blown;
    const isHot = !this.blown && !isOverdrive && this.displayDial >= 7;

    // 1. Physical 3D Knob Rotation (+130deg at 0 -> -130deg at 11)
    this.amp.knobGroup.rotation.z = THREE.MathUtils.degToRad(130 - frac * 260);

    // 2. Semicircular 11-segment Meter Arc lighting up progressively
    const litCount = this.blown ? 0 : Math.round(frac * 11);
    for (let i = 0; i < this.amp.arcMats.length; i++) {
      const baseHex = i < 3 ? 0x467599 : i < 7 ? 0x19e3ff : i < 10 ? 0xff2e93 : 0xffe600;
      this.amp.arcMats[i].color.setHex(i < litCount ? baseHex : 0x1d202c);
    }

    // 3. Bass-pumping 3D Woofer Cones
    const pump = this.blown ? 0 : Math.min(1, store.bassLevel * 0.85 + store.kick * 0.65);
    for (const cone of this.amp.speakers) {
      cone.position.z = 0.36 + pump * 0.095;
      cone.scale.setScalar(1 + pump * 0.08);
    }

    // 4. Incandescent Vacuum Tubes + Pilot Jewel Lamp
    if (this.blown) {
      for (const m of this.amp.tubeCores) m.emissiveIntensity = 0.05;
      this.amp.jewelMat.color.setHex(0x3a0c0c);
      this.amp.jewelMat.emissive.setHex(0x3a0c0c);
      this.amp.jewelMat.emissiveIntensity = 0.15;
      this.tubeLight.intensity = 0.15;
    } else if (isOverdrive) {
      const pulse = store.reduceFlashing ? 3.2 : 3.0 + Math.sin(t * 16) * 0.6;
      for (const m of this.amp.tubeCores) {
        m.emissive.setHex(0xffe600);
        m.emissiveIntensity = pulse;
      }
      this.amp.jewelMat.color.setHex(0xffe600);
      this.amp.jewelMat.emissive.setHex(0xffe600);
      this.amp.jewelMat.emissiveIntensity = 2.6;
      this.tubeLight.color.setHex(0xffe600);
      this.tubeLight.intensity = 3.8;
    } else if (isHot) {
      for (const m of this.amp.tubeCores) {
        m.emissive.setHex(0xff3898);
        m.emissiveIntensity = 2.4 + Math.sin(t * 10) * 0.3;
      }
      this.amp.jewelMat.color.setHex(0xff2e93);
      this.amp.jewelMat.emissive.setHex(0xff2e93);
      this.amp.jewelMat.emissiveIntensity = 2.0;
      this.tubeLight.color.setHex(0xff4c24);
      this.tubeLight.intensity = 2.8;
    } else {
      const glow = 0.55 + frac * 1.4;
      for (const m of this.amp.tubeCores) {
        m.emissive.setHex(0xff8418);
        m.emissiveIntensity = glow;
      }
      const jewelCol = this.displayDial < 3 ? 0xff3d2e : 0x19e3ff;
      this.amp.jewelMat.color.setHex(jewelCol);
      this.amp.jewelMat.emissive.setHex(jewelCol);
      this.amp.jewelMat.emissiveIntensity = 1.4;
      this.tubeLight.color.setHex(0xff8418);
      this.tubeLight.intensity = 1.4 + frac * 1.2;
    }

    // 5. Mechanical Chassis Rumble / Explosive Amp Blown Top-Pop
    if (this.blown) {
      this.blownTime += dt;
      const pop = Math.min(1, this.blownTime * 4.5);
      const bounce = Math.sin(pop * Math.PI * 1.5) * 0.08 * (1 - pop * 0.6);
      this.amp.headGroup.position.set(-0.08 * pop, 0.16 * pop + bounce, 0.05 * pop);
      this.amp.headGroup.rotation.set(0.14 * pop, 0.08 * pop, -0.24 * pop);
      this.amp.root.position.set(0, 0, 0);
    } else {
      this.amp.headGroup.position.set(0, 0, 0);
      this.amp.headGroup.rotation.set(0, 0, 0);
      const shakeAmp = store.reduceShake ? 0 : isOverdrive ? 0.045 : isHot ? 0.020 : pump * 0.012;
      this.amp.root.position.set(
        Math.sin(t * 48) * shakeAmp,
        Math.cos(t * 53) * shakeAmp * 0.8 + pump * 0.025,
        0,
      );
      this.amp.root.rotation.y = -0.22 + Math.sin(t * 2.2) * 0.05;
    }

    // 6. Overdrive 3D Lightning Arcs & Expanding Shockwave Ring
    this.updateLightningArcs(t, isOverdrive, store.reduceFlashing);
    if (isOverdrive && !store.reduceFlashing) {
      const cyc = (t * 1.35) % 1;
      this.shockRing.visible = true;
      this.shockRing.scale.setScalar(0.85 + cyc * 1.45);
      this.shockMat.opacity = (1 - cyc) * 0.68;
    } else {
      this.shockRing.visible = false;
    }

    // 7. Billowing 3D Smoke & Orange Fuse Sparks (Amp Blown OR Hot Micro-Sparks)
    for (let i = 0; i < this.smokePuffs.length; i++) {
      const puff = this.smokePuffs[i];
      const spark = this.sparkPuffs[i];
      if (this.blown) {
        const cyc = (this.blownTime * 0.85 + i / this.smokePuffs.length) % 1;
        puff.visible = true;
        puff.position.set(
          Math.sin(i * 2.3 + cyc * 4) * (0.18 + cyc * 0.45),
          0.45 + cyc * 1.05,
          0.25 + cyc * 0.25,
        );
        puff.scale.setScalar(0.45 + cyc * 1.35);
        (puff.material as THREE.MeshStandardMaterial).opacity = (1 - cyc) * 0.78;

        const spCyc = (this.blownTime * 1.8 + i * 0.13) % 1;
        spark.visible = this.blownTime < 2.4;
        const ang = i * 0.85;
        spark.position.set(
          Math.cos(ang) * spCyc * 1.1,
          0.48 + spCyc * 0.85 - spCyc * spCyc * 0.9,
          0.35 + Math.sin(ang) * spCyc * 0.4,
        );
        spark.scale.setScalar(Math.max(0.05, 1 - spCyc));
      } else if (isHot || isOverdrive) {
        puff.visible = false;
        const spCyc = (t * (isOverdrive ? 2.2 : 1.3) + i * 0.17) % 1;
        spark.visible = i < (isOverdrive ? 8 : 4);
        spark.position.set(
          Math.sin(i * 4.1 + t * 2) * 0.68,
          0.20 + spCyc * 0.95,
          0.36 + Math.cos(i * 3.1) * 0.18,
        );
        spark.scale.setScalar((1 - spCyc) * (isOverdrive ? 0.85 : 0.55));
      } else {
        puff.visible = false;
        spark.visible = false;
      }
    }

    this.renderer.render(this.scene, this.cam);
  }
}
