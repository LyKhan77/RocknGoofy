import * as THREE from 'three';
import { C_BONE } from '../core/config';
import type { GameState } from '../core/store';
import { mergeParts, type MergePart } from '../render/utils';

interface ArmRig {
  sh: THREE.Group;
  el: THREE.Group;
}

interface PerformerRig {
  g: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: [ArmRig, ArmRig];
  speed: number;
  baseY: number;
}

interface BandMaterials {
  skin: THREE.MeshStandardMaterial[];
  hair: THREE.MeshStandardMaterial;
  jeans: THREE.MeshStandardMaterial;
  boot: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  shell: THREE.MeshStandardMaterial;
  drumHead: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
}

export class BandRig {
  private readonly mats: BandMaterials;
  private readonly singer: PerformerRig;
  private readonly gtr: PerformerRig;
  private readonly bassist: PerformerRig;
  private readonly drummer: PerformerRig;
  private readonly cymbals: THREE.Mesh[] = [];
  private kitGroup: THREE.Group | null = null;
  private readonly spot: THREE.SpotLight;
  private readonly wash: THREE.SpotLight;

  constructor(scene: THREE.Scene) {
    this.mats = {
      skin: [0x231710, 0x1b110a, 0x140c07, 0x2a1d14].map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.02 }),
      ),
      hair: new THREE.MeshStandardMaterial({ color: 0x030202, roughness: 0.9 }),
      jeans: new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.94 }),
      boot: new THREE.MeshStandardMaterial({ color: 0x020305, roughness: 0.6, metalness: 0.2 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.2, metalness: 0.95 }),
      shell: new THREE.MeshStandardMaterial({ color: 0x070203, roughness: 0.32, metalness: 0.6 }),
      drumHead: new THREE.MeshStandardMaterial({ color: 0x2a2823, roughness: 0.62 }),
      brass: new THREE.MeshStandardMaterial({ color: 0x35280c, roughness: 0.28, metalness: 0.92 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x020305, roughness: 0.72, metalness: 0.25 }),
    };

    const DECK = -2.2;
    const RISER = -0.4;

    this.singer = this.figure({ skin: 0, shirt: 0x0c0406, longHair: true });
    this.singer.g.position.set(0.3, DECK, -21.5);
    this.singer.g.rotation.y = 0.04;
    this.micStand(scene, -0.05, DECK, -20.95);

    this.gtr = this.figure({ skin: 1, shirt: 0x040609, longHair: true });
    this.gtr.g.position.set(-9, DECK, -25);
    this.gtr.g.rotation.y = 0.32;
    this.guitar(this.gtr.torso, { color: 0x8a0d00, bass: false });
    this.gtr.speed = 3.1;

    this.bassist = this.figure({ skin: 2, shirt: 0x060503, longHair: false, vest: true });
    this.bassist.g.position.set(9, DECK, -25);
    this.bassist.g.rotation.y = -0.32;
    this.guitar(this.bassist.torso, { color: 0x16303f, bass: true });
    this.bassist.speed = 2.2;

    this.drummer = this.figure({ skin: 3, shirt: 0x080304, longHair: true, seated: true });
    this.drummer.g.position.set(0, RISER, -38.4);
    this.kit(scene, 0, RISER, -37.2);

    for (const m of [this.singer, this.gtr, this.bassist, this.drummer]) {
      scene.add(m.g);
      m.baseY = m.g.position.y;
    }

    this.spot = new THREE.SpotLight(C_BONE, 1.1, 60, 0.30, 0.7, 1.3);
    this.spot.position.set(0, 15, -14);
    scene.add(this.spot, this.spot.target);
    this.spot.target.position.set(0, -1, -26);

    this.wash = new THREE.SpotLight(0xffd9a8, 0.20, 70, 0.58, 0.85, 1.2);
    this.wash.position.set(0, 9, -6);
    this.wash.target.position.set(0, -1.5, -30);
    scene.add(this.wash, this.wash.target);
  }

  private piece(
    list: MergePart[],
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    const P = new THREE.Vector3(x, y, z);
    const Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
    const S = new THREE.Vector3(sx, sy, sz);
    list.push({ geo, matrix: new THREE.Matrix4().compose(P, Q, S) });
  }

  private bake(parent: THREE.Object3D, parts: MergePart[], mat: THREE.Material): void {
    if (!parts.length) return;
    parent.add(new THREE.Mesh(mergeParts(parts), mat));
  }

  private add(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): void {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
  }

  private figure(cfg: {
    skin: number;
    shirt: number;
    longHair: boolean;
    vest?: boolean;
    seated?: boolean;
  }): PerformerRig {
    const M = this.mats;
    const g = new THREE.Group();
    const skin = M.skin[cfg.skin];
    const shirt = new THREE.MeshStandardMaterial({ color: cfg.shirt, roughness: 0.86, metalness: 0.06 });

    const jeans: MergePart[] = [];
    const boots: MergePart[] = [];
    const chrome: MergePart[] = [];
    const dark: MergePart[] = [];
    if (cfg.seated) {
      this.piece(dark, new THREE.CylinderGeometry(0.34, 0.30, 0.14, 12), 0, 0.90, 0);
      this.piece(chrome, new THREE.CylinderGeometry(0.05, 0.05, 0.90, 8), 0, 0.45, 0);
      for (const sx of [-1, 1]) {
        this.piece(jeans, new THREE.BoxGeometry(0.26, 0.24, 0.72), sx * 0.20, 0.86, 0.34);
        this.piece(jeans, new THREE.CylinderGeometry(0.13, 0.11, 0.72, 8), sx * 0.20, 0.40, 0.66);
        this.piece(boots, new THREE.BoxGeometry(0.30, 0.20, 0.56), sx * 0.20, 0.10, 0.82);
      }
    } else {
      for (const sx of [-1, 1]) {
        this.piece(jeans, new THREE.CylinderGeometry(0.155, 0.125, 0.96, 8), sx * 0.19, 0.66, 0);
        this.piece(boots, new THREE.BoxGeometry(0.30, 0.22, 0.62), sx * 0.19, 0.11, 0.07);
      }
    }
    const hipY = cfg.seated ? 1.04 : 1.20;
    this.piece(jeans, new THREE.BoxGeometry(0.60, 0.30, 0.36), 0, hipY, cfg.seated ? 0.04 : 0);
    this.bake(g, jeans, M.jeans);
    this.bake(g, boots, M.boot);
    this.bake(g, chrome, M.chrome);
    this.bake(g, dark, M.dark);

    const torso = new THREE.Group();
    torso.position.set(0, hipY + 0.10, 0);
    g.add(torso);
    const top: MergePart[] = [];
    this.piece(top, new THREE.BoxGeometry(0.72, 0.76, 0.40), 0, 0.36, 0);
    this.piece(top, new THREE.BoxGeometry(0.88, 0.22, 0.42), 0, 0.70, 0);
    this.bake(torso, top, shirt);
    if (cfg.vest) this.add(torso, new THREE.BoxGeometry(0.78, 0.66, 0.46), M.boot, 0, 0.34, 0);
    this.add(torso, new THREE.CylinderGeometry(0.09, 0.10, 0.16, 8), skin, 0, 0.86, 0);

    const head = new THREE.Group();
    head.position.set(0, 0.92, 0);
    torso.add(head);
    const face: MergePart[] = [];
    const hair: MergePart[] = [];
    this.piece(face, new THREE.SphereGeometry(0.20, 12, 10), 0, 0.19, 0.01, 0, 0, 0, 1, 1.14, 1.06);
    this.piece(
      hair,
      new THREE.SphereGeometry(0.225, 12, 10, 0, Math.PI * 2, 0, 1.9),
      0,
      0.20,
      -0.01,
      0,
      0,
      0,
      1,
      1.08,
      1.06,
    );
    if (cfg.longHair) this.piece(hair, new THREE.BoxGeometry(0.36, 0.54, 0.16), 0, 0.02, -0.18);
    this.bake(head, face, skin);
    this.bake(head, hair, M.hair);

    const arms: ArmRig[] = [];
    for (const sx of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(sx * 0.45, 0.66, 0);
      torso.add(sh);
      this.add(sh, new THREE.CylinderGeometry(0.10, 0.088, 0.44, 8), shirt, 0, -0.22, 0);
      const el = new THREE.Group();
      el.position.set(0, -0.44, 0);
      sh.add(el);
      const fore: MergePart[] = [];
      this.piece(fore, new THREE.CylinderGeometry(0.082, 0.072, 0.42, 8), 0, -0.21, 0);
      this.piece(fore, new THREE.SphereGeometry(0.095, 8, 6), 0, -0.44, 0);
      this.bake(el, fore, skin);
      arms.push({ sh, el });
    }
    return { g, torso, head, arms: [arms[0], arms[1]], speed: 2.6, baseY: 0 };
  }

  private guitar(torso: THREE.Group, cfg: { color: number; bass: boolean }): void {
    const M = this.mats;
    const body = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.22, metalness: 0.55 });
    const grp = new THREE.Group();
    grp.position.set(0.02, 0.24, 0.30);
    grp.rotation.set(0.16, -0.16, cfg.bass ? 0.46 : 0.38);
    torso.add(grp);

    const disc = new THREE.CylinderGeometry(1, 1, 0.10, 14);
    const shell: MergePart[] = [];
    const neck: MergePart[] = [];
    this.piece(shell, disc, 0, -0.14, 0, Math.PI / 2, 0, 0, 0.30, 1, 0.30);
    this.piece(shell, disc, 0, 0.16, 0, Math.PI / 2, 0, 0, 0.24, 1, 0.24);
    this.piece(shell, new THREE.BoxGeometry(0.44, 0.34, 0.10), 0, 0.01, 0);
    this.piece(neck, new THREE.BoxGeometry(0.085, cfg.bass ? 1.22 : 1.02, 0.06), 0, cfg.bass ? 0.88 : 0.78, 0.02);
    this.piece(neck, new THREE.BoxGeometry(0.16, 0.24, 0.05), 0, cfg.bass ? 1.58 : 1.38, 0.02);
    this.bake(grp, shell, body);
    this.bake(grp, neck, M.dark);
    this.add(grp, new THREE.BoxGeometry(0.28, 0.06, 0.13), M.chrome, 0, -0.02, 0.05);
  }

  private micStand(scene: THREE.Scene, x: number, y: number, z: number): void {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ch: MergePart[] = [];
    const dk: MergePart[] = [];
    this.piece(dk, new THREE.CylinderGeometry(0.22, 0.26, 0.05, 12), 0, 0.03, 0);
    this.piece(ch, new THREE.CylinderGeometry(0.035, 0.035, 2.24, 8), 0, 1.13, 0);
    this.piece(ch, new THREE.CylinderGeometry(0.028, 0.028, 0.34, 8), 0, 2.26, 0.12, -Math.PI / 2.6);
    this.piece(dk, new THREE.CylinderGeometry(0.05, 0.04, 0.20, 8), 0, 2.36, 0.26, -Math.PI / 2.6);
    this.piece(ch, new THREE.SphereGeometry(0.06, 8, 6), 0, 2.40, 0.34);
    this.bake(g, ch, M.chrome);
    this.bake(g, dk, M.dark);
    scene.add(g);
  }

  private kit(scene: THREE.Scene, x: number, y: number, z: number): void {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.PI;
    scene.add(g);
    this.kitGroup = g;

    const shellGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    const headGeo = new THREE.CircleGeometry(1, 16);
    const rodGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
    const shells: MergePart[] = [];
    const heads: MergePart[] = [];
    const rods: MergePart[] = [];
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const E = new THREE.Euler();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3();

    const put = (
      list: MergePart[],
      geo: THREE.BufferGeometry,
      px: number,
      py: number,
      pz: number,
      rx: number,
      ry: number,
      rz: number,
      sx: number,
      sy: number,
      sz: number,
    ): void => {
      P.set(px, py, pz);
      E.set(rx, ry, rz);
      Q.setFromEuler(E);
      S.set(sx, sy, sz);
      list.push({ geo, matrix: M4.clone().compose(P, Q, S) });
    };
    const drum = (px: number, py: number, pz: number, r: number, h: number, rx: number): void => {
      put(shells, shellGeo, px, py, pz, rx, 0, 0, r, h, r);
      const dy = (Math.cos(rx) * h) / 2;
      const dz = (-Math.sin(rx) * h) / 2;
      put(heads, headGeo, px, py + dy, pz + dz, rx - Math.PI / 2, 0, 0, r, r, r);
      put(heads, headGeo, px, py - dy, pz - dz, rx + Math.PI / 2, 0, 0, r, r, r);
    };
    const rod = (px: number, py: number, pz: number, len: number): void =>
      put(rods, rodGeo, px, py, pz, 0, 0, 0, 1, len, 1);

    drum(0, 0.62, 0.35, 0.62, 0.56, Math.PI / 2);
    drum(-0.42, 0.78, -0.10, 0.34, 0.18, 0.10);
    drum(-0.24, 1.16, -0.52, 0.28, 0.30, 0.42);
    drum(0.30, 1.18, -0.56, 0.31, 0.32, 0.42);
    drum(0.92, 0.62, -0.18, 0.40, 0.50, 0.05);
    rod(-0.42, 0.36, -0.10, 0.72);
    rod(0.92, 0.30, -0.18, 0.60);
    rod(-1.00, 0.62, -0.05, 1.24);
    rod(-1.12, 0.86, -0.72, 1.72);
    rod(1.16, 0.90, -0.70, 1.80);
    rod(1.24, 0.72, -0.10, 1.44);
    for (const px of [-0.62, 0.62]) rod(px, 0.10, 0.62, 0.20);

    g.add(new THREE.Mesh(mergeParts(shells), M.shell));
    g.add(new THREE.Mesh(mergeParts(heads), M.drumHead));
    g.add(new THREE.Mesh(mergeParts(rods), M.chrome));

    const cym = (px: number, py: number, pz: number, r: number, tilt: number): void => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 20), M.brass);
      c.position.set(px, py, pz);
      c.rotation.z = tilt;
      c.userData.tilt = tilt;
      g.add(c);
      this.cymbals.push(c);
    };
    cym(-1.00, 1.26, -0.05, 0.32, 0.06);
    cym(-1.00, 1.18, -0.05, 0.32, 0);
    cym(-1.12, 1.74, -0.72, 0.42, 0.18);
    cym(1.16, 1.82, -0.70, 0.40, -0.16);
    cym(1.24, 1.46, -0.10, 0.50, -0.10);
  }

  update(t: number, focus: THREE.Vector3, store: GameState): void {
    const mid = store.midLevel;
    const bass = store.bassLevel;
    const kick = store.kick;
    const snare = store.snare;

    for (const m of [this.gtr, this.bassist]) {
      const sp = m.speed;
      m.torso.rotation.x = 0.05 + Math.sin(t * sp) * 0.09 * (0.4 + mid);
      m.torso.rotation.y = Math.sin(t * sp * 0.4) * 0.10;
      m.head.rotation.x = Math.sin(t * sp * 2.2) * (0.16 + mid * 0.60);
      m.head.rotation.z = Math.sin(t * sp * 0.7) * 0.09;
      m.arms[1].sh.rotation.x = -0.46 + Math.sin(t * sp * 4) * (0.13 + mid * 0.22);
      m.arms[1].sh.rotation.z = -0.26;
      m.arms[1].el.rotation.x = -0.80;
      m.arms[1].el.rotation.z = -0.42;
      m.arms[0].sh.rotation.x = -0.34;
      m.arms[0].sh.rotation.z = -0.34 - Math.sin(t * 1.7) * 0.07;
      m.arms[0].el.rotation.x = -0.72;
      m.arms[0].el.rotation.z = -0.62 + Math.sin(t * 2.3) * 0.09;
      m.g.position.y = m.baseY + Math.max(0, Math.sin(t * 5.6)) * 0.05 * bass;
    }

    const s = this.singer;
    s.torso.rotation.x = 0.12 + mid * 0.22;
    s.torso.rotation.y = Math.sin(t * 1.1) * 0.22;
    s.head.rotation.x = -0.14 - mid * 0.26;
    s.arms[1].sh.rotation.x = -1.30 - mid * 0.18;
    s.arms[1].sh.rotation.z = -0.16;
    s.arms[1].el.rotation.x = -0.62;
    s.arms[1].el.rotation.z = -0.24;
    const raise = Math.min(1, store.combo / 30);
    s.arms[0].sh.rotation.x = -0.14 - raise * 2.55;
    s.arms[0].sh.rotation.z = -0.12 - raise * 0.34;
    s.arms[0].el.rotation.x = -0.30 + raise * 0.22;
    s.g.position.y = s.baseY + Math.max(0, Math.sin(t * 4.4)) * 0.07 * (0.3 + bass);

    const d = this.drummer;
    const hat = Math.max(0, Math.sin(t * 9.5));
    d.head.rotation.x = Math.sin(t * 6.8) * (0.10 + mid * 0.34);
    d.arms[0].sh.rotation.x = -1.02 - hat * 0.20;
    d.arms[0].sh.rotation.z = -0.52;
    d.arms[0].el.rotation.x = -0.86 - hat * 0.24;
    d.arms[1].sh.rotation.x = -0.98 - snare * 0.42;
    d.arms[1].sh.rotation.z = 0.44;
    d.arms[1].el.rotation.x = -0.74 - snare * 0.52;
    d.torso.rotation.x = 0.16 + snare * 0.10;

    for (let i = 0; i < this.cymbals.length; i++) {
      const c = this.cymbals[i];
      const tilt = (c.userData.tilt as number) || 0;
      c.rotation.z = tilt + Math.sin(t * 26 + i) * 0.10 * (i < 2 ? hat * 0.4 : snare);
    }
    if (this.kitGroup) this.kitGroup.position.z = -37.2 + kick * 0.04;

    const tgt = this.spot.target.position;
    tgt.x += (focus.x - tgt.x) * 0.08;
    tgt.y += (focus.y - tgt.y) * 0.08;
    tgt.z += (focus.z - tgt.z) * 0.08;
    this.spot.intensity = 0.9 + bass * 1.2;
    this.wash.intensity = 0.16 + mid * 0.24;
  }
}
