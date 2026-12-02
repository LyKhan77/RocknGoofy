import * as THREE from 'three';

/**
 * Generates a procedural Festival Concert IBL environment map via PMREMGenerator.
 * Gives PBR chrome, clearcoat guitars, amps, and steel trusses vivid twilight +
 * magenta/cyan/volt reflections with zero external HDRI file downloads.
 */
export function createStageEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x161228);

  const addPanel = (
    color: number,
    intensity: number,
    pos: [number, number, number],
    rot: [number, number, number],
    size: [number, number],
  ): void => {
    const col = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  // Overhead cool-white concert truss softbox
  addPanel(0xf4efe6, 3.2, [0, 12, 0], [Math.PI / 2, 0, 0], [18, 12]);
  // Stage-left hot magenta anime rim panel
  addPanel(0xff2e93, 4.2, [-14, 5, -4], [0, Math.PI / 2.2, 0], [16, 10]);
  // Stage-right electric cyan rim panel
  addPanel(0x19e3ff, 4.0, [14, 5, -4], [0, -Math.PI / 2.2, 0], [16, 10]);
  // Warm volt-yellow front-top spotlight strip
  addPanel(0xffe600, 2.4, [0, 9, 13], [Math.PI / 4, Math.PI, 0], [14, 4]);
  // Twilight horizon glow behind crowd
  addPanel(0x52346e, 1.8, [0, 2, -16], [0, 0, 0], [28, 8]);
  // Dark brushed steel stage floor bounce
  addPanel(0x1c2034, 1.0, [0, -8, 0], [-Math.PI / 2, 0, 0], [30, 30]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  return rt.texture;
}
