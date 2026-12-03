# DESIGN.md — Topologi Desain Visual *Rock & Goofy!!!*

Dokumen ini mendefinisikan **topologi desain visual menyeluruh** dari **Rock & Goofy!!!** — mulai dari pilar estetika, arsitektur pipeline rendering WebGL, komposisi ruang & kamera, pencahayaan PBR/IBL, kontrak geometri karakter & instrumen procedural (`img2threejs`), hingga sistem VFX, 3D AMP-TO-11 HUD, dan skalabilitas lintas tier (`Low`–`Ultra`).

---

## 1. Identitas Visual & Pilar Estetika (Visual Lock)

**Arah Visual Resmi:** **Anime / Manga Rock Festival — Hybrid Anime Cel-Shaded × Stylized Photorealistic PBR** *(terinspirasi energi panggung Hi-Fi RUSH, Guilty Gear Strive, dan Persona 5)*.

Untuk mencegah konflik gaya antara dunia 3D dan UI, setiap objek diklasifikasikan ke dalam **3 Domain Permukaan Tegas**:

| Domain Visual | Objek Cakupan | Shader / Material | Karakteristik Utama |
|---|---|---|---|
| **1. Anime Cel Domain** | Kulit, wajah & 12 gaya rambut 4 personel band, crowd Tier A (termasuk pakaian di LOD `low`) | `MeshToonMaterial` + 4-band `DataTexture` ramp + `BackSide` normal-extruded ink outline (`#0B0712`) | Bayangan bertingkat tegas, mata anime ber-iris gradasi + twin catchlights, siluet tinta hitam tajam, kontras tinggi di bawah rim light panggung |
| **2. Stylized PBR Domain** | **Pakaian & sepatu karakter (Hybrid, Fase 2, 25 item lewat `fabricKit`)**, 4 gitar lead, bass 4-senar, drum kit 5-piece, mic & stand, 3D Amp HUD, 4 prop hero Genex (`.glb`), truss & lantai panggung | `MeshPhysicalMaterial` (`clearcoat`, `metalness`, `roughness`) + procedural `PMREMGenerator` stage IBL + `PCFShadowMap` | Kilap cat lacquer/sunburst, pantulan panggung magenta/cyan pada chrome & simbal hammered brass, relief fisik nyata tanpa terlihat datar |
| **3. Thrash Neobrutalism UI Domain** | Poster Band Lineup, Menu, HUD, Gear Shop, Pause, Calibration, Credits | DOM/CSS overlay dengan token `--ink`/`--volt`/`--magenta`/`--cyan`, border tinta `3px #000`, hard offset shadow, font OFL `Anton` & `Barlow` | Tegas, keterbacaan instan di kecepatan rhythm game, sudut miring `skewX(-6deg/-7deg)`, 100% terpisah dari `three` (`src/ui/*` hanya impor `../core/*`) |

---

## 2. Topologi Pipeline Rendering & WebGL Contexts

Seluruh visual dirender melalui **1 WebGL Context utama** (`SceneHost`) dan **2 auxiliary WebGL Context ringan yang terisolasi di `src/render/`** agar modul UI tetap murni dan bundle produksi tetap ramping.

```mermaid
flowchart TD
    subgraph MainWebGL["Main WebGL Context (src/render/renderer.ts — SceneHost)"]
        direction TB
        IBL["Procedural PMREM Stage IBL<br/>(src/render/stageEnv.ts)"] --> Venue["Pass 1: venueScene + cineCam<br/>Sky, Stage, Props GLB, Band, Crowd, Lights, FX"]
        IBL --> Play["Pass 2: playScene + playCam<br/>(renderer.clearDepth() before draw)<br/>Guitar Highway, Gems, Tails, Sparks"]
        Venue --> RT["HDR RenderTarget (PostProcessor.rt)<br/>HalfFloatType + WebGL2 MSAA (Ultra 4x)"]
        Play --> RT
        RT --> Bright["Bright-Pass Soft Threshold (0.88)"]
        Bright --> Blur["Adaptive Bloom Blur<br/>Off (Low) / Half (Med) / H+V Separable (High/Ultra)"]
        RT --> Comp["Single Composite Pass (PostProcessor.comp)<br/>HDR + Bloom -> ACES Filmic -> animeGrade() -> toSRGB()"]
        Blur --> Comp
        Comp --> Screen["#webgl-canvas (Output sRGB)"]
    end

    subgraph AuxWebGL["Isolated Auxiliary WebGL Viewports (src/render/)"]
        Portrait["PortraitRenderer (src/render/portraitRenderer.ts)<br/>Offscreen 256x256 -> Manga Starburst Canvas -> Cached PNG DataURL<br/>(Band Lineup Concert Poster Avatars)"]
        Amp3D["AmpHud3D (src/render/ampHud3d.ts)<br/>Live 220x196 Transparent Canvas (#amp3dCanvas)<br/>Active ONLY during phase === 'play' (50% throttled on Low)"]
    end

    subgraph DomUI["DOM / CSS Overlay (#ui-layer, z-index: 10)"]
        HUD["HUD Readouts, Posters, Screens, Accessibility<br/>(src/ui/* — ZERO Three.js imports)"]
    end

    Portrait --> HUD
    Amp3D --> HUD
```

