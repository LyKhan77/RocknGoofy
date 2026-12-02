import * as THREE from 'three';

const VERT = [
  'varying vec2 vUv;',
  'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
].join('\n');

/**
 * Hand-rolled bloom chain (bright pass, 2x half-res gaussian blur, additive composite + sRGB).
 * shortcut: rt uses CSS pixel size without DPR/MSAA to match Phase 0 baseline; upgraded in Phase 2.
 */
export class PostProcessor {
  on = true;
  readonly rt: THREE.WebGLRenderTarget;
  private readonly rtA: THREE.WebGLRenderTarget;
  private readonly rtB: THREE.WebGLRenderTarget;
  private readonly scene: THREE.Scene;
  private readonly cam: THREE.OrthographicCamera;
  private readonly quad: THREE.Mesh;
  private readonly bright: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  readonly comp: THREE.ShaderMaterial;

  constructor(renderer: THREE.WebGLRenderer) {
    const w = Math.max(2, window.innerWidth);
    const h = Math.max(2, window.innerHeight);
    const half =
      renderer.capabilities.isWebGL2 || !!renderer.extensions.get('OES_texture_half_float');
    const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const opt: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type,
      depthBuffer: true,
      stencilBuffer: false,
    };
    const small: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type,
      depthBuffer: false,
    };
    this.rt = new THREE.WebGLRenderTarget(w, h, opt);
    this.rtA = new THREE.WebGLRenderTarget(w >> 1, h >> 1, small);
    this.rtB = new THREE.WebGLRenderTarget(w >> 1, h >> 1, small);

    const base = { depthTest: false, depthWrite: false, vertexShader: VERT };

    this.bright = new THREE.ShaderMaterial({
      ...base,
      uniforms: { tDiffuse: { value: null }, threshold: { value: 0.58 } },
      fragmentShader: [
        'uniform sampler2D tDiffuse;',
        'uniform float threshold;',
        'varying vec2 vUv;',
        'void main(){',
        '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
        '  float l = max(max(c.r, c.g), c.b);',
        '  float f = max(0.0, l - threshold) / max(l, 1e-4);',
        '  gl_FragColor = vec4(c * f, 1.0);',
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
      uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, strength: { value: 0.62 } },
      fragmentShader: [
        'uniform sampler2D tDiffuse;',
        'uniform sampler2D tBloom;',
        'uniform float strength;',
        'varying vec2 vUv;',
        'vec3 toSRGB(vec3 v){',
        '  return mix(pow(v, vec3(0.41666)) * 1.055 - vec3(0.055), v * 12.92,',
        '             vec3(lessThanEqual(v, vec3(0.0031308))));',
        '}',
        'void main(){',
        '  vec3 c = texture2D(tDiffuse, vUv).rgb + texture2D(tBloom, vUv).rgb * strength;',
        '  gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);',
        '}',
      ].join('\n'),
    });

    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  resize(): void {
    const w = Math.max(2, window.innerWidth);
    const h = Math.max(2, window.innerHeight);
    this.rt.setSize(w, h);
    this.rtA.setSize(w >> 1, h >> 1);
    this.rtB.setSize(w >> 1, h >> 1);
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

  run(renderer: THREE.WebGLRenderer): void {
    const w = this.rtA.width;
    const h = this.rtA.height;

    this.bright.uniforms.tDiffuse.value = this.rt.texture;
    this.pass(renderer, this.bright, this.rtA);

    this.blur.uniforms.tDiffuse.value = this.rtA.texture;
    (this.blur.uniforms.dir.value as THREE.Vector2).set(1.4 / w, 0);
    this.pass(renderer, this.blur, this.rtB);

    this.blur.uniforms.tDiffuse.value = this.rtB.texture;
    (this.blur.uniforms.dir.value as THREE.Vector2).set(0, 1.4 / h);
    this.pass(renderer, this.blur, this.rtA);

    this.comp.uniforms.tDiffuse.value = this.rt.texture;
    this.comp.uniforms.tBloom.value = this.rtA.texture;
    this.pass(renderer, this.comp, null);
  }
}
