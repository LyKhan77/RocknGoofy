import * as THREE from 'three';
import type { QualityTier } from '../core/config';
import type { VenueLayout } from './venueSpec';

export type TextureLoad = (url: string) => Promise<THREE.Texture | null>;

const LAYERS = ['grass', 'dirt', 'sand'] as const;
/** Base colour per layer, used alone when its texture fails to load. */
const BASE_COLORS = [0x2b3a22, 0x4a3b2c, 0x6b5a44] as const;
/** Constant roughness per layer (grass, dirt, sand). */
const ROUGHNESS = [0.95, 0.9, 0.85] as const;
/** Moonlit multiplier on loaded textures so daylight albedo sits in the night palette. */
const NIGHT_TINT = 0x767c96;
/** Grazing-angle IBL glare washed the far sand white; ground takes little environment light. */
const ENV_INTENSITY = 0.12;
/** Far sand under the mountains reads as a pale band unless it is dimmer and glare-free. */
const APRON_TINT = 0x33364a;
const TILE_M = 6;
const MASK_SIZE = 256;
const NOISE_CELL = 9;
const NOISE_AMP = 0.15;
const TEX_DIR = './assets/textures/ground/';

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const hash = (ix: number, iz: number): number => {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Smooth value noise in [-1, 1]. */
function valueNoise(x: number, z: number): number {
  const fx = x / NOISE_CELL;
  const fz = z / NOISE_CELL;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = smoothstep(0, 1, fx - ix);
  const tz = smoothstep(0, 1, fz - iz);
  const a = hash(ix, iz) + (hash(ix + 1, iz) - hash(ix, iz)) * tx;
  const b = hash(ix, iz + 1) + (hash(ix + 1, iz + 1) - hash(ix, iz + 1)) * tx;
  return (a + (b - a) * tz) * 2 - 1;
}

function segmentDistance(x: number, z: number, s: readonly [number, number, number, number]): number {
  const [x1, z1, x2, z2] = s;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const t = Math.min(1, Math.max(0, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t));
}

/** Blend weights [grass, dirt, sand] (sum 1) for a ground point. */
export function groundWeights(l: VenueLayout, x: number, z: number): [number, number, number] {
  const f = l.field;
  // signed distance to the field edge: negative inside
  const edge = Math.max(Math.abs(x) - f.halfX, f.zMin - z, z - f.zMax);
  const sand = smoothstep(-6, 8, edge);

  const a = l.crowdArea;
  const halfW = a.halfWNear + (a.halfWFar - a.halfWNear) * Math.min(1, Math.max(0, (z - a.zMin) / (a.zMax - a.zMin)));
  const crowdEdge = Math.max(Math.abs(x) - halfW, a.zMin - z, z - a.zMax);
  let dirt = 1 - smoothstep(-2, 2, crowdEdge);
  const hw = l.pathWidth / 2;
  for (const s of l.paths) dirt = Math.max(dirt, 1 - smoothstep(hw - 1.5, hw + 1.5, segmentDistance(x, z, s)));
  dirt = Math.min(1, Math.max(0, dirt + valueNoise(x, z) * NOISE_AMP));

  return [(1 - dirt) * (1 - sand), dirt * (1 - sand), sand];
}

/** RGBA weight mask (R grass, G dirt, B sand) over the field rectangle; row 0 = zMin. */
export function buildGroundMask(l: VenueLayout, size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const { halfX, zMin, zMax } = l.field;
  for (let j = 0; j < size; j++) {
    const z = zMin + ((j + 0.5) / size) * (zMax - zMin);
    for (let i = 0; i < size; i++) {
      const x = -halfX + ((i + 0.5) / size) * halfX * 2;
      const w = groundWeights(l, x, z);
      const o = (j * size + i) * 4;
      out[o] = Math.round(w[0] * 255);
      out[o + 1] = Math.round(w[1] * 255);
      out[o + 2] = Math.round(w[2] * 255);
      out[o + 3] = 255;
    }
  }
  return out;
}

const defaultLoad: TextureLoad = (url) =>
  new Promise((resolve) => {
    new THREE.TextureLoader().load(url, (t) => resolve(t), undefined, () => resolve(null));
  });

function solidTexture(r: number, g: number, b: number): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
}

/** Festival ground: grass / trampled dirt / sand blended by a CPU mask, plus a sand apron to the mountains. */
export class VenueGround {
  readonly ready: Promise<void>;

