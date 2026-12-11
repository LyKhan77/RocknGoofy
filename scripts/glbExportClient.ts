import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildCharacterRig } from '../src/characters/builder';
import { BODY_TYPES, BOTTOM_IDS, cloneCharacterSpec, DEFAULT_KIKI_SPEC, SHOE_IDS, TOP_IDS, type CharacterSpec } from '../src/characters/characterSpec';
import { buildStandaloneBassMesh } from '../src/instruments/bassBuilder';
import { buildStandaloneDrumKitMesh } from '../src/instruments/drumKitBuilder';
import { buildStandaloneGuitarMesh } from '../src/instruments/guitarBuilder';
import { DEFAULT_GUITAR_SPEC } from '../src/instruments/guitarSpec';
import { buildMicStandMesh } from '../src/instruments/micBuilder';
import { buildAmpHudModel } from '../src/render/ampHud3d';
import { createStageEnvironment } from '../src/render/stageEnv';

export interface ExportedAsset {
  name: string;
  base64: string;
}

export async function runGlbExport(renderSheet: boolean): Promise<{
  out: ExportedAsset[];
  sheetDataUrl: string | null;
}> {
  const assets: { name: string; build: () => THREE.Group }[] = [
    {
      name: 'guitar-double-cut',
      build: () =>
        buildStandaloneGuitarMesh({
          schemaVersion: 1,
          body: 'double-cut',
          finish: { kind: 'solid', primary: 2, secondary: 3 },
          hardware: 'chrome',
          pickguard: 'white',
          strapColor: 0,
        }),
    },
    {
      name: 'guitar-single-cut',
      build: () =>
        buildStandaloneGuitarMesh({
          schemaVersion: 1,
          body: 'single-cut',
          finish: { kind: 'burst', primary: 1, secondary: 3 },
          hardware: 'gold',
          pickguard: 'white',
          strapColor: 0,
        }),
    },
    {
      name: 'guitar-v-body',
      build: () =>
        buildStandaloneGuitarMesh({
          schemaVersion: 1,
          body: 'v-body',
          finish: { kind: 'solid', primary: 0, secondary: 3 },
          hardware: 'chrome',
          pickguard: 'black',
          strapColor: 0,
        }),
    },
    {
      name: 'guitar-zap',
      build: () =>
        buildStandaloneGuitarMesh({
          schemaVersion: 1,
          body: 'zap',
          finish: { kind: 'solid', primary: 3, secondary: 4 },
          hardware: 'chrome',
          pickguard: 'black',
          strapColor: 4,
        }),
    },
    {
      name: 'bass-guitar',
      build: () =>
        buildStandaloneBassMesh({
          schemaVersion: 1,
          body: 'double-cut',
          finish: { kind: 'solid', primary: 4, secondary: 1 },
          hardware: 'chrome',
          pickguard: 'black',
          strapColor: 5,
        }),
    },
    {
      name: 'drum-kit',
      build: () => buildStandaloneDrumKitMesh(),
    },
    {
      name: 'mic-stand',
      build: () => buildMicStandMesh({ capsuleY: 2.38 }).stand,
    },
    {
      name: 'character-kiki',
      build: () => buildCharacterRig(DEFAULT_KIKI_SPEC, { attachInstrument: true, guitar: DEFAULT_GUITAR_SPEC }).root,
    },
    ...BODY_TYPES.map((body) => ({
      name: `character-${body}`,
      build: () => buildCharacterRig({ ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body }, { attachInstrument: true, guitar: DEFAULT_GUITAR_SPEC }).root,
    })),
    ...(['top', 'bottom', 'shoes'] as const).map((segment) => ({
      name: `outfit-sheet-${segment === 'shoes' ? 'feet' : segment}`,
      build: () => {
        const ids = segment === 'top' ? TOP_IDS : segment === 'bottom' ? BOTTOM_IDS : SHOE_IDS;
        const sheet = new THREE.Group();
        ids.forEach((id, i) => {
          const spec = { ...cloneCharacterSpec(DEFAULT_KIKI_SPEC), body: 'regular', [segment]: { id, color: 0, accent: 2 } } as CharacterSpec;
          const rig = buildCharacterRig(spec).root;
          rig.position.set((i % 5) * 1.5, -Math.floor(i / 5) * 3, 0);
          sheet.add(rig);
        });
        return sheet;
      },
    })),
    {
      name: 'amp-dial-3d',
      build: () => buildAmpHudModel().root,
    },
  ];

  const exporter = new GLTFExporter();
  const out: ExportedAsset[] = [];

  let sheetDataUrl: string | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let envTex: THREE.Texture | null = null;
  let sheetCanvas: HTMLCanvasElement | null = null;
  let sheetCtx: CanvasRenderingContext2D | null = null;

  if (renderSheet) {
    THREE.ColorManagement.enabled = true;
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(400, 400);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    envTex = createStageEnvironment(renderer);

    sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = 1600;
    sheetCanvas.height = Math.ceil(assets.length / 4) * 400;
    sheetCtx = sheetCanvas.getContext('2d')!;
    sheetCtx.fillStyle = '#14161e';
    sheetCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);
  }

  for (let idx = 0; idx < assets.length; idx++) {
    const a = assets[idx];
    const obj = a.build();
    obj.updateMatrixWorld(true);

    const ab = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(obj, (res) => resolve(res as ArrayBuffer), reject, { binary: true });
    });

    const bytes = new Uint8Array(ab);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    out.push({ name: a.name, base64: btoa(bin) });

    if (renderSheet && renderer && sheetCtx) {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x181a24);
      scene.environment = envTex;
      scene.environmentIntensity = 1.15;

      const key = new THREE.DirectionalLight(0xfff4e8, 2.5);
      key.position.set(3, 5, 4);
      const rimL = new THREE.DirectionalLight(0xff2e93, 1.4);
      rimL.position.set(-4, 2, -3);
      const rimR = new THREE.DirectionalLight(0x19e3ff, 1.4);
      rimR.position.set(4, 2, -2);
      const amb = new THREE.AmbientLight(0x8fa4c8, 0.45);
      scene.add(key, rimL, rimR, amb);

      const bb = new THREE.Box3().setFromObject(obj);
      const center = bb.getCenter(new THREE.Vector3());
      const size = bb.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      obj.position.sub(center);
      obj.rotation.y += a.name === 'drum-kit' ? 0.38 : -0.30;
      scene.add(obj);

      const cam = new THREE.PerspectiveCamera(34, 1, 0.05, 50);
      const dist = maxDim * 1.95;
      cam.position.set(0, maxDim * (a.name === 'drum-kit' ? 0.42 : 0.08), dist);
      cam.lookAt(0, 0, 0);
      renderer.render(scene, cam);

      const col = idx % 4;
      const row = Math.floor(idx / 4);
      sheetCtx.drawImage(renderer.domElement, col * 400, row * 400);
      sheetCtx.fillStyle = 'rgba(0,0,0,0.68)';
      sheetCtx.fillRect(col * 400 + 8, row * 400 + 362, 240, 30);
      sheetCtx.fillStyle = '#ffe600';
      sheetCtx.font = 'bold 18px sans-serif';
      sheetCtx.fillText(a.name + '.glb', col * 400 + 16, row * 400 + 383);
    }
  }

  if (renderSheet && sheetCanvas) {
    sheetDataUrl = sheetCanvas.toDataURL('image/png');
  }
  if (renderer) renderer.dispose();
  return { out, sheetDataUrl };
}