### Aturan Kontrak Color & Tone Mapping (`src/render/renderer.ts`, `src/render/post.ts`)
- `THREE.ColorManagement.enabled = true` aktif sejak boot untuk alur kerja linear-PBR sejati.
- `renderer.toneMapping = THREE.NoToneMapping` — **Single Tone-Mapping Ownership** berada penuh di `PostProcessor.comp` agar tidak pernah terjadi *double tone-mapping* atau *double gamma*.
- **Post-Processing Color Grade (`animeGrade`):**
  1. **ACES Filmic curve** (`a=2.51, b=0.03, c=2.43, d=0.59, e=0.14`) pada `exposure = 1.08`.
  2. **Vibrance boost `1.14×`** di sekitar luminance Rec.709.
  3. **Cool anime indigo shadow lift** (`mix(vec3(0.016, 0.012, 0.032), c, 0.965)`).
  4. **Warm highlight kiss** (`+vec3(0.012, 0.004, -0.006)` pada `luma > 0.55`).
  5. **Konversi linear → sRGB akurat** sekali di akhir shader (`toSRGB`).
- **Shadow Map:** menggunakan `THREE.PCFShadowMap` (bebas warning deprecated `PCFSoftShadowMap` di Three.js r174+).

---

## 3. Sistem Warna, Tipografi & Aksesibilitas Visual

### 3.1 Token Warna Inti (`src/ui/tokens.css` & `src/characters/characterSpec.ts`)

| Token | Hex | Peran Visual |
|---|---|---|
| `--ink` | `#0E0A14` | Latar panggung gelap, siluet, manga ink outline |
| `--ink-2` | `#1A1326` | Panel UI, bayangan arsitektur |
| `--magenta` | `#FF2E93` | Rim light stage-left, aksen headliner Kiki, zona Hot dial |
| `--volt` | `#FFE600` | Overdrive, petir, tombol CTA utama, highlight energi puncak |
| `--cyan` | `#19E3FF` | Rim light stage-right, LED aksen, zona Warm dial, fokus keyboard |
| `--paper` | `#F4EFE6` | Tipografi kontras tinggi, kertas poster konser, nut/inlay |
| `--danger` | `#FF3D2E` | Miss, zona Cold/Danger dial, Amp Blown |
| `--chrome` | `#D6E0EC` | Hardware PBR instrumen, pelat faceplate amp, teks sekunder |

### 3.2 Keterbacaan Lane & Bentuk Gem Unik (Colorblind-Safe)
Karena pemain dapat mengganti palet warna lane melalui `NeckSkin` (`Stadium Classic`, `Okabe-Ito`, `Festival Neon`), setiap lane dikunci dengan **bentuk geometri 3D unik** di [src/gameplay/highway.ts](src/gameplay/highway.ts) sekaligus glif pada keycap HUD:

| Lane | Default Key | Bentuk 3D Gem | Glif Keycap | Okabe-Ito Hex | Stadium Hex | Neon Hex |
|---|---|---|---|---|---|---|
| 0 | `D` | Disc / Cylinder | `●` | `#E69F00` | `#467599` | `#FF2E93` |
| 1 | `F` | Triangular Prism | `▲` | `#56B4E9` | `#BA1200` | `#FFE600` |
| 2 | `J` | Cube / Square | `■` | `#009E73` | `#F2F4F3` | `#19E3FF` |
| 3 | `K` | Rotating Octahedron | `◆` | `#F0E442` | `#E5A93B` | `#F4EFE6` |
| 4 | `L` | Extruded 5-Point Star | `★` | `#D55E00` | `#00D2FF` | `#FF3D2E` |

