import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/core/store';
import { Director, MENU_SHOT } from '../../src/render/director';

describe('director menu shot', () => {
  it('holds the fixed menu shot while the phase is menu', () => {
    const director = new Director();
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 400);
    const store = { phase: 'menu', reduceShake: false, strobe: 0, bassLevel: 0 } as unknown as GameState;
    director.update(0.016, cam, store);
    director.update(0.016, cam, store);
    const pos = cam.position.toArray();
    MENU_SHOT.pos.forEach((v, i) => expect(pos[i]).toBeCloseTo(v, 5));
    expect(cam.fov).toBe(MENU_SHOT.fov);
  });
});
