import * as THREE from 'three';
import type { BloomMode, QualityProfile } from '../core/config';

const VERT = [
  'varying vec2 vUv;',
  'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
].join('\n');

/**
 * Adaptive bloom & sRGB composite chain.
 * Target resolution follows DPR * renderScale and supports WebGL2 MSAA samples.
 */
export class PostProcessor {
  on = true;
  rt: THREE.WebGLRenderTarget;
  private readonly rtA: THREE.WebGLRenderTarget;
  private readonly rtB: THREE.WebGLRenderTarget;
  private readonly scene: THREE.Scene;
  private readonly cam: THREE.OrthographicCamera;
  private readonly quad: THREE.Mesh;
  private readonly bright: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  readonly comp: THREE.ShaderMaterial;
  private readonly type: THREE.TextureDataType;
  private currentSamples = 0;
  private bloomMode: BloomMode = 'full';
  private bloomRadius = 1.4;
  private activeWidth = 2;
  private activeHeight = 2;

  constructor(renderer: THREE.WebGLRenderer, profile: QualityProfile, renderScale: number) {
    const half =
      renderer.capabilities.isWebGL2 || !!renderer.extensions.get('OES_texture_half_float');
    this.type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.bloomMode = profile.bloom;
    this.bloomRadius = profile.bloomRadius;
    this.currentSamples = renderer.capabilities.isWebGL2 ? profile.msaaSamples : 0;

    const { w, h } = this.computeSize(renderer, renderScale);
    this.activeWidth = w;
    this.activeHeight = h;

    this.rt = this.createMainTarget(w, h, this.currentSamples);
    const small: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: this.type,
      depthBuffer: false,
    };
    this.rtA = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), small);
    this.rtB = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), small);

    const base = { depthTest: false, depthWrite: false, vertexShader: VERT };

    this.bright = new THREE.ShaderMaterial({
      ...base,
      uniforms: { tDiffuse: { value: null }, threshold: { value: 0.88 } },
      fragmentShader: [
        'uniform sampler2D tDiffuse;',
        'uniform float threshold;',
        'varying vec2 vUv;',
        'void main(){',
        '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
        '  float l = max(max(c.r, c.g), c.b);',
        '  float soft = smoothstep(threshold * 0.8, threshold * 1.45, l);',
        '  gl_FragColor = vec4(c * soft, 1.0);',
        '}',
      ].join('\n'),
    });

    this.blur = new THREE.ShaderMaterial({
      ...base,
      uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() } },
      fragmentShader: [
        'uniform sampler2D tDiffuse;',
        'uniform vec2 dir;',
        'varying vec2 vUv;',
        'void main(){',
        '  vec3 s  = texture2D(tDiffuse, vUv).rgb * 0.227027;',
        '  s += texture2D(tDiffuse, vUv + dir * 1.384615).rgb * 0.316216;',
        '  s += texture2D(tDiffuse, vUv - dir * 1.384615).rgb * 0.316216;',
        '  s += texture2D(tDiffuse, vUv + dir * 3.230769).rgb * 0.070270;',
        '  s += texture2D(tDiffuse, vUv - dir * 3.230769).rgb * 0.070270;',
        '  gl_FragColor = vec4(s, 1.0);',
        '}',
      ].join('\n'),
    });

    this.comp = new THREE.ShaderMaterial({
      ...base,
      uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        strength: { value: 0.45 },
        exposure: { value: 1.08 },
      },
      fragmentShader: [
        'uniform sampler2D tDiffuse;',
        'uniform sampler2D tBloom;',
        'uniform float strength;',
        'uniform float exposure;',
        'varying vec2 vUv;',
        'vec3 acesFilm(vec3 x){',
        '  const float a = 2.51;',
        '  const float b = 0.03;',
        '  const float c = 2.43;',
        '  const float d = 0.59;',
        '  const float e = 0.14;',
        '  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);',
        '}',
        'vec3 animeGrade(vec3 c){',
        '  // Lift deep blacks slightly toward cool anime indigo & boost vibrance cleanly',
        '  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));',
        '  c = mix(vec3(luma), c, 1.14);',
        '  c = mix(vec3(0.016, 0.012, 0.032), c, 0.965);',
        '  // Subtle warm highlight kiss + cool shadow split',
        '  c += vec3(0.012, 0.004, -0.006) * smoothstep(0.55, 1.0, luma);',
        '  return clamp(c, 0.0, 1.0);',
        '}',
        'vec3 toSRGB(vec3 v){',
        '  return mix(pow(v, vec3(0.41666)) * 1.055 - vec3(0.055), v * 12.92,',
        '             vec3(lessThanEqual(v, vec3(0.0031308))));',
        '}',
        'void main(){',
        '  vec3 hdr = (texture2D(tDiffuse, vUv).rgb + texture2D(tBloom, vUv).rgb * strength) * exposure;',
        '  vec3 mapped = animeGrade(acesFilm(hdr));',
        '  gl_FragColor = vec4(toSRGB(mapped), 1.0);',
        '}',
      ].join('\n'),
    });

    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private computeSize(renderer: THREE.WebGLRenderer, renderScale: number): { w: number; h: number } {
    const dpr = renderer.getPixelRatio();
    const scale = Math.max(0.5, renderScale);
    const w = Math.max(2, Math.round(window.innerWidth * dpr * scale));
    const h = Math.max(2, Math.round(window.innerHeight * dpr * scale));
    return { w, h };
  }

  private createMainTarget(w: number, h: number, samples: number): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: this.type,
      depthBuffer: true,
      stencilBuffer: false,
      samples,
    });
  }

  applyQuality(renderer: THREE.WebGLRenderer, profile: QualityProfile, renderScale: number): void {
    this.bloomMode = profile.bloom;
    this.bloomRadius = profile.bloomRadius;
    const wantSamples = renderer.capabilities.isWebGL2 ? profile.msaaSamples : 0;
    const { w, h } = this.computeSize(renderer, renderScale);

    if (wantSamples !== this.currentSamples) {
      this.currentSamples = wantSamples;
      const old = this.rt;
      this.rt = this.createMainTarget(w, h, wantSamples);
      old.dispose();
      this.activeWidth = w;
      this.activeHeight = h;
      this.rtA.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
      this.rtB.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    } else {
      this.resize(renderer, renderScale);
    }
  }

  resize(renderer: THREE.WebGLRenderer, renderScale: number): void {
    const { w, h } = this.computeSize(renderer, renderScale);
    if (w === this.activeWidth && h === this.activeHeight) return;
    this.activeWidth = w;
    this.activeHeight = h;
    this.rt.setSize(w, h);
    this.rtA.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    this.rtB.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
  }

  private pass(
    renderer: THREE.WebGLRenderer,
    mat: THREE.ShaderMaterial,
    target: THREE.WebGLRenderTarget | null,
  ): void {
    this.quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.cam);
  }

  run(renderer: THREE.WebGLRenderer, desiredStrength: number): void {
    const w = this.rtA.width;
    const h = this.rtA.height;

    if (this.bloomMode === 'off') {
      // Low tier: skip bright + blur passes, keep single linear->sRGB composite for consistent color
      this.comp.uniforms.tDiffuse.value = this.rt.texture;
      this.comp.uniforms.tBloom.value = this.rt.texture;
      this.comp.uniforms.strength.value = 0;
      this.pass(renderer, this.comp, null);
      return;
    }

    this.bright.uniforms.tDiffuse.value = this.rt.texture;
    this.pass(renderer, this.bright, this.rtA);

    const r = this.bloomRadius;
    if (this.bloomMode === 'half') {
      // Medium tier: single half-res blur pass
      this.blur.uniforms.tDiffuse.value = this.rtA.texture;
      (this.blur.uniforms.dir.value as THREE.Vector2).set(r / w, r / h);
      this.pass(renderer, this.blur, this.rtB);
      this.comp.uniforms.tBloom.value = this.rtB.texture;
    } else {
      // High / Ultra tier: separable H + V blur passes
      this.blur.uniforms.tDiffuse.value = this.rtA.texture;
      (this.blur.uniforms.dir.value as THREE.Vector2).set(r / w, 0);
      this.pass(renderer, this.blur, this.rtB);

      this.blur.uniforms.tDiffuse.value = this.rtB.texture;
      (this.blur.uniforms.dir.value as THREE.Vector2).set(0, r / h);
      this.pass(renderer, this.blur, this.rtA);
      this.comp.uniforms.tBloom.value = this.rtA.texture;
    }

    this.comp.uniforms.tDiffuse.value = this.rt.texture;
    this.comp.uniforms.strength.value = desiredStrength;
    this.pass(renderer, this.comp, null);
  }
}