### 3.3 Tipografi & Motion
- **Display Font:** `Anton` (self-hosted `@fontsource/anton`, OFL) — uppercase, `skewX(-6deg / -7deg)`, drop shadow tinta solid.
- **Body / Telemetry Font:** `Barlow` 500/700/800 (self-hosted `@fontsource/barlow`, OFL) dengan `font-variant-numeric: tabular-nums` agar skor/combo/akurasi tidak pernah bergetar horizontal.
- **Skala Motion:** `120ms` (snappy click/hit) / `240ms` (panel transition) / `400ms` (celebration/explosion), dikendalikan penuh oleh `body.reduce-flashing`, `body.reduce-shake`, dan `prefers-reduced-motion`.

---

## 4. Topologi Spasial Panggung, Sightline & Kamera

### 4.1 Peta Koordinat Dunia (`venueScene`)

```mermaid
flowchart LR
    subgraph Backstage["Backline & Riser (z = -38.4 .. -29.5)"]
        Drums["Drummer + 5-Piece Drum Kit<br/>(0, y=-0.4, z=-38.4 / -37.2)"]
        Cases["Road Cases GLB<br/>(±9.2, -37.2) & (±17.5, -33.8)"]
        Amps["Amp Stacks GLB<br/>(±12.2, -29.5) & (±16.0, -26.5)"]
    end

    subgraph MidStage["Performance Deck (y = -2.2, z = -25.0 .. -18.0)"]
        Kiki["Kiki Voltage (Lead Guitar)<br/>(-9.0, -2.2, -25.0)"]
        Vocals["Vocalist + Mic Stand<br/>(0.3 / -0.05, -2.2, -21.5 / -20.95)"]
        Bass["Bassist (4-String Offset)<br/>(+9.0, -2.2, -25.0)"]
        Edge["Pyro Canisters & Monitor Wedges<br/>(z = -18.0 .. -18.5)"]
        Towers["PA Speaker Towers GLB<br/>(±18.5, -2.2, -22.2)"]
    end

    subgraph Pit["Audience Pit & Festival Wings (y = -6.4, z = -12.6 .. +72)"]
        TierA["Crowd Tier A (up to 60 rigs)<br/>Front Barricade (z = -12.6 .. -10.8)"]
        TierBC["Crowd Tier B (1500) + Tier C (6000)<br/>No floating phone dots"]
        Totems["Festival Totems (Shaded StandardMat)<br/>Outer Wings ONLY: |x| >= 13.5<br/>(Clean Center Sightline Corridor)"]
    end

    Backstage --> MidStage --> Pit
```

### 4.2 Topologi Proyeksi Guitar Highway (`playScene` & `playCam`)
Dirancang untuk menyeimbangkan **presisi baca not** dan **visibilitas panggung festival**:
- **Kamera Gameplay (`playCam`):** `fov = 52°`, `position = (0, 4.8, 11.2)`, `lookAt(0, 4.4, -12)` dengan subtle bass bob (mati saat `reduceShake`).
- **Transformasi Highway (`src/gameplay/highway.ts`):** `position = (0, 0.9, 2.0)`, `rotation.x = +4.5°`, panjang `L = 40`.
- **Komposisi Viewport:** Highway hanya menempati **~42–45% area bawah layar**, membuka **~55–58% bagian atas layar** secara lega untuk seluruh band, LED wall, truss, lampu sorot, speaker towers, dan pyro.
- **Horizon Alpha Fade-Out:** `CanvasTexture` gradient (`alphaMap`) melarutkan **38% ujung atas** deck fretboard, garis lane, lane beams, dan fret secara mulus ke panggung; gem melakukan smooth scale-in (`headZ` di-clamp `> -37`) dan sustain tail di-clamp `>= -36` sehingga tidak pernah ada potongan keras (*hard horizon cliff*).

