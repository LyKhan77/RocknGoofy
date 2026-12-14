import * as THREE from 'three';
import { C_BONE, C_HORIZON, C_NAVY, type QualityProfile } from '../core/config';
import type { CreatorTab, EventBus } from '../core/eventBus';
import type { PerfHooks } from '../core/loop';
import type { GameState } from '../core/store';
import { BandRig } from '../characters/band';
import type { BandLineup } from '../characters/lineup';
import { CrowdSystem } from '../crowd/crowd';
import type { GuitarSpec } from '../instruments/guitarSpec';
import { VenueFx } from '../venue/fx';
import { VenueLights } from '../venue/lights';
import { VenueSky } from '../venue/sky';
import { VenueStage } from '../venue/stage';
import { FESTIVAL_VENUE_SPEC } from '../venue/venueSpec';
import { Director } from './director';
import { PostProcessor } from './post';
import { createStageEnvironment } from './stageEnv';

// Slice 1: Enable proper linear-workflow PBR color management (single ACES tone map in PostProcessor)
THREE.ColorManagement.enabled = true;

export class SceneHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly venueScene: THREE.Scene;
  readonly playScene: THREE.Scene;
  readonly cineCam: THREE.PerspectiveCamera;
  readonly playCam: THREE.PerspectiveCamera;
  private readonly playRim: THREE.PointLight;
  readonly post: PostProcessor;
  readonly director: Director;
  readonly stage: VenueStage;
  readonly lights: VenueLights;
  readonly sky: VenueSky;
  readonly crowd: CrowdSystem;
  readonly fx: VenueFx;
  readonly band: BandRig;
  private desiredBloomStrength = 0.52;
  private currentRenderScale: number;
  private creatorFocus = false;
  private creatorShot: CreatorTab | 'full' = 'full';
  private creatorWasActive = false;
  private camBlend = 1;
  private readonly camLook = new THREE.Vector3(-7.5, -0.65, -25.0);
  private readonly camFrom = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40 };

  /** 'full' keeps the original gear framing; segment shots scale distance and the lateral offset together. */
  private creatorShotTarget(shot: CreatorTab | 'full'): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } {
    if (shot === 'full' || shot === 'build') {
      return { pos: new THREE.Vector3(-7.6, -0.45, -19.2), look: new THREE.Vector3(-7.5, -0.65, -25.0), fov: 40 };
    }
    const part = shot === 'head' ? 'head' : shot === 'top' ? 'torso' : shot === 'bottom' ? 'hips' : 'feet';
    const dist = shot === 'head' ? 2.4 : shot === 'feet' ? 2.6 : 3.6;
    const f = this.band.getGuitaristFocus(part);
    const side = 1.5 * (dist / 5.8); // same screen-left placement as the full shot
    return {
      pos: new THREE.Vector3(f.x + side * 0.93, f.y + 0.12, f.z + dist),
      look: new THREE.Vector3(f.x + side, f.y, f.z),
      fov: 34,
    };
  }
  private readonly creatorFocusTarget = new THREE.Vector3(-9, -0.6, -25);

  constructor(
    canvas: HTMLCanvasElement,
    store: GameState,
    bus: EventBus,
    lineup: BandLineup,
    guitar: GuitarSpec,
  ) {
    this.currentRenderScale = store.renderScale;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, store.quality.maxDpr));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(C_NAVY, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // PostProcessor owns ACES Filmic tone mapping + sRGB conversion to avoid double tone-mapping
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.autoClear = false;

    const stageEnv = createStageEnvironment(this.renderer);

    this.venueScene = new THREE.Scene();
    this.venueScene.background = new THREE.Color(C_HORIZON);
    this.venueScene.fog = new THREE.FogExp2(0x191229, 0.0065);
    this.venueScene.environment = stageEnv;
    this.venueScene.environmentIntensity = store.quality.tier === 'low' ? 0.55 : 0.95;

    this.playScene = new THREE.Scene();
    this.playScene.environment = stageEnv;
    this.playScene.environmentIntensity = 0.85;

    const aspect = window.innerWidth / window.innerHeight;
    this.cineCam = new THREE.PerspectiveCamera(55, aspect, 0.1, 400);
    this.cineCam.position.set(0, 6.5, 18);
    this.cineCam.lookAt(0, 3, -30);

    this.playCam = new THREE.PerspectiveCamera(52, aspect, 0.1, 400);
    this.playCam.position.set(0, 4.8, 11.2);
    this.playCam.lookAt(0, 4.4, -12);

    this.playScene.add(new THREE.AmbientLight(0x3a486b, 1.35));
    const pk = new THREE.DirectionalLight(C_BONE, 1.25);
    pk.position.set(2, 16, 14);
    this.playScene.add(pk);
    this.playRim = new THREE.PointLight(0xff2e93, 2.2, 60, 1.6);
    this.playRim.position.set(0, 5, -12);
    this.playScene.add(this.playRim);

    this.lights = new VenueLights(this.venueScene, store.quality);
    this.stage = new VenueStage(this.venueScene, store.quality, FESTIVAL_VENUE_SPEC);
    this.stage.applyQuality(store.quality);
    this.sky = new VenueSky(this.venueScene, store.quality, FESTIVAL_VENUE_SPEC);
    this.crowd = new CrowdSystem(this.venueScene, store.quality, FESTIVAL_VENUE_SPEC);
    this.fx = new VenueFx(this.venueScene, bus, FESTIVAL_VENUE_SPEC);
    this.band = new BandRig(this.venueScene, lineup, guitar, bus);
    this.director = new Director();
    const shot = typeof location !== 'undefined' ? /[?&]shot=([a-z]+)/.exec(location.search) : null;
    if (shot) this.director.lock(shot[1]);
    this.band.setSpotlightListener((role, dur) => this.director.spotlightRole(role, dur));
    this.post = new PostProcessor(this.renderer, store.quality, this.currentRenderScale);

    window.addEventListener('resize', () => {
      const a = window.innerWidth / window.innerHeight;
      this.cineCam.aspect = a;
      this.cineCam.updateProjectionMatrix();
      this.playCam.aspect = a;
      this.playCam.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.post.resize(this.renderer, this.currentRenderScale);
    });
  }

  applyQuality(profile: QualityProfile, renderScale: number): void {
    this.currentRenderScale = renderScale;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, profile.maxDpr));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = profile.tier !== 'low';
    this.venueScene.environmentIntensity =
      profile.tier === 'low' ? 0.55 : profile.tier === 'medium' ? 0.78 : 1.05;
    this.post.applyQuality(this.renderer, profile, renderScale);
    this.lights.applyQuality(profile);
    this.stage.applyQuality(profile);
    this.sky.applyQuality(profile);
    this.crowd.applyQuality(profile);
    this.band.setGarmentTier(profile.garmentMaterial);
  }

  applyRenderScale(renderScale: number): void {
    this.currentRenderScale = renderScale;
    this.post.resize(this.renderer, renderScale);
  }

  getContext(): WebGLRenderingContext | WebGL2RenderingContext {
    return this.renderer.getContext();
  }

  get perfHooks(): PerfHooks {
    return {
      beginFrame: () => {
        const info = this.renderer.info;
        info.autoReset = false;
        info.reset();
      },
      readStats: () => {
        const r = this.renderer.info.render;
        return {
          calls: r.calls,
          triangles: r.triangles,
          points: r.points,
          dpr: this.renderer.getPixelRatio(),
        };
      },
    };
  }

  /**
   * Creator / Gear camera. 'full' = whole guitarist (gear screen); a tab frames that segment (spec §5.5).
   * Moves are smoothstep-eased over 0.35 s; reduceShake snaps instead.
   */
  setCreatorFocus(focus: CreatorTab | 'full' | false): void {
    const active = focus !== false;
    this.creatorFocus = active;
    this.band.setGuitaristInstrumentVisible(focus === false || focus === 'full' || focus === 'build');
    this.playScene.visible = !active;
    if (active) {
      this.creatorShot = focus;
      this.camFrom.pos.copy(this.cineCam.position);
      this.camFrom.look.copy(this.camLook);
      this.camFrom.fov = this.cineCam.fov;
      this.camBlend = this.creatorWasActive ? 0 : 1;
      this.creatorWasActive = true;
    } else {
      this.creatorWasActive = false;
      this.band.resetGuitaristYaw();
      this.director.next(this.cineCam);
    }
  }

  update(t: number, dt: number, store: GameState): void {
    this.lights.update(t, dt, this.cineCam.position, store);
    this.stage.update(dt, store);
    this.sky.update(t, dt, store);
    this.crowd.update(t, store);
    this.fx.update(dt, store);

    if (this.creatorFocus) {
      // Frame Kiki on the left half of the viewport so the right-hand Character Creator panel stays clear
      const shot = this.creatorShotTarget(this.creatorShot);
      this.camBlend = store.reduceShake ? 1 : Math.min(1, this.camBlend + dt / 0.35);
      const s = this.camBlend * this.camBlend * (3 - 2 * this.camBlend);
      this.cineCam.position.lerpVectors(this.camFrom.pos, shot.pos, s);
      this.camLook.lerpVectors(this.camFrom.look, shot.look, s);
      this.cineCam.lookAt(this.camLook);
      const fov = this.camFrom.fov + (shot.fov - this.camFrom.fov) * s;
      if (Math.abs(this.cineCam.fov - fov) > 1e-3) {
        this.cineCam.fov = fov;
        this.cineCam.updateProjectionMatrix();
      }
      this.band.update(t, dt, this.creatorFocusTarget, store);
    } else {
      this.band.update(t, dt, this.director.focus, store);
      this.director.update(dt, this.cineCam, store);
    }

    const bass = store.bassLevel;
    const bob = store.reduceShake ? 0 : (store.phase === 'play' ? bass : 0.15) * 0.025;
    this.playCam.position.x = Math.sin(t * 11) * bob;
    this.playCam.position.y = 4.8 + Math.cos(t * 13) * bob;
    this.playCam.lookAt(0, 4.4, -12);
    this.playRim.intensity = 1.4 + bass * 2.2;

    this.desiredBloomStrength =
      0.38 + bass * 0.22 + (store.mult >= 4 || store.overdrive ? 0.28 : 0) + store.strobe * 0.16;
  }

  render(): void {
    const r = this.renderer;
    r.setRenderTarget(this.post.on ? this.post.rt : null);
    r.clear();
    r.render(this.venueScene, this.cineCam);
    r.clearDepth();
    r.render(this.playScene, this.playCam);
    if (this.post.on) this.post.run(r, this.desiredBloomStrength);
    r.setRenderTarget(null);
  }
}
