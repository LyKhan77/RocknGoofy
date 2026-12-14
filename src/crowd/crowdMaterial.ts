import * as THREE from 'three';
import type { CrowdLod } from './crowdBody';

export interface CrowdPivots {
  readonly shoulderL: readonly number[];
  readonly shoulderR: readonly number[];
  readonly neck: readonly number[];
}

/** Nominal instance scale; world-space jump / surge are divided by it in object space. */
export const CROWD_SCALE = 0.68;
const HAIR = 0x14100c;

/**
 * Silhouette material: per-instance shirt / trousers / skin colours by vertex region, and the
 * crowd-energy animation (jump, head-bang, raised arms, surge) evaluated in the vertex shader so
 * the CPU only writes a handful of uniforms per frame.
 */
export function createCrowdMaterial(pivots: CrowdPivots, lod: CrowdLod): THREE.MeshStandardMaterial {
  const uniforms = {
    uTime: { value: 0 },
    uJump: { value: 0 },
    uBang: { value: 0 },
    uArmGate: { value: 0 },
    uSurge: { value: 0 },
    uInvScale: { value: 1 / CROWD_SCALE },
    uHair: { value: new THREE.Color(HAIR) },
    uShL: { value: new THREE.Vector3(...pivots.shoulderL) },
    uShR: { value: new THREE.Vector3(...pivots.shoulderR) },
    uNeck: { value: new THREE.Vector3(...pivots.neck) },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 });
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        [
          '#include <common>',
          'attribute float aRegion;',
          'attribute float aPart;',
          'attribute vec3 aTop;',
          'attribute vec3 aBottom;',
          'attribute vec3 aSkin;',
          'attribute vec2 aAnim;',
          'uniform float uTime, uJump, uBang, uArmGate, uSurge, uInvScale;',
          'uniform vec3 uHair, uShL, uShR, uNeck;',
          'varying vec3 vCrowdCol;',
          'mat3 crowdRotX(float a) { float c = cos(a); float s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }',
        ].join('\n'),
      )
      .replace(
        '#include <beginnormal_vertex>',
        [
          '#include <beginnormal_vertex>',
          'float crowdPh = aAnim.x;',
          'mat3 crowdRot = mat3(1.0);',
          'vec3 crowdPivot = vec3(0.0);',
          'if (aPart > 2.5) {',
          '  crowdRot = crowdRotX(sin(uTime * 9.4 + crowdPh) * uBang * 0.45);',
          '  crowdPivot = uNeck;',
          '} else if (aPart > 0.5) {',
          '  bool isR = aPart > 1.5;',
          '  if (aAnim.y > 1.5 || (aAnim.y > 0.5 && isR)) {',
          '    crowdRot = crowdRotX(uArmGate * (-2.2 - abs(sin(uTime * 5.2 + crowdPh)) * 0.45));',
          '    crowdPivot = isR ? uShR : uShL;',
          '  }',
          '}',
          'objectNormal = crowdRot * objectNormal;',
          'vCrowdCol = aRegion < 0.5 ? aSkin : aRegion < 1.5 ? aTop : aRegion < 2.5 ? aBottom : uHair;',
        ].join('\n'),
      )
      .replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          'transformed = crowdRot * (transformed - crowdPivot) + crowdPivot;',
          'transformed.y += max(0.0, sin(uTime * 6.2 + crowdPh * 0.7)) * uJump * uInvScale;',
          // instances face −z (yaw ≈ π): object −z is world +z, so a negative surge moves toward the stage
          'transformed.z -= uSurge * uInvScale;',
        ].join('\n'),
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCrowdCol;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCrowdCol;');
  };
  mat.customProgramCacheKey = () => `crowd-silhouette-${lod}`;
  return mat;
}