### 4.3 Koreografi Kamera `Director` (`src/render/director.ts`)
- **11 Shot Preset:** `wide`, `pit`, `crowd`, `gtr`, `bass`, `drums`, `singer`, `crane`, `back`, `reverse`, `skyline` dengan shuffle-bag anti-pengulangan dan easing smoothstep.
- **Action-Synced Spotlight (`spotlightRole`):** saat combo milestone (tiap 15 not), Overdrive (`fx:pyro`), atau interval koreografi (tiap ~6.5 dtk), `BandRig` memicu aksi unik personel sekaligus mengantrekan hero camera cut ke `gtr`/`singer`/`bass`/`drums`.
- **Character Creator / Gear Framing (`setCreatorFocus`):** `cineCam` mengunci `fov = 40°` di `(-7.6, -0.45, -19.2)` menatap `(-7.5, -0.65, -25.0)` sehingga Kiki tampil penuh di sisi kiri layar sementara panel kustomisasi berada di kanan.

---

## 5. Topologi Pencahayaan, IBL & Bayangan

### 5.1 Procedural Festival Concert IBL (`src/render/stageEnv.ts`)
Dibangkitkan satu kali saat boot lewat `THREE.PMREMGenerator` (0 download HDRI eksternal) dan dipasang pada `venueScene.environment`, `playScene.environment`, serta `AmpHud3D`:
- Overhead cool-white truss softbox
- Stage-left hot magenta wash (`#FF2E93`) & stage-right electric cyan wash (`#19E3FF`)
- Front volt-yellow stage rim strip (`#FFE600`)
- Twilight indigo horizon + brushed deck bounce

### 5.2 Real-Time Lighting & Shadow Matrix (`src/venue/lights.ts`)
- **Base Fill:** `AmbientLight(0x282144, 0.75)` + `HemisphereLight(0x6D90C8, 0x181024, 0.85)`.
- **Shadow Key:** `DirectionalLight(0xFFF4E0, 1.85)` di `(8, 26, 6) → (0, -2, -28)` dengan tight shadow frustum `[-26..26, -14..20, near=4, far=72]`, `bias = -0.0004`, `normalBias = 0.05`.
  - Resolusi `PCFShadowMap` bertingkat: **Off** (Low) / **512²** (Med) / **1024²** (High) / **2048²** (Ultra).
  - `castShadow = true` pada 4 personel band + 4 prop hero GLB; `receiveShadow = true` pada lantai panggung (`roughness: 0.34, metalness: 0.74`) & drum riser.
- **Anime Stage Rims:** `rimLight` Magenta di `(-14, 7.5, -20)` + `cyanRimLight` Cyan di `(14, 7.5, -20)` berdenyut mengikuti `store.bassLevel`.
- **Atmospherics & Safety:** 6 volumetric spot cones, 3 drifting additive haze planes, blinders (High/Ultra), dan strobe yang seluruhnya dibatasi `FlashRateLimiter` (**≤ 3 kedipan/detik**, WCAG 2.3.1) serta dimatikan total oleh `reduceFlashing`.

---

## 6. Topologi Aset 3D — Instrumen PBR & Prop Panggung

Seluruh 7 alat musik dibangun procedural mengikuti metodologi **`img2threejs`** berdasarkan 7 gambar referensi Anime PBR di `refs/instruments/` (dihasilkan via MaPic MCP 0 cr), menggunakan kontur kurva `THREE.Shape` + multi-segment beveled `ExtrudeGeometry`, normalized planar UVs (`[0..1]` agar tekstur burst/sparkle/pearl/tortoise tidak melenceng), komponen bubut `LatheGeometry`, dan `MeshPhysicalMaterial` (`clearcoat: 0.85–0.95`).

