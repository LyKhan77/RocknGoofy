import * as THREE from 'three';
import type { ArmJoint } from './builder';

const _t = new THREE.Vector3();
const _p = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _bulge = new THREE.Vector3();
const _localN = new THREE.Vector3();
const _localB = new THREE.Vector3();
const _worldB = new THREE.Vector3();
const _mLocal = new THREE.Matrix4();
const _mWorld = new THREE.Matrix4();

/**
 * Analytic two-bone arm IK on the pivot rig (shoulder group -> elbow group -> palm marker).
 * Rest pose: the arm hangs along -Y of the shoulder; the elbow hinges on its local X and folds the
 * forearm toward +Z. `target` and `pole` are world space; the elbow bulges toward `pole`.
 * Out-of-reach targets get a straight arm pointing at them.
 */
export function solveArmIK(arm: ArmJoint, target: THREE.Vector3, pole: THREE.Vector3, upperLen: number, handLen: number): void {
  const parent = arm.sh.parent;
  if (!parent) return;
  parent.updateWorldMatrix(true, false);
  const s = arm.sh.position;
  parent.worldToLocal(_t.copy(target)).sub(s);
  parent.worldToLocal(_p.copy(pole)).sub(s);

  const d = Math.min(Math.max(_t.length(), 1e-4), upperLen + handLen - 1e-6);
  const cosA = (upperLen * upperLen + handLen * handLen - d * d) / (2 * upperLen * handLen);
  const bend = -(Math.PI - Math.acos(Math.max(-1, Math.min(1, cosA))));
  arm.el.rotation.set(bend, 0, 0);

  // Hand and elbow bulge in shoulder-local space for that bend
  _hand.set(0, -upperLen - handLen * Math.cos(bend), -handLen * Math.sin(bend)).normalize();
  _bulge.set(0, -upperLen, 0);
  _localN.copy(_bulge).addScaledVector(_hand, -_bulge.dot(_hand));
  if (_localN.lengthSq() < 1e-10) _localN.set(0, 0, -1).addScaledVector(_hand, -_hand.z);
  _localN.normalize();
  _localB.crossVectors(_hand, _localN);

  // Same frame in the parent's space: axis to target, elbow toward the pole
  _dir.copy(_t).normalize();
  _perp.copy(_p).addScaledVector(_dir, -_p.dot(_dir));
  if (_perp.lengthSq() < 1e-10) _perp.set(0, 0, 1).addScaledVector(_dir, -_dir.z);
  if (_perp.lengthSq() < 1e-10) _perp.set(1, 0, 0).addScaledVector(_dir, -_dir.x);
  _perp.normalize();
  _worldB.crossVectors(_dir, _perp);

  _mLocal.makeBasis(_hand, _localN, _localB);
  _mWorld.makeBasis(_dir, _perp, _worldB);
  _mWorld.multiply(_mLocal.transpose());
  arm.sh.quaternion.setFromRotationMatrix(_mWorld);
  arm.sh.updateMatrixWorld(true);
}

const _r = new THREE.Vector3();

/** Put a shoulder back where the builder placed it (undo a previous reach shift before an FK pose). */
export function restShoulder(arm: ArmJoint): void {
  const rest = arm.sh.userData.rest as THREE.Vector3 | undefined;
  if (rest) arm.sh.position.copy(rest);
}

/**
 * IK an arm onto a world target. When the target is past 95% of the arm's reach the shoulder pivot
 * slides (clavicle protraction, horizontal only, at most `maxShift`) toward it first, so wide or heavy
 * bodies still reach a constant-size instrument.
 */
export function reachFor(arm: ArmJoint, target: THREE.Vector3, pole: THREE.Vector3, maxShift = 0.18): void {
  const hand = arm.el.getObjectByName('Hand');
  const parent = arm.sh.parent;
  if (!hand || !parent) return;
  const upper = arm.el.position.length();
  const handLen = hand.position.length();
  let rest = arm.sh.userData.rest as THREE.Vector3 | undefined;
  if (!rest) arm.sh.userData.rest = rest = arm.sh.position.clone();
  arm.sh.position.copy(rest);
  parent.updateWorldMatrix(true, false);
  const toTarget = parent.worldToLocal(_r.copy(target)).sub(rest);
  const reach = (upper + handLen) * 0.95;
  const d = toTarget.length();
  if (d > reach) {
    toTarget.y = 0;
    if (toTarget.lengthSq() > 1e-8) arm.sh.position.addScaledVector(toTarget.normalize(), Math.min(d - reach, maxShift));
  }
  solveArmIK(arm, target, pole, upper, handLen);
}