  constructor(scene: THREE.Scene, l: VenueLayout, tier: QualityTier, load: TextureLoad = defaultLoad) {
    const withNormals = tier !== 'low';
    const mask = new THREE.DataTexture(buildGroundMask(l, MASK_SIZE), MASK_SIZE, MASK_SIZE, THREE.RGBAFormat);
    mask.magFilter = THREE.LinearFilter;
    mask.minFilter = THREE.LinearFilter;
    mask.needsUpdate = true;

    const white = solidTexture(255, 255, 255);
    const flat = solidTexture(128, 128, 255);
    const uniforms = {
      uMask: { value: mask },
      uField: { value: new THREE.Vector3(l.field.halfX, l.field.zMin, l.field.zMax) },
      uTile: { value: TILE_M },
      uDiff: { value: [white, white, white] as THREE.Texture[] },
      uNor: { value: [flat, flat, flat] as THREE.Texture[] },
      uHas: { value: new THREE.Vector3(0, 0, 0) },
      uBase: { value: BASE_COLORS.map((c) => new THREE.Color(c)) },
      uRough: { value: new THREE.Vector3(...ROUGHNESS) },
      uTint: { value: new THREE.Color(NIGHT_TINT) },
    };

    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, envMapIntensity: ENV_INTENSITY });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGWorld;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvGWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          [
            '#include <common>',
            'varying vec3 vGWorld;',
            'uniform sampler2D uMask;',
            'uniform vec3 uField;',
            'uniform float uTile;',
            'uniform sampler2D uDiff[3];',
            'uniform sampler2D uNor[3];',
            'uniform vec3 uHas;',
            'uniform vec3 uBase[3];',
            'uniform vec3 uRough;',
            'uniform vec3 uTint;',
            'vec3 gWeights() {',
            '  vec2 m = vec2((vGWorld.x + uField.x) / (2.0 * uField.x), (vGWorld.z - uField.y) / (uField.z - uField.y));',
            '  vec3 w = texture2D(uMask, clamp(m, 0.0, 1.0)).rgb;',
            '  return w / max(1e-3, w.r + w.g + w.b);',
            '}',
          ].join('\n'),
        )
        .replace(
          '#include <map_fragment>',
          [
            'vec3 gw = gWeights();',
            'vec2 gUv = vGWorld.xz / uTile;',
            'vec3 c0 = mix(uBase[0], texture2D(uDiff[0], gUv).rgb * uTint, uHas.x);',
            'vec3 c1 = mix(uBase[1], texture2D(uDiff[1], gUv * 0.8).rgb * uTint, uHas.y);',
            'vec3 c2 = mix(uBase[2], texture2D(uDiff[2], gUv * 0.5).rgb * uTint, uHas.z);',
            'diffuseColor.rgb *= c0 * gw.r + c1 * gw.g + c2 * gw.b;',
          ].join('\n'),
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dot(gw, uRough);')
        .replace(
          '#include <normal_fragment_maps>',
          withNormals
            ? [
                'vec3 gn = (texture2D(uNor[0], gUv).xyz * gw.r + texture2D(uNor[1], gUv * 0.8).xyz * gw.g + texture2D(uNor[2], gUv * 0.5).xyz * gw.b) * 2.0 - 1.0;',
                // tangent +x (u), bitangent +z (v), normal +y
                'normal = normalize((viewMatrix * vec4(normalize(vec3(gn.x, gn.z, gn.y)), 0.0)).xyz);',
              ].join('\n')
            : '',
        );
    };
    mat.customProgramCacheKey = () => `venue-ground-${withNormals ? 'n' : 'f'}`;

    const span = l.field.zMax - l.field.zMin;
    const field = new THREE.Mesh(new THREE.PlaneGeometry(l.field.halfX * 2, span), mat);
    field.name = 'Ground';
    field.rotation.x = -Math.PI / 2;
    field.position.set(0, l.groundY, (l.field.zMin + l.field.zMax) / 2);
    field.receiveShadow = true;
    scene.add(field);

    const apronMat = new THREE.MeshStandardMaterial({ color: BASE_COLORS[2], roughness: ROUGHNESS[2], metalness: 0, envMapIntensity: 0 });
    const apron = new THREE.Mesh(new THREE.CircleGeometry(l.apronRadius, 48), apronMat);
    apron.name = 'GroundApron';
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, l.groundY - 0.05, (l.field.zMin + l.field.zMax) / 2);
    apron.receiveShadow = true;
    scene.add(apron);

    const apronRepeat = (l.apronRadius * 2) / (TILE_M * 2);
    const loads = LAYERS.map(async (name, i) => {
      const [diff, nor] = await Promise.all([
        load(`${TEX_DIR}${name}_diff.jpg`),
        withNormals ? load(`${TEX_DIR}${name}_nor.jpg`) : Promise.resolve(null),
      ]);
      if (diff) {
        diff.colorSpace = THREE.SRGBColorSpace;
        diff.wrapS = diff.wrapT = THREE.RepeatWrapping;
        diff.anisotropy = 4;
        diff.needsUpdate = true;
        uniforms.uDiff.value[i] = diff;
        uniforms.uHas.value.setComponent(i, 1);
      }
      if (nor) {
        nor.wrapS = nor.wrapT = THREE.RepeatWrapping;
        nor.needsUpdate = true;
        uniforms.uNor.value[i] = nor;
      }
      if (name === 'sand') {
        if (diff) {
          const d = diff.clone();
          d.repeat.set(apronRepeat, apronRepeat);
          d.needsUpdate = true;
          apronMat.map = d;
          apronMat.color.set(APRON_TINT);
        }
        if (nor) {
          const n = nor.clone();
          n.repeat.set(apronRepeat, apronRepeat);
          n.needsUpdate = true;
          apronMat.normalMap = n;
        }
        apronMat.needsUpdate = true;
      }
    });
    this.ready = Promise.all(loads).then(() => {});
  }
}