| Aset Procedural | Builder Source | Fitur Geometri & Material Kunci | Hasil Ekspor `.glb` (`exports/glb/`) |
|---|---|---|---|
| **Double-Cut Lead** | [guitarBuilder.ts](src/instruments/guitarBuilder.ts) | Kontur 2 tanduk asimetris bevel 3-seg, pearloid pickguard, 2 humbucker + 12 pole-pieces, tune-o-matic + 6 saddles + stopbar, 3 knurled knobs, 22 fretwire, 6-inline tuners, 6 senar | `guitar-double-cut.glb` (`670 KB`, 11 meshes, 19.9k verts) |
| **Single-Cut Lead** | [guitarBuilder.ts](src/instruments/guitarBuilder.ts) | Carved-top tebal + cream edge binding, teardrop pickguard, gold humbuckers, 4 speed knobs, upper toggle, block inlays, headstock 3×3 | `guitar-single-cut.glb` (`1047 KB`, 12 meshes, 23.3k verts) |
| **V-Body Lead** | [guitarBuilder.ts](src/instruments/guitarBuilder.ts) | Sayap V-star tajam + beveled pinstripe accent, open-coil dual bobbins, 24 fretwire, bolt inlays, reverse spearhead headstock | `guitar-v-body.glb` (`312 KB`, 12 meshes, 9.3k verts) |
| **Zap Bolt Lead** | [guitarBuilder.ts](src/instruments/guitarBuilder.ts) | Bodi petir bergerigi ber-chamfer lebar + trim kontras, jagged pickguard, dual rail pickups, jagged bolt headstock | `guitar-zap.glb` (`314 KB`, 12 meshes, 9.4k verts) |
| **Offset 4-String Bass** | [bassBuilder.ts](src/instruments/bassBuilder.ts) | Skala panjang 4-senar, full-face anodized pickguard, 3 pickup + oversized pole-pieces, 4-saddle heavy bridge, 20 fretwire, maple paddle headstock + 4 cloverleaf tuners | `bass-guitar.glb` (`726 KB`, 10 meshes, 22.6k verts) |
| **5-Piece Rock Drum Kit** | [drumKitBuilder.ts](src/instruments/drumKitBuilder.ts) | Crimson clearcoat shells, wooden kick hoops + mic port + spurs + kick pedal, chrome counterhoops + radial tension lugs/rods, double tom mount, tripod boom stands, 5 simbal hammered B20 brass (`LatheGeometry` bell + bow) | `drum-kit.glb` (`1511 KB`, 11 meshes, 44.0k verts) |
| **Dynamic Mic & Stand** | [micBuilder.ts](src/instruments/micBuilder.ts) | Stepped cast-iron round base (`LatheGeometry`), telescoping chrome shaft + ribbed clutch, T-bar swivel boom + counterweight, mic clip, gunmetal body, spherical wire-mesh grille, helical XLR cable (`TubeGeometry`) | `mic-stand.glb` (`317 KB`, 5 meshes, 9.5k verts) |

### Prop Hero Panggung (`FESTIVAL_VENUE_SPEC`, Draco-Compressed GLB)
4 model hero di `public/assets/models/` (dibersihkan lewat QC Blender 5.2 dengan 0 non-manifold/hole, self-hosted decoder di `public/draco/`):
`amp-stack.glb` (`3,790` tris), `speaker-tower.glb` (`3,754` tris), `pyro-canister.glb` (`3,704` tris), `road-case.glb` (`3,748` tris) + 3 prop sekunder procedural (`monitor-wedge`, `confetti-cannon`, `banner-pole`).

---

## 7. Topologi Karakter Anime, Kontrak Rambut `(u, v)` & Rigging

### 7.1 Hierarki Pivot Rig (`src/characters/builder.ts`)

```mermaid
flowchart TD
    Root["root (char_role_seed)<br/>World Pos & Stage Yaw"] --> Pelvis["pelvis<br/>Jump Arc, Crouch, Power-Slide"]
    Root -.->|"drummer only"| Stool["Drum Throne (static)"]
    Pelvis --> Hips["Hips Mesh"]
    Pelvis --> LegL["legs[0].hip -> legs[0].knee<br/>Thigh, Shin, Cuff, Sneaker"]
    Pelvis --> LegR["legs[1].hip -> legs[1].knee<br/>Thigh, Shin, Cuff, Sneaker"]
    Pelvis --> Torso["torso (identity scale; dims from BodyFrame)<br/>Spine Lean & Twist"]
    Torso --> Outfit["OutfitBase (+ AnimeInkOutline) & OutfitAccent"]
    Torso --> ArmL["arms[0].sh -> arms[0].el<br/>Sleeve, Forearm, Cuff, Hand (Fret IK / Crowd Point)"]
    Torso --> ArmR["arms[1].sh -> arms[1].el<br/>Sleeve, Forearm, Cuff, Hand (Strum / Windmill / Mic)"]
    Torso --> Inst["strap anchor → instrument (constant size on every body type)"]
    Torso --> Head["head (inverse-compensated caricature scale ~1/3.5 height)"]
    Head --> Skull["HeadSphere (+ AnimeInkOutline) & Ears"]
    Head --> Face["FaceDecal (Curved Sphere Patch — Expressive Anime Eyes)"]
    Head --> Hair["Hair_style (Scalp-Bound u,v + Tapered Ribbon-Loft + Outline)"]
    Head --> Acc["Accessory (Sunglasses / Headband / Bucket Hat)"]
```

