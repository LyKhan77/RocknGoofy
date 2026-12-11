import * as THREE from 'three';

/**
 * Palm targets for the player's hands: FretSocket rides the neck (userData.range = [nutY, bodyY]),
 * StrumSocket floats over the pickups. Both sit in the instrument's unscaled local space.
 */
export function addGripSockets(root: THREE.Object3D, nutY: number, bodyY: number, pickupY: number): void {
  const fret = new THREE.Object3D();
  fret.name = 'FretSocket';
  fret.userData.range = [nutY, bodyY];
  fret.position.set(0, nutY + (bodyY - nutY) * 0.45, -0.02);
  const strum = new THREE.Object3D();
  strum.name = 'StrumSocket';
  strum.position.set(0, pickupY, 0.06);
  root.add(fret, strum);
}

/** Slide the fret-hand socket along the neck: 0 = by the nut, 1 = where the neck meets the body. */
export function setFretPos(instrument: THREE.Object3D, u: number): void {
  const fret = instrument.getObjectByName('FretSocket');
  const range = fret?.userData.range as [number, number] | undefined;
  if (!fret || !range) return;
  fret.position.y = range[0] + (range[1] - range[0]) * Math.max(0, Math.min(1, u));
}
