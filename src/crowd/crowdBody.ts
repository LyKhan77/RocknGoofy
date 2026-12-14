import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BODY_FRAMES } from '../characters/body/bodyFrame';
import { bodyRings, HAND_CENTER, HEAD_Y_FRAC, SHOULDER_Y_FRAC } from '../characters/body/bodyMesh';
import { loftGeometry, type LoftRing } from '../characters/body/loft';
import type { BodyType } from '../characters/characterSpec';

export type CrowdLod = 'near' | 'far';
export const CROWD_TRI_BUDGET: Record<CrowdLod, number> = { near: 300, far: 60 };
export const CROWD_REGION = { skin: 0, top: 1, bottom: 2, hair: 3 } as const;
export const CROWD_PART = { body: 0, armL: 1, armR: 2, head: 3 } as const;

type Region = (typeof CROWD_REGION)[keyof typeof CROWD_REGION];
type PartId = (typeof CROWD_PART)[keyof typeof CROWD_PART];

interface Piece {
  geo: THREE.BufferGeometry;
  region: Region;
  part: PartId;
}

const pick = (rings: readonly LoftRing[], idx: readonly number[], dy = 0): LoftRing[] =>
  idx.map((i) => ({ ...rings[i], y: rings[i].y + dy }));

/** Non-indexed, uv-free copy moved by (x, y, z) and tagged with its region and animation part. */
function piece(geo: THREE.BufferGeometry, x: number, y: number, z: number, region: Region, part: PartId): Piece {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).translate(x, y, z);
  g.deleteAttribute('uv');
  return { geo: g, region, part };
}

function assemble(pieces: readonly Piece[]): THREE.BufferGeometry {
  for (const p of pieces) {
    const n = p.geo.getAttribute('position').count;
    p.geo.setAttribute('aRegion', new THREE.Float32BufferAttribute(new Float32Array(n).fill(p.region), 1));
    p.geo.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(p.part), 1));
  }
  const out = mergeGeometries(pieces.map((p) => p.geo));
  if (!out) throw new Error('crowdBody: merge failed');
  return out;
}

/**
 * Low-poly audience silhouette in the band's proportions (BODY_FRAMES): rest pose with arms down,
 * feet on y = 0, facing +Z. Pivot placement mirrors src/characters/builder.ts.
 */
export function buildCrowdBody(type: BodyType, lod: CrowdLod): THREE.BufferGeometry {
  const f = BODY_FRAMES[type];
  const rings = bodyRings(f, f.hipY);
  const torsoY = f.hipY + 0.08;
  const headY = torsoY + f.neckY * HEAD_Y_FRAC;
  const headR = 0.25 * 1.06 * f.headScale;
  const headCy = headY + 0.23 * f.headScale;
  const hipX = f.hips[0] * 0.56;
  const kneeY = f.hipY - 0.04 - f.thighLen;
  const ankleY = kneeY - f.shinLen - 0.04;
  const shoulderY = torsoY + f.torsoLen * SHOULDER_Y_FRAC;
  const { skin, top, bottom, hair } = CROWD_REGION;
  const { body, armL, armR, head } = CROWD_PART;
  const pieces: Piece[] = [];

  if (lod === 'far') {
    const trunk: LoftRing[] = [
      rings.pelvis[0],
      ...pick(rings.torso, [2, 5, 7], torsoY),
    ];
    pieces.push(piece(loftGeometry(trunk, 4), 0, 0, 0, top, body));
    for (const sx of [-1, 1]) {
      const legH = f.hipY - 0.1;
      pieces.push(piece(new THREE.CylinderGeometry(f.legR * 0.9, f.legR * 0.7, legH, 4, 1, true), sx * hipX, legH / 2, 0, bottom, body));
    }
    // round head read as hair from behind (menu / wide / crane look at the crowd's backs); an octahedron read as a pointed hat
    pieces.push(piece(new THREE.SphereGeometry(headR, 4, 3), 0, headCy, 0, hair, body));
    const g = assemble(pieces);
    // seat the open-ended leg prisms exactly on y = 0
    g.computeBoundingBox();
    g.translate(0, -g.boundingBox!.min.y, 0);
    return g;
  }

  pieces.push(piece(loftGeometry(pick(rings.pelvis, [0, 2, 3]), 5), 0, 0, 0, bottom, body));
  pieces.push(piece(loftGeometry(pick(rings.torso, [0, 2, 4, 5, 6, 7], torsoY), 5), 0, 0, 0, top, body));
  pieces.push(piece(loftGeometry(pick(rings.torso, [7, 8], torsoY), 5), 0, 0, 0, skin, body));

  for (const sx of [-1, 1]) {
    const part = sx < 0 ? armR : armL;
    const shX = sx * f.shoulderHalfW;
    const elbowY = shoulderY - f.upperArmLen;
    pieces.push(piece(loftGeometry(pick(rings.upperArm, [1, 4]), 4), shX, shoulderY, 0, top, part));
    pieces.push(piece(loftGeometry(pick(rings.foreArm, [1, 3]), 4), shX, elbowY, 0, skin, part));
    pieces.push(piece(new THREE.OctahedronGeometry(0.075), shX, elbowY - HAND_CENTER, 0, skin, part));

    pieces.push(piece(loftGeometry(pick(rings.thigh, [0, 3]), 4), sx * hipX, f.hipY - 0.04, 0, bottom, body));
    pieces.push(piece(loftGeometry(pick(rings.shin, [1, 4]), 4), sx * hipX, kneeY, 0, bottom, body));
    pieces.push(piece(new THREE.BoxGeometry(f.legR * 1.1, 0.09, 0.28), sx * hipX, Math.max(0.045, ankleY - 0.045), 0.06, bottom, body));
  }

  pieces.push(piece(new THREE.SphereGeometry(headR, 6, 4), 0, headCy, 0, skin, head));
  const cap = new THREE.SphereGeometry(headR * 1.06, 6, 2, 0, Math.PI * 2, 0, Math.PI * 0.5);
  pieces.push(piece(cap, 0, headCy + 0.01, -0.02, hair, head));

  const g = assemble(pieces);
  g.computeBoundingBox();
  const dy = -g.boundingBox!.min.y;
  g.translate(0, dy, 0);
  g.userData.pivots = {
    shoulderR: [-f.shoulderHalfW, shoulderY + dy, 0],
    shoulderL: [f.shoulderHalfW, shoulderY + dy, 0],
    neck: [0, torsoY + f.neckY + dy, 0],
  };
  return g;
}