### 7.2 Kontrak Rambut Anime `img2threejs` (`src/characters/wardrobe.ts`)
- **Koordinat Scalp `(u, v)`:** setiap helai rambut ditanam ke elipsoid kepala (`center y=0.23, rx=0.258, ry=0.262, rz=0.254`) lewat `scalpPoint(u, v, standProud)` dan dibentuk menggunakan **`createTaperedLock`** (parallel-transport ribbon-loft 6-sisi menyempit ke ujung runcing tanpa *Frenet flip*).
- **Hard Face-Clearance Barrier (`enforceFaceClearance`):** secara matematis menolak setiap vertex non-jenggot memasuki kotak mata frontal (`z > 0.205, |x| < 0.22, y ∈ [0.10, 0.345]`) — diverifikasi otomatis oleh unit test di [tests/unit/characters.test.ts](tests/unit/characters.test.ts) (**0% overlap mata/wajah**).
- **12 Gaya Rambut Anime/Rock:** `spiky` (*Spiky Shonen*), `twintails` (*Twin-Tails*), `wolfcut` (*Wolf-Cut*), `pompadour` (*Pompadour*), `vkei` (*Visual-Kei*), `ponytail` (*High Ponytail*), `mohawk` (*Mohawk*), `longMetal` (*Long Metal*), `afro` (*Rock Afro*), `bob` (*Anime Bob*), `flame` (*Undercut Flame*), `baldBeard` (*Bald + Beard*).
- **Kontras Lineup Deterministik:** generator `generateBandLineup()` selalu menjamin **4 tipe badan berbeda** di antara 4 personel dari 5 tipe (`skinny`, `regular`, `heavy`, `tall`, `short`).
- **Ekspor `.glb`:** `exports/glb/character-kiki.glb` (`1054 KB`, 36 meshes, 33.4k verts).

### 7.3 Koreografi Aksi Panggung Eksplosif (`src/characters/animation.ts`)

| Personel | Idle Groove | Aksi Eksplosif Unik | Pemicu |
|---|---|---|---|
| **Kiki (Guitarist)** | Knee bounce + spine twist + fret-hand IK + strum | `kneelSolo` (Power-Slide), `windmill` (360° strum + hop), `overdrive` (Jump-Split + Guitar Lift), `flinch` (Amp-Shock Recoil) | Combo tiap 15, Overdrive `fx:pyro`, `MISS`, choreo beat |
| **Vocalist** | Mic grip + rhythmic sway + crowd raise | `micLean` (Lean-Back Scream), `crowdPoint` (Stage-Edge Lunge), `jumpKick` (Aerial Rock Kick) | Overdrive `fx:pyro`, combo milestone, choreo beat |
| **Bassist** | Heavy bass bounce + fret walk | `lowGroove` (Deep Wide-Stance Bounce), `neckSwing` (High Bass Swing) | Overdrive `fx:pyro`, combo milestone, choreo beat |
| **Drummer** | Hi-hat/snare groove + kick pedal foot | `doubleCrash` (Overhead Twin Cymbal Crash), `rapidFill` (Turbo Snare/Tom Roll + Double-Kick) | Overdrive `fx:pyro`, combo milestone, choreo beat |

---

## 8. Topologi 3D AMP-TO-11 HUD & Sistem VFX

