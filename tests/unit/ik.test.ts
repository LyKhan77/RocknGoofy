import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { solveArmIK } from '../../src/characters/ik';
import { createRng } from '../../src/core/rng';

function makeArm() {
  const torso = new THREE.Group();
  torso.position.set(0.3, 1.5, -0.2);
  torso.rotation.set(0.2, 0.4, -0.1);
  const sh = new THREE.Group();
  sh.position.set(-0.3, 0.6, 0);
  torso.add(sh);
  const el = new THREE.Group();
  el.position.set(0, -0.42, 0);
  sh.add(el);
  const hand = new THREE.Object3D();
  hand.position.set(0, -0.42, 0);
  el.add(hand);
  torso.updateMatrixWorld(true);
  return { arm: { sh, el }, hand };
}
const wp = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false);
  return o.getWorldPosition(new THREE.Vector3());
};

describe('solveArmIK', () => {
  it('puts the hand on any reachable target', () => {
    const rng = createRng(7);
    for (let i = 0; i < 50; i++) {
      const { arm, hand } = makeArm();
      const s = wp(arm.sh);
      const dir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
      const target = s.clone().addScaledVector(dir, 0.2 + rng() * 0.6);
      solveArmIK(arm, target, s.clone().add(new THREE.Vector3(0, -1, -1)), 0.42, 0.42);
      expect(wp(hand).distanceTo(target)).toBeLessThan(1e-3);
    }
  });

  it('points a straight arm at an unreachable target', () => {
    const { arm, hand } = makeArm();
    const s = wp(arm.sh);
    solveArmIK(arm, s.clone().add(new THREE.Vector3(2, 0, 0)), s.clone().add(new THREE.Vector3(0, -1, 0)), 0.42, 0.42);
    const h = wp(hand);
    expect(h.distanceTo(s)).toBeCloseTo(0.84, 3);
    expect(h.clone().sub(s).normalize().x).toBeGreaterThan(0.999);
  });

  it('bends the elbow toward the pole', () => {
    const { arm, hand } = makeArm();
    const s = wp(arm.sh);
    const target = s.clone().add(new THREE.Vector3(0.5, 0, 0));
    solveArmIK(arm, target, s.clone().add(new THREE.Vector3(0.25, 0, 1)), 0.42, 0.42);
    expect(wp(arm.el).z - s.z).toBeGreaterThan(0.1);
    expect(wp(hand).distanceTo(target)).toBeLessThan(1e-3);
  });
});