### 8.1 Anatomi & State Machine 3D AMP-TO-11 (`src/render/ampHud3d.ts`)
Menggantikan gauge SVG 2D di sudut kiri bawah HUD dengan mini 3D Tube Guitar Amp Head + Speaker Cabinet (`exports/glb/amp-dial-3d.glb`, `195 KB`, 34 meshes):
- **Cabinet Bawah:** chassis tolex + 8 chrome corner guards + woven metallic grille + **2 speaker woofer cone 3D** (`LatheGeometry`) yang memompa secara fisik (`position.z` & scale) mengikuti `bassLevel` + `kick`.
- **Amp Head Atas:** handle kulit `TubeGeometry`, jendela kaca menampilkan **2 tabung vakum kaca membara**, faceplate aluminium dengan **knob krom fisik 3D berputar `0 → 11` (`+130° → -130°`)**, **11 segmen LED arc**, dan **pilot jewel lamp**.

| State Dial | Rentang | Reaksi 3D Amp (`AmpHud3D`) | Reaksi Stage VFX (`VenueFx`) |
|---|---|---|---|
| **Cold / Danger** | `< 3.0` | Tabung redup, jewel merah, arc 1–3 menyala | Crowd Stage 1 (`Bored`), lampu minimal |
| **Warm** | `3.0 – 6.9` | Tabung oranye hangat, jewel cyan, speaker memompa ritmis | Crowd Stage 2–3 (`Nodding` / `Jumping`) |
| **Hot** | `7.0 – 9.9` | Getaran chassis mekanis, tabung magenta-oranye, micro-sparks naik | **Rising Stage Embers** di udara panggung + Crowd Stage 4 (`Crowd-Surf`) |
| **Overdrive** | `≥ 10.0` (hysteresis keluar `< 9.0`) | **3 busur listrik 3D Volt-Yellow & Cyan** melompat di chassis + **3D shockwave ring** + tabung menyala Volt-White (`2×` multiplier) | **3-branch 3D Overdrive Lightning Bolt** + pooled flash light + pyro nozzle berkala + Crowd Stage 5 (`Stage Invasion`) |
| **Amp Blown** | `0.0` | **Kepala amp fisik mental miring terbuka** (`rotZ -0.24`), tabung/jewel padam, **kepulan asap 3D & percikan sekring oranye** | Asap & percikan sekring dari amp stacks kiri/kanan (tanpa full-screen flash) |

---

## 9. Topologi UI / UX & Batas Modul

- **Alur Layar (`src/ui/screens.ts`):**
  `Photosensitivity Warning` → `Band Lineup (4 Kartu Poster/Tiket Konser + Live 3D Avatar)` ↔ `Character Creator (12 Rambut Live)` → `Main Menu` ↔ `Gear & Picks` / `Controllers` / `Latency Calibration` / `Credits & AI Disclosure` → `Gameplay HUD` ↔ `Pause` → `Result & Picks Reward`.
- **Kartu Poster Konser Band Lineup (`src/ui/bandScreen.ts`, `src/styles/main.css`):** bingkai gig-poster miring (`±0.75°`), badge role berkode warna (`LEAD GUITAR` / `VOCALS` / `BASS` / `DRUMS`), nomor `ACT #01–#04`, potret **3D Anime Avatar `256×256` live** (ter-cache per signature spec & otomatis diperbarui saat Re-roll/Edit), grid trait `2×2` (`HAIR / BODY / GEAR / VIBE`), garis sobek stub tiket, barcode dekoratif, dan `PASS #SEED`.
- **Kontrak Batas Modul:** `src/ui/*` **dilarang** mengimpor `three`, `characters`, `instruments`, `render`, `gameplay`, `audio`, atau `profile` — seluruh komunikasi lewat `EventBus` (`src/core/eventBus.ts`) dan snapshot/callback yang diinjeksi dari `src/main.ts`.

---

## 10. Matriks Skalabilitas Kualitas & Pipeline Aset (`refs/` → `exports/glb/`)

### 10.1 Matriks 4 Tier Kualitas (`src/quality/qualityProfile.ts` + hasil QA Slice 5)

| Parameter | `Low` | `Medium` | `High` | `Ultra` |
|---|---|---|---|---|
| Target FPS / Render Scale | 30 fps (`0.60–0.67`) | 60 fps (`0.65–0.85`) | 60 fps (`0.70–1.00`) | 60 fps (`0.80–1.00`) |
| Max DPR / WebGL2 MSAA | `1.0` / `0×` | `1.25` / `0×` | `1.5` / `0×` | `2.0` / `4×` |
| Bloom Pipeline | `off` (linear→ACES→sRGB tetap aktif) | `half` (1 pass) | `full` (H+V separable) | `full` (radius `2.0`) |
| Directional `PCFShadowMap` | Off | `512 × 512` | `1024 × 1024` | `2048 × 2048` |
| IBL `environmentIntensity` | `0.55` | `0.78` | `1.05` | `1.05` |
| Crowd Pools (Tier A / B / C) | `10 / 300 / 0` (update /3f) | `25 / 700 / 1500` (update /2f) | `40 / 1200 / 4000` (every frame) | `60 / 1500 / 6000` (every frame) |
| Dynamic Lights / Blinders | `2` / Off | `4` / Off | `6` / On | `6` / On |
| 3D Amp HUD Update Cadence | 50% throttled (every 2f) | Full rate | Full rate | Full rate |
| **Hasil QA sRGB Luma** | **`0.1916`** (0 err/warn) | **`0.2077`** (0 err/warn) | **`0.2099`** (0 err/warn) | **`0.1930`** (0 err/warn) |

### 10.2 Topologi Pipeline Referensi & Ekspor Inspeksi `.glb`
```text
MaPic MCP (auto LAN -> VPN 10.8.0.194, 0 cr)
  └── refs/  (gitignored — 11 gambar referensi: style/, instruments/, characters/, amp/)
        └── img2threejs Visual Analysis -> Procedural TypeScript Builders (src/instruments/, src/characters/, src/render/ampHud3d.ts)
              ├── Runtime Three.js (kustomisasi warna/finish/rambut real-time, 0 bloat bundle)
              └── npm run export:glb (scripts/export-glb.mjs + scripts/glbExportClient.ts)
                    └── exports/glb/  (gitignored — 9 file .glb valid siap inspeksi di Blender / 3D Viewer)
```
Seluruh 31 aset runtime statis (`public/assets/`) dicatat dengan provenance & lisensi lengkap di [public/assets/manifest.json](public/assets/manifest.json) dan divalidasi otomatis oleh `npm run validate:manifest` di setiap build.

## 11. Fase 2 — Body Procedural, Garment Shell & Character Creator Layout A

- **Body (`src/characters/body/`):** `BodyFrame` per `BodyType` menggantikan `torso.scale`. Kepala kini di-scale seragam, dan kompensasi skala terbalik dihapus. Tiap bagian tubuh adalah loft ring elips (`loftGeometry`, normal analitik) yang ditempel ke pivot rig yang sama, sehingga `animation.ts` tetap. Perut `heavy` hanya menonjol ke depan, punggung tetap. Panjang lengan seragam `0.42`. Offset pose tangan per body memastikan tangan mendarat di instrumen.
- **Garment shell (`src/characters/garments/`):** shell adalah ring body dengan `offset + fit`, ditambah part detail (kerah, saku, stud, sobekan lutut, tali, sol). Layer: kulit 0 < legging 0.5 < BOTTOM 1 < TOP 2 < FEET 3. `BodyCoverage` per bagian berupa daftar rentang (`Range[]`), dan kulit di bawah pakaian tidak dibangun. Mesh di-merge per (pivot, layer, material).
- **Tier material (`QualityProfile.garmentMaterial`):** Low `toon`, Medium `pbr`, High/Ultra `pbrMapped`. `pbrMapped` sementara sama dengan `pbr` sampai tekstur kain Blender tersedia.
- **Clipping harness (`tests/unit/helpers/clearance.ts`):** 0 tembus untuk 25 item × 5 body × (diam, frame groove, duduk). Cek silang: pelvis di bawah torso (kecuali rok yang menjuntai), dan paha di bawah rok.
- **Creator Layout A:** tab `BUILD / HEAD / TOP / BOTTOM / FEET`, grid thumbnail 3D 128² (`PortraitRenderer.renderSegmentThumb` + `pump()`), kamera per segmen (`setCreatorFocus(tab)`, smoothstep 0.35 detik). Hover/focus memicu preview yang tidak pernah disimpan. Tombol Q/E dan LB/RB berpindah tab.
- **Anggaran:** hero 35 mesh / 9.8k tris tanpa instrumen (budget ≤ 36 / ≤ 25k). Crowd LOD 23 mesh / 2.5k tris. 17 `.glb` di `exports/glb/`.
