# Festival Venue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the game's closed indoor arena into an open night-time outdoor festival at Coachella scale, without touching gameplay or the existing stage look.

**Architecture:** A new `Festival` module sits beside `World` in the same single HTML file, receiving the scene the way `Band` and `Post` already do. It owns a sky dome, a distant skyline, a low-detail far crowd, and crowd totems. `World` gains two one-line calls. Two new camera shots turn the director around so the new scenery is actually seen. A LOW/HIGH quality record resolved at boot scales instance counts.

**Tech Stack:** Vanilla JS, Three.js r128 from CDN, single-file HTML, no bundler, no package manager, no test framework.

**Spec:** `docs/superpowers/specs/2026-09-06-festival-venue-design.md`

## Global Constraints

- **Single file.** All work happens in `index.html`. Do not create JS or CSS files. Do not add dependencies.
- **Three.js r128 only.** No `examples/` imports — they are not on the allowed CDN. `Post` exists at `index.html:1052` precisely because `EffectComposer` was unavailable.
- **Zero allocation during gameplay.** No `new THREE.Mesh`, no `new Array`, no object literals inside any per-frame path. Every buffer is allocated in a `build*` function at init.
- **Linear color, always.** The venue renders into `Post.rt`, a `LinearEncoding` target. `Post.comp` performs the one sRGB conversion for the whole frame at `index.html:1119`. Any new `ShaderMaterial` must output **linear** and must **not** include `<encodings_fragment>`. Pass colors as `new THREE.Color(0xRRGGBB)` — r128 stores the hex raw, identical to how every `MeshStandardMaterial` in this file is constructed.
- **Palette is fixed.** `C_NAVY 0x0d1321`, `C_CRIMSON 0xba1200`, `C_BONE 0xf2f4f3`, `C_STEEL 0x467599` at `index.html:436-439`. Two constants are added; none are changed.
- **Existing stage is off-limits.** Do not modify `buildStage` (except deleting the back wall), `buildTruss`, `buildAmps`, `buildSpots`, `buildBanner`, `buildLedWall`, `buildBarricade`, `buildProps`, `buildBlinders`, or `Band`.
- **No gameplay changes.** Scoring, charting, audio, input, timing windows, and the note highway are untouched.
- **Merge static geometry.** Use the existing `mergeParts(items)` helper at `index.html:1010`. It takes `[{geo, matrix}]` and returns one `BufferGeometry`. It drops UVs if any input lacks them.
- **Verification is visual plus one console self-check.** There is no test runner. Do not add one.

---

## Pre-flight: the repository is not under version control

`git rev-parse --is-inside-work-tree` returns `fatal: not a git repository`. Every task below ends in a commit, so Task 0 establishes the repository. Do not skip it — without it there is no way to revert a task that goes wrong, and this plan makes large visual changes to a 3699-line file that has no backup.

---

## File Structure

One file changes. This is a deliberate single-file project per its own PRD, so the plan does not split it.

| File | Responsibility | Change |
| --- | --- | --- |
| `index.html` | The entire game | Modified throughout |
| `.gitignore` | Exclude scratch output | Created in Task 0 |

Within `index.html`, the new code is one contiguous module inserted between the end of `World` (`index.html:1985`) and the `Band` module header (`index.html:1987`), plus small edits at seven known sites listed per task.

---

## Task 0: Establish version control

**Files:**
- Create: `.gitignore`
- Commit: `index.html`, `PRD.md`, `docs/`

**Interfaces:**
- Consumes: nothing
- Produces: a git repository with a clean baseline commit, so every later task's commit step and any revert works

- [ ] **Step 1: Initialize the repository**

```bash
cd "D:/Occupation/Porto/test-localLLM1/Game/rock-n-goofy2"
git init
```

- [ ] **Step 2: Create `.gitignore`**

```
node_modules/
*.log
.DS_Store
Thumbs.db
```

- [ ] **Step 3: Verify the working tree sees the right files**

Run: `git status --short`
Expected: `index.html`, `PRD.md`, `docs/superpowers/specs/...`, `docs/superpowers/plans/...`, `.gitignore` all listed as untracked. No `node_modules`.

- [ ] **Step 4: Commit the baseline**

```bash
git add -A
git commit -m "chore: baseline before festival venue work"
```

- [ ] **Step 5: Confirm the baseline is recoverable**

Run: `git log --oneline -1 && git status --short`
Expected: one commit printed, and empty status output.

---

## Task 1: Quality record and toggle

Every later task reads `Q`, so it lands first. Nothing changes visually in this task — `Q` is defined and persisted but its values are not yet consumed. That is intentional: it makes the plumbing independently reviewable.

**Files:**
- Modify: `index.html:449` (tunables block — add `QUALITY` and `Q`)
- Modify: `index.html:292-299` (menu HTML — add the quality row)
- Modify: `index.html:3266` (UI handlers — add the click handler)

**Interfaces:**
- Consumes: nothing
- Produces: module-level `const Q` with the shape `{farCrowd:number, palms:number, phones:number, stars:number, wheelChase:boolean, glows:boolean}`, readable from every module. Also `Festival.selfCheck()` is *not* produced here — that arrives in Task 6.

- [ ] **Step 1: Write the failing check**

Open `index.html` in the browser, open the console, and run:

```js
Q.farCrowd === 4000 && Q.phones === 400 && typeof Q.wheelChase === 'boolean'
```

Expected: `Uncaught ReferenceError: Q is not defined`

- [ ] **Step 2: Add the quality record**

Insert immediately after `const CROWD = 1200;` at `index.html:449`:

```js
/* Quality tiers. Resolved once at boot: InstancedMesh counts are fixed at
   construction, so changing the setting reloads the page rather than
   rebuilding the scene. LOW is the integrated-GPU configuration. */
const QUALITY = {
  low:  { farCrowd:0,    palms:16, phones:130, stars:200, wheelChase:false, glows:false },
  high: { farCrowd:4000, palms:36, phones:400, stars:500, wheelChase:true,  glows:true  }
};
let QNAME = 'high';
try { if(localStorage.getItem('rockgoofy.quality') === 'low') QNAME = 'low'; }
catch(e){ /* private mode: fall through to high */ }
const Q = QUALITY[QNAME];
```

The `try/catch` is required, not defensive clutter: `localStorage` throws on access in some privacy modes, and an uncaught throw here kills the whole script before `Engine.boot()` runs.

- [ ] **Step 3: Verify the record resolves**

Reload the page. In the console run:

```js
Q.farCrowd === 4000 && Q.phones === 400 && typeof Q.wheelChase === 'boolean'
```

Expected: `true`

- [ ] **Step 4: Add the menu row**

In the difficulty panel, replace the closing `</div>` of the panel that begins `<h2>2 &mdash; Difficulty</h2>` at `index.html:292-299` so the panel reads:

```html
    <div class="panel">
      <h2>2 &mdash; Difficulty</h2>
      <div class="row" id="diffRow">
        <button data-diff="easy">Easy &middot; Slow &amp; Sparse</button>
        <button data-diff="medium" class="sel">Medium &middot; Steady</button>
        <button data-diff="hard">Hard &middot; Fast &amp; Dense</button>
      </div>
      <div class="row" id="qualRow" style="margin-top:10px">
        <button data-qual="low">Quality &middot; Low</button>
        <button data-qual="high">Quality &middot; High</button>
      </div>
      <div class="hint" style="margin-top:8px">Changing quality reloads the page.</div>
    </div>
```

- [ ] **Step 5: Add the click handler**

Insert immediately after the `$('diffRow').onclick` block that ends at `index.html:3270`:

```js
    [...$('qualRow').children].forEach(c => c.classList.toggle('sel', c.dataset.qual === QNAME));
    $('qualRow').onclick = e => {
      const b = e.target.closest('button'); if(!b) return;
      if(b.dataset.qual === QNAME) return;
      try { localStorage.setItem('rockgoofy.quality', b.dataset.qual); } catch(err){}
      location.reload();
    };
```

The `sel` class and the `.row > button` styling already exist and are shared with `diffRow` and `schemeRow` at `index.html:82`, so no CSS is added.

- [ ] **Step 6: Verify the toggle round-trips**

Reload. Confirm "Quality · High" shows the `sel` highlight. Click "Quality · Low"; the page reloads and "Quality · Low" is now highlighted. In the console run:

```js
localStorage.getItem('rockgoofy.quality') === 'low' && Q.farCrowd === 0
```

Expected: `true`

Click "Quality · High" and confirm it reloads back with `Q.farCrowd === 4000`.

- [ ] **Step 7: Commit**

```bash
git add index.html
git commit -m "feat: add LOW/HIGH quality record and menu toggle"
```

---

## Task 2: Festival module skeleton and wiring

Empty module, wired in. No visual change. This proves the plumbing in isolation so that a later visual bug cannot be confused with a wiring bug.

**Files:**
- Modify: `index.html:1985-1987` (insert the module between `World` and `Band`)
- Modify: `index.html:1249` (add the init call)
- Modify: `index.html:1959` (add the update call)

**Interfaces:**
- Consumes: `Q` from Task 1; `mergeParts(items)` at `index.html:1010`
- Produces: `Festival.init(scene)` and `Festival.update(t, dt)`. Later tasks add `buildSky`, `buildSkyline`, `buildFarCrowd`, `buildTotems` as methods on this object and call them from `init`.

- [ ] **Step 1: Write the failing check**

In the browser console:

```js
typeof Festival === 'object' && Festival.ready === true
```

Expected: `Uncaught ReferenceError: Festival is not defined`

- [ ] **Step 2: Insert the module**

Insert between the closing `};` of `World` at `index.html:1985` and the `/* ===` comment that opens the `Band` module at `index.html:1987`:

```js
/* ==========================================================================
   MODULE: Festival — sky, skyline, far crowd, totems
   Everything that turns the venue from a room into an outdoor festival.
   Owns only objects it creates; the stage, truss and band belong to World.
   ========================================================================== */
const Festival = {
  ready:false,
  skyMat:null, stars:null, starPhase:null, starCol:null,
  wheel:null, wheelCol:null, wheelBase:null,
  farCrowd:null, farArr:null, farPhase:null, farTick:0,
  totems:null, totemArr:null, totemX:null, totemY:null,
  totemZ:null, totemPhase:null, totemScale:null,
  glows:[], towerLamps:null,

  init(scene){
    this.ready = true;
  },

  update(t, dt){
    if(!this.ready) return;
  }
};
```

- [ ] **Step 3: Add the init call**

At `index.html:1249`, change:

```js
    Band.init(this.scene);
```

to:

```js
    Band.init(this.scene);
    Festival.init(this.scene);
```

`Festival` is declared with `const` *after* `World` in source order, but `World.init()` runs from `Engine.boot()` at `index.html:3234`, which executes after the whole script has been evaluated. The reference resolves.

- [ ] **Step 4: Add the update call**

In `World.update`, at `index.html:1959`, change:

```js
    Band.update(t);
```

to:

```js
    Band.update(t);
    Festival.update(t, dt);
```

`Festival.update` reads `G.bassLevel` and `G.midLevel` off the global directly, exactly as `World.update` does at `index.html:1866`. No audio state is passed as a parameter.

- [ ] **Step 5: Verify the wiring**

Reload. Console:

```js
Festival.ready === true
```

Expected: `true`

Also confirm the console shows no errors and the menu stage still animates exactly as before. Nothing should look different.

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "feat: add empty Festival module wired into World"
```

---

## Task 3: Sky dome, stars, fog retint

The single largest visual change. After this task the venue is open to the sky.

**Files:**
- Modify: `index.html` Festival module (add `buildSky`, extend `init` and `update`)
- Modify: `index.html:436-440` (add two palette constants)
- Modify: `index.html:1196` (scene background)
- Modify: `index.html:1197` (fog)
- Delete: `index.html:1326-1332` (the back wall)

**Interfaces:**
- Consumes: `Q.stars`; `Highway.initTextures()` at `index.html:2413`, which returns the shared soft-round `CanvasTexture` and is safe to call before `Highway.init()`
- Produces: `Festival.skyMat` (a `ShaderMaterial` whose `uniforms.uGlow.value` is written every frame), `Festival.stars` (a `THREE.Points`)

- [ ] **Step 1: Write the failing check**

Console:

```js
Festival.skyMat !== null && Festival.stars !== null
```

Expected: `false`

- [ ] **Step 2: Add the two palette constants**

After `const LANE_COLORS = ...` at `index.html:440`:

```js
const C_DUSK    = 0x131a2e;   // mid sky
const C_HORIZON = 0x2a1520;   // deep wine at the horizon; also the fog colour
const C_ZENITH  = 0x090d18;   // darkest, straight up
```

- [ ] **Step 3: Add `buildSky` to the Festival module**

Insert as a method on `Festival`, after `init`:

```js
  /* One inverted sphere. Outputs LINEAR colour with no encodings_fragment:
     the venue renders into Post.rt, and Post.comp does the single sRGB
     conversion for the whole frame. */
  buildSky(scene){
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite:false, fog:false,
      uniforms: {
        uZenith:  { value: new THREE.Color(C_ZENITH) },
        uDusk:    { value: new THREE.Color(C_DUSK) },
        uHorizon: { value: new THREE.Color(C_HORIZON) },
        uGlow:    { value: 1.0 }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main(){',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uZenith, uDusk, uHorizon;',
        'uniform float uGlow;',
        'varying vec3 vDir;',
        'void main(){',
        '  float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);',
        '  vec3 c = mix(uHorizon, uDusk, smoothstep(0.50, 0.66, h));',
        '  c = mix(c, uZenith, smoothstep(0.62, 0.95, h));',
        /* warm lobe toward -z: brightest on the horizon behind the stage.
           max() before pow() — pow of a negative base is undefined in GLSL. */
        '  float lobe = max(0.0, -vDir.z) * pow(max(0.0, 1.0 - abs(vDir.y) * 2.2), 3.0);',
        '  c += uHorizon * lobe * 1.9 * uGlow;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), this.skyMat);
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    scene.add(sky);

    /* stars: upper hemisphere only, on the shared spark sprite */
    const N = Q.stars;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    this.starPhase = new Float32Array(N);
    for(let i = 0; i < N; i++){
      const o = i * 3;
      const u = Math.random() * Math.PI * 2;
      const v = Math.random() * 0.85 + 0.06;      // keep them off the horizon
      const r = 270;
      const sy = Math.sin(v * Math.PI * 0.5);
      const sr = Math.cos(v * Math.PI * 0.5);
      pos[o]     = Math.cos(u) * sr * r;
      pos[o + 1] = sy * r;
      pos[o + 2] = Math.sin(u) * sr * r;
      this.starPhase[i] = Math.random() * Math.PI * 2;
      col[o] = col[o + 1] = col[o + 2] = 0.35 + Math.random() * 0.45;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.starCol = col;
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({
      size: 2.2, sizeAttenuation: true, vertexColors: true,
      map: Highway.initTextures(), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.stars.frustumCulled = false;
    this.stars.renderOrder = 0;
    scene.add(this.stars);
  },
```

- [ ] **Step 4: Call it from `init` and drive it from `update`**

In `Festival.init`, change the body to:

```js
  init(scene){
    this.buildSky(scene);
    this.ready = true;
  },
```

In `Festival.update`, change the body to:

```js
  update(t, dt){
    if(!this.ready) return;
    const bass = G.bassLevel;

    /* horizon breathes with the kick. ±8% — more reads as a strobe. */
    this.skyMat.uniforms.uGlow.value = 1.0 + bass * 0.08;

    /* stars twinkle, repainted at a low rate to keep the buffer upload cheap */
    const sc = this.starCol;
    for(let i = 0; i < this.starPhase.length; i++){
      const o = i * 3;
      const v = 0.35 + Math.abs(Math.sin(t * 0.6 + this.starPhase[i])) * 0.45;
      sc[o] = sc[o + 1] = sc[o + 2] = v;
    }
    this.stars.geometry.attributes.color.needsUpdate = true;
  }
```

- [ ] **Step 5: Retint the scene background and fog**

At `index.html:1196`, change:

```js
    this.scene.background = new THREE.Color(C_NAVY);
```

to:

```js
    this.scene.background = new THREE.Color(C_HORIZON);
```

At `index.html:1197`, change:

```js
    this.scene.fog = new THREE.Fog(C_NAVY, 26, 130);
```

to:

```js
    this.scene.fog = new THREE.Fog(C_HORIZON, 40, 220);
```

Both are required. The fog color must equal the sky's horizon stop, or distant silhouettes dissolve into a color the sky does not contain. The far plane must reach 220 or the skyline built in Tasks 4 and 5 is fully fogged out.

Leave `this.play.fog` at `index.html:1200` alone — that is the note highway's own scene, and it must keep reading identically.

- [ ] **Step 6: Delete the back wall**

Delete these seven lines at `index.html:1326-1332`:

```js
    // back wall
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 60),
      new THREE.MeshStandardMaterial({ color: 0x070b13, roughness: 1, metalness: 0.1 })
    );
    wall.position.set(0, 14, -52);
    this.scene.add(wall);
```

- [ ] **Step 7: Verify**

Reload. Console:

```js
Festival.skyMat !== null && Festival.stars !== null && Festival.stars.geometry.attributes.position.count === Q.stars
```

Expected: `true`

Visual checks, watching the menu attract loop through several camera cuts:

1. Sky is visible above and behind the stage, graded from dark at the zenith to warm wine at the horizon.
2. Stars are visible overhead and do not appear below the horizon line.
3. No hard seam or banding ring where the sky meets the fog.
4. The stage, truss, amps, LED wall and crowd still read correctly — dimmer atmosphere is expected from the fog change, missing objects are not.
5. No console errors, in particular no GLSL compile error.

If the sky reads noticeably brighter than the stage: the raw `ShaderMaterial` skips ACES tone mapping, which every `MeshStandardMaterial` receives. Lower `C_ZENITH`, `C_DUSK` and `C_HORIZON` rather than adding a tone-mapping include — the include needs material defines this material does not carry.

- [ ] **Step 8: Commit**

```bash
git add index.html
git commit -m "feat: open the venue with a sky dome, stars and retinted fog"
```

---

## Task 4: Ferris wheel

**Files:**
- Modify: `index.html` Festival module (add `buildWheel`, extend `init` and `update`)

**Interfaces:**
- Consumes: `Q.wheelChase`; `mergeParts` at `index.html:1010`
- Produces: `Festival.wheel` (a `THREE.Group` rotated every frame), `Festival.wheelCol` / `Festival.wheelBase` (`Float32Array`s driving the lamp chase)

- [ ] **Step 1: Write the failing check**

Console:

```js
Festival.wheel !== null
```

Expected: `false`

- [ ] **Step 2: Add `buildWheel`**

Insert as a method on `Festival`:

```js
  /* Off-axis on purpose: centred it reads as a logo, off-axis as a place.
     Near-black under fog, so it is a silhouette with lamps on it. */
  buildWheel(scene){
    const R = 22, SPOKES = 24;
    const parts = [];
    const M = new THREE.Matrix4(), E = new THREE.Euler(), Qt = new THREE.Quaternion();
    const P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
    const put = (geo, x, y, z, rz, sy) => {
      P.set(x, y, z); E.set(0, 0, rz || 0); Qt.setFromEuler(E);
      S.set(1, sy === undefined ? 1 : sy, 1);
      parts.push({ geo, matrix: M.clone().compose(P, Qt, S) });
    };

    const spoke = new THREE.CylinderGeometry(0.16, 0.16, 1, 5);
    const gond  = new THREE.BoxGeometry(1.5, 1.6, 1.2);
    const hub   = new THREE.CylinderGeometry(1.5, 1.5, 1.6, 10);
    const rimSeg = new THREE.CylinderGeometry(0.18, 0.18, 1, 5);

    put(hub, 0, 0, 0, Math.PI / 2, 1.6);

    for(let i = 0; i < SPOKES; i++){
      const a = (i / SPOKES) * Math.PI * 2;
      /* spoke: centred halfway out, rotated to point at the rim */
      put(spoke, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 0, a - Math.PI / 2, R);
      put(gond,  Math.cos(a) * R,       Math.sin(a) * R,       0, 0, 1);
      /* rim chord between this spoke tip and the next */
      const a2 = ((i + 1) / SPOKES) * Math.PI * 2;
      const mx = (Math.cos(a) + Math.cos(a2)) * 0.5 * R;
      const my = (Math.sin(a) + Math.sin(a2)) * 0.5 * R;
      const len = Math.hypot(Math.cos(a2) - Math.cos(a), Math.sin(a2) - Math.sin(a)) * R;
      put(rimSeg, mx, my, 0, Math.atan2(my, mx), len);
    }

    this.wheel = new THREE.Group();
    this.wheel.position.set(42, 8, 95);
    const frame = new THREE.Mesh(mergeParts(parts),
      new THREE.MeshBasicMaterial({ color: 0x05070c }));
    frame.frustumCulled = false;
    this.wheel.add(frame);

    /* lamps: one per gondola plus two per rim chord */
    const N = SPOKES * 3;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    this.wheelBase = new Float32Array(N);
    let k = 0;
    for(let i = 0; i < SPOKES; i++){
      const a = (i / SPOKES) * Math.PI * 2;
      const a2 = ((i + 0.33) / SPOKES) * Math.PI * 2;
      const a3 = ((i + 0.66) / SPOKES) * Math.PI * 2;
      for(const ang of [a, a2, a3]){
        const o = k * 3;
        pos[o] = Math.cos(ang) * R; pos[o + 1] = Math.sin(ang) * R; pos[o + 2] = 0.8;
        this.wheelBase[k] = k / N;
        k++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.wheelCol = col;
    const lamps = new THREE.Points(g, new THREE.PointsMaterial({
      size: 2.6, sizeAttenuation: true, vertexColors: true,
      map: Highway.initTextures(), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    lamps.frustumCulled = false;
    this.wheel.add(lamps);
    scene.add(this.wheel);
  },
```

- [ ] **Step 3: Call it from `init`**

```js
  init(scene){
    this.buildSky(scene);
    this.buildWheel(scene);
    this.ready = true;
  },
```

- [ ] **Step 4: Drive it from `update`**

Append inside `Festival.update`, after the star loop:

```js
    /* wheel: slow turn, warm amber lamps chasing round the rim */
    this.wheel.rotation.z += dt * 0.05;
    const wc = this.wheelCol, wb = this.wheelBase;
    const chase = Q.wheelChase ? (t * 0.28) % 1 : 0;
    for(let i = 0; i < wb.length; i++){
      const o = i * 3;
      let d = wb[i] - chase; d -= Math.floor(d);
      const v = Q.wheelChase ? (0.25 + Math.pow(1 - d, 6) * 0.95) : 0.55;
      wc[o] = v; wc[o + 1] = v * 0.72; wc[o + 2] = v * 0.34;
    }
    this.wheel.children[1].geometry.attributes.color.needsUpdate = true;
```

- [ ] **Step 5: Verify**

The wheel sits behind the crowd and no existing shot looks that way, so it is not visible from the menu yet. Verify from the console instead:

```js
Festival.wheel !== null &&
Festival.wheel.position.z === 95 &&
Festival.wheel.children.length === 2 &&
Festival.wheel.children[1].geometry.attributes.position.count === 72
```

Expected: `true`

Then look at it directly by temporarily flying the camera. Paste into the console while the menu attract loop runs:

```js
Director.update = function(){};                       // freeze the director
World.cine.position.set(0, 6, -20); World.cine.lookAt(30, 8, 95);
```

Expected: a dark wheel silhouette with an amber chase running round its rim, standing against the sky. Reload afterwards to restore the director.

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "feat: add distant ferris wheel with chasing lamps"
```

---

## Task 5: Palms, second-stage glows, light towers

**Files:**
- Modify: `index.html` Festival module (add `buildSkyline`, extend `init` and `update`)

**Interfaces:**
- Consumes: `Q.palms`, `Q.glows`; `mergeParts`
- Produces: `Festival.glows` (array of `{mesh, phase, speed}`), `Festival.towerLamps` (a `THREE.Points`)

- [ ] **Step 1: Write the failing check**

Console:

```js
Festival.glows.length === 2 && Festival.towerLamps !== null
```

Expected: `false`

- [ ] **Step 2: Add `buildSkyline`**

```js
  /* Palms, the glow of a stage happening elsewhere, and four light masts.
     All silhouette work: near-black basic material, fog does the depth. */
  buildSkyline(scene){
    const M = new THREE.Matrix4(), E = new THREE.Euler(), Qt = new THREE.Quaternion();
    const P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);

    /* --- one palm, merged: trunk + 7 fronds --- */
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.28, 0.55, 11, 6);
    P.set(0, 5.5, 0); E.set(0, 0, 0.06); Qt.setFromEuler(E); S.set(1, 1, 1);
    parts.push({ geo: trunk, matrix: M.clone().compose(P, Qt, S) });
    const frond = new THREE.ConeGeometry(0.7, 5.2, 4);
    for(let i = 0; i < 7; i++){
      const a = (i / 7) * Math.PI * 2;
      P.set(Math.cos(a) * 1.9, 11.6, Math.sin(a) * 1.9);
      E.set(Math.sin(a) * 1.05, -a, Math.cos(a) * 1.05 + Math.PI);
      Qt.setFromEuler(E); S.set(1, 1, 0.28);
      parts.push({ geo: frond, matrix: M.clone().compose(P, Qt, S) });
    }
    const palmGeo = mergeParts(parts);

    const palms = new THREE.InstancedMesh(palmGeo,
      new THREE.MeshBasicMaterial({ color: 0x04060a }), Q.palms);
    palms.frustumCulled = false;
    const half = Q.palms >> 1;
    for(let i = 0; i < Q.palms; i++){
      let x, z;
      if(i < half){
        /* field: scattered behind and beside the crowd */
        z = 30 + Math.random() * 70;
        x = (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 60);
      } else {
        /* flanking: beyond the stage, visible past the truss towers in
           every existing shot */
        z = -55 - Math.random() * 30;
        x = (Math.random() < 0.5 ? -1 : 1) * (44 + Math.random() * 12);
      }
      P.set(x, -7.2, z);
      E.set(0, Math.random() * Math.PI * 2, 0);
      Qt.setFromEuler(E);
      const s = 0.8 + Math.random() * 0.6;
      S.set(s, s, s);
      palms.setMatrixAt(i, M.clone().compose(P, Qt, S));
    }
    palms.instanceMatrix.needsUpdate = true;
    scene.add(palms);

    /* --- the glow of another stage, off in the field --- */
    this.glows = [];
    if(Q.glows){
      const spec = [[-70, 0xff6a2a, 0.9], [70, 0x2a7aff, 1.4]];
      for(const [x, hex, speed] of spec){
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(46, 26),
          new THREE.MeshBasicMaterial({
            color: hex, transparent: true, opacity: 0.05,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          })
        );
        m.position.set(x, 2, 70);
        m.renderOrder = 1;
        m.frustumCulled = false;
        scene.add(m);
        this.glows.push({ mesh: m, phase: Math.random() * 6.28, speed });
      }
    }

    /* --- four light masts with blinking aircraft lamps --- */
    const mastParts = [];
    const mast = new THREE.CylinderGeometry(0.22, 0.34, 30, 5);
    const lampPos = new Float32Array(4 * 3);
    const lampCol = new Float32Array(4 * 3);
    const spots = [[-58, 55], [58, 62], [-34, 88], [36, 78]];
    for(let i = 0; i < 4; i++){
      const [x, z] = spots[i];
      P.set(x, 7.8, z); E.set(0, 0, 0); Qt.setFromEuler(E); S.set(1, 1, 1);
      mastParts.push({ geo: mast, matrix: M.clone().compose(P, Qt, S) });
      const o = i * 3;
      lampPos[o] = x; lampPos[o + 1] = 22.8; lampPos[o + 2] = z;
    }
    const masts = new THREE.Mesh(mergeParts(mastParts),
      new THREE.MeshBasicMaterial({ color: 0x04060a }));
    masts.frustumCulled = false;
    scene.add(masts);

    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lampPos, 3));
    lg.setAttribute('color', new THREE.BufferAttribute(lampCol, 3));
    this.towerCol = lampCol;
    this.towerLamps = new THREE.Points(lg, new THREE.PointsMaterial({
      size: 2.0, sizeAttenuation: true, vertexColors: true,
      map: Highway.initTextures(), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.towerLamps.frustumCulled = false;
    scene.add(this.towerLamps);
  },
```

- [ ] **Step 3: Call it from `init`**

```js
  init(scene){
    this.buildSky(scene);
    this.buildWheel(scene);
    this.buildSkyline(scene);
    this.ready = true;
  },
```

- [ ] **Step 4: Drive it from `update`**

Append inside `Festival.update`:

```js
    /* distant stage glows breathe out of phase with each other */
    for(let i = 0; i < this.glows.length; i++){
      const g2 = this.glows[i];
      g2.mesh.material.opacity = 0.035 + Math.abs(Math.sin(t * g2.speed * 0.35 + g2.phase)) * 0.055;
    }

    /* aircraft lamps: slow red blink, each mast on its own beat */
    const tc = this.towerCol;
    for(let i = 0; i < 4; i++){
      const o = i * 3;
      const v = Math.sin(t * 1.4 + i * 1.9) > 0.72 ? 1.0 : 0.06;
      tc[o] = v; tc[o + 1] = v * 0.08; tc[o + 2] = v * 0.05;
    }
    this.towerLamps.geometry.attributes.color.needsUpdate = true;
```

- [ ] **Step 5: Verify**

Console:

```js
Festival.glows.length === 2 && Festival.towerLamps !== null && Q.palms === 36
```

Expected: `true`

Visual: reload and watch the menu attract loop. The **flanking** palms are the half placed beyond the stage, so they are visible in the existing shots without any camera trick — look for dark palm silhouettes outboard of the truss towers against the sky. The field palms and masts need the console fly-out from Task 4 Step 5.

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "feat: add palms, distant stage glows and light masts"
```

---

## Task 6: Far crowd with placement self-check

This is the only task with non-trivial logic, so it gets the one real assert-based check in the plan.

**Files:**
- Modify: `index.html` Festival module (add `buildFarCrowd` and `selfCheck`, extend `init` and `update`)

**Interfaces:**
- Consumes: `Q.farCrowd`; `mergeParts`; `World.crowdBaseY` (`-6.4`, set at `index.html:1547`)
- Produces: `Festival.farCrowd` (an `InstancedMesh` or `null` at LOW), `Festival.farX` / `Festival.farZ` / `Festival.farPhase` (`Float32Array`s), `Festival.selfCheck()` returning `true` or throwing

- [ ] **Step 1: Write the failing check**

Console:

```js
Festival.selfCheck()
```

Expected: `Uncaught TypeError: Festival.selfCheck is not a function`

- [ ] **Step 2: Add `buildFarCrowd` and `selfCheck`**

```js
  /* The far field. One instanced mesh, body and head merged, no arms — they
     do not read past ~30 units under fog, and dropping them removes a whole
     instance buffer. Placement is a wedge widening with distance.
     ponytail: Y-bob only, written every 3rd frame from JS. If this ever
     shows up in a profile, move the bob into a vertex shader and stop
     touching the matrix buffer at all. */
  buildFarCrowd(scene){
    const N = Q.farCrowd;
    this.farX = new Float32Array(N);
    this.farZ = new Float32Array(N);
    this.farPhase = new Float32Array(N);
    if(N === 0){ this.farCrowd = null; return; }

    const T = new THREE.Matrix4();
    const geo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.30, 0.40, 1.25, 5, 1),
        matrix: T.clone().makeTranslation(0, 0.30, 0) },
      { geo: new THREE.SphereGeometry(0.27, 6, 4),
        matrix: T.clone().makeTranslation(0, 1.16, 0) }
    ]);

    /* Lifted from World's SHIRTS/SKINS: at this fog depth the originals
       render as pure black. */
    const SHIRTS = [0x0a0c12, 0x0c0e14, 0x120e0a, 0x090d15, 0x140a0b,
                    0x0d0d10, 0x1a0a05, 0x081018, 0x070a0d, 0x121009];
    const col = new THREE.Color();

    this.farCrowd = new THREE.InstancedMesh(geo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.05 }), N);
    this.farCrowd.frustumCulled = false;
    this.farArr = this.farCrowd.instanceMatrix.array;

    const M = new THREE.Matrix4(), E = new THREE.Euler(), Qt = new THREE.Quaternion();
    const P = new THREE.Vector3(), S = new THREE.Vector3();
    for(let i = 0; i < N; i++){
      /* pow < 1 biases toward the front, so the field thins with distance */
      const z = 18 + Math.pow(Math.random(), 0.7) * 54;
      const x = (Math.random() - 0.5) * (34 + (z - 18) * 1.9);
      this.farX[i] = x;
      this.farZ[i] = z;
      this.farPhase[i] = Math.random() * Math.PI * 2;
      const s = 0.85 + Math.random() * 0.35;
      P.set(x, -6.4, z);
      E.set(0, (Math.random() - 0.5) * 0.9, 0);
      Qt.setFromEuler(E);
      S.set(s, s, s);
      M.compose(P, Qt, S);
      M.toArray(this.farArr, i * 16);
      this.farCrowd.setColorAt(i, col.setHex(SHIRTS[(Math.random() * SHIRTS.length) | 0]));
    }
    this.farCrowd.instanceColor.needsUpdate = true;
    this.farCrowd.instanceMatrix.needsUpdate = true;
    scene.add(this.farCrowd);
  },

  /** Placement invariants for the far field. Throws on violation.
      Run from the console: Festival.selfCheck() */
  selfCheck(){
    const N = this.farX.length;
    if(N !== Q.farCrowd) throw new Error('far crowd count ' + N + ' != Q.farCrowd ' + Q.farCrowd);
    for(let i = 0; i < N; i++){
      const z = this.farZ[i], x = this.farX[i];
      if(z < 18 || z > 72) throw new Error('i=' + i + ' z=' + z + ' outside [18,72]');
      /* nobody may stand in front of the barricade at z = -14 */
      if(z <= -14) throw new Error('i=' + i + ' z=' + z + ' is in front of the barricade');
      const halfW = (34 + (z - 18) * 1.9) * 0.5;
      if(Math.abs(x) > halfW + 1e-6) throw new Error('i=' + i + ' x=' + x + ' outside wedge ±' + halfW);
    }
    return true;
  },
```

- [ ] **Step 3: Call it from `init`**

```js
  init(scene){
    this.buildSky(scene);
    this.buildWheel(scene);
    this.buildSkyline(scene);
    this.buildFarCrowd(scene);
    this.ready = true;
  },
```

- [ ] **Step 4: Drive it from `update`**

Append inside `Festival.update`:

```js
    /* far crowd: one float per instance, every third frame. The near crowd
       in World writes ~50 floats per instance every frame; this must not. */
    if(this.farCrowd && (++this.farTick % 3) === 0){
      const F = this.farArr, amp = 0.25 + G.bassLevel * 0.9;
      for(let i = 0; i < this.farZ.length; i++){
        F[i * 16 + 13] = -6.4 + Math.max(0, Math.sin(t * 6.2 + this.farPhase[i] * 0.7)) * amp;
      }
      this.farCrowd.instanceMatrix.needsUpdate = true;
    }
```

- [ ] **Step 5: Run the self-check**

Reload. Console:

```js
Festival.selfCheck()
```

Expected: `true`

Then confirm it actually catches a violation — a check that cannot fail is not a check. In the console:

```js
Festival.farZ[0] = 999; try { Festival.selfCheck(); } catch(e){ console.log('caught:', e.message); }
```

Expected: `caught: i=0 z=999 outside [18,72]`

Reload to restore the real value.

- [ ] **Step 6: Verify at LOW quality**

Switch the menu toggle to Quality · Low. After the reload, console:

```js
Q.farCrowd === 0 && Festival.farCrowd === null && Festival.selfCheck() === true
```

Expected: `true`. The self-check must pass trivially at LOW, not throw.

Switch back to Quality · High.

- [ ] **Step 7: Verify visually**

Use the console fly-out to look out over the crowd:

```js
Director.update = function(){};
World.cine.position.set(0, 2, -18); World.cine.lookAt(0, -3, 40);
```

Expected: the near crowd in the foreground, then the far field extending back and widening, thinning with distance and fading into fog. Watch for ten seconds: the Y-bob must read as a bobbing crowd, not a visible 20 Hz strobe. If it strobes, change the `% 3` to `% 2`.

Reload afterwards.

- [ ] **Step 8: Commit**

```bash
git add index.html
git commit -m "feat: add far crowd field with LOD bob and placement self-check"
```

---

## Task 7: Totems and flags

**Files:**
- Modify: `index.html` Festival module (add `buildTotems`, extend `init` and `update`)

**Interfaces:**
- Consumes: `mergeParts`; `C_CRIMSON`, `C_BONE`, `C_STEEL` at `index.html:437-439`
- Produces: `Festival.totems` (an `InstancedMesh` of 34), `Festival.totemArr`, plus `totemX` / `totemZ` / `totemY` / `totemPhase` / `totemScale` `Float32Array`s

- [ ] **Step 1: Write the failing check**

Console:

```js
Festival.totems !== null && Festival.totems.count === 34
```

Expected: `false`

- [ ] **Step 2: Add `buildTotems`**

```js
  /* Totems and flags: the thing that makes a crowd read as a festival crowd
     rather than an audience. Pole plus a sign, instanced, swaying on the mids.
     No sign texture: InstancedMesh cannot offset UVs per instance without a
     custom attribute and a shader patch, and a flat accent colour under the
     existing bloom already reads as a totem at this distance. */
  buildTotems(scene){
    const N = 34;
    const T = new THREE.Matrix4();
    const geo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.05, 0.05, 3.4, 4),
        matrix: T.clone().makeTranslation(0, 1.7, 0) },
      { geo: new THREE.BoxGeometry(1.1, 0.8, 0.06),
        matrix: T.clone().makeTranslation(0, 3.7, 0) }
    ]);

    this.totems = new THREE.InstancedMesh(geo,
      new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    this.totems.frustumCulled = false;
    this.totemArr = this.totems.instanceMatrix.array;

    this.totemX = new Float32Array(N);
    this.totemZ = new Float32Array(N);
    this.totemY = new Float32Array(N);
    this.totemPhase = new Float32Array(N);
    this.totemScale = new Float32Array(N);

    const ACCENT = [C_CRIMSON, C_BONE, C_STEEL, 0xe5a93b, 0x00d2ff];
    const col = new THREE.Color();
    for(let i = 0; i < N; i++){
      this.totemX[i] = (Math.random() - 0.5) * 46;
      this.totemZ[i] = -10 + Math.random() * 26;
      /* every fourth one is a tall flag rather than a sign on a stick */
      this.totemY[i] = -6.4 + (i % 4 === 0 ? 2.6 : 1.4);
      this.totemScale[i] = (i % 4 === 0 ? 1.35 : 0.9) + Math.random() * 0.25;
      this.totemPhase[i] = Math.random() * Math.PI * 2;
      this.totems.setColorAt(i, col.setHex(ACCENT[(Math.random() * ACCENT.length) | 0]));
    }
    this.totems.instanceColor.needsUpdate = true;
    scene.add(this.totems);
  },
```

- [ ] **Step 3: Call it from `init`**

```js
  init(scene){
    this.buildSky(scene);
    this.buildWheel(scene);
    this.buildSkyline(scene);
    this.buildFarCrowd(scene);
    this.buildTotems(scene);
    this.ready = true;
  },
```

- [ ] **Step 4: Drive it from `update`**

Append inside `Festival.update`:

```js
    /* 34 full matrix writes is free; sway scales with the mids */
    const TA = this.totemArr, sway = 0.06 + G.midLevel * 0.14;
    for(let i = 0; i < this.totemX.length; i++){
      const o = i * 16;
      const a = Math.sin(t * 1.6 + this.totemPhase[i]) * sway;
      const s = this.totemScale[i];
      const ca = Math.cos(a) * s, sa = Math.sin(a) * s;
      TA[o] = ca;      TA[o + 1] = sa;  TA[o + 2] = 0;  TA[o + 3] = 0;
      TA[o + 4] = -sa; TA[o + 5] = ca;  TA[o + 6] = 0;  TA[o + 7] = 0;
      TA[o + 8] = 0;   TA[o + 9] = 0;   TA[o + 10] = s; TA[o + 11] = 0;
      TA[o + 12] = this.totemX[i];
      TA[o + 13] = this.totemY[i];
      TA[o + 14] = this.totemZ[i];
      TA[o + 15] = 1;
    }
    this.totems.instanceMatrix.needsUpdate = true;
```

- [ ] **Step 5: Verify**

Console:

```js
Festival.totems.count === 34 && Festival.totemX.length === 34
```

Expected: `true`

Visual: reload and watch the menu. The existing `crowd` shot at `index.html:2327` sweeps across the pit, so totems should be visible there without a camera trick — coloured signs on poles standing above the heads, swaying. Confirm they sit **above** head height and are not buried inside the crowd bodies. If they are buried, raise both values in the `this.totemY[i]` line.

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "feat: add swaying crowd totems and flags"
```

---

## Task 8: Scale the phone sea

**Files:**
- Modify: `index.html:1751` (`buildPhones`, the `N` constant)
- Modify: `index.html:1756` (the seeding loop)

**Interfaces:**
- Consumes: `Q.phones`; `Festival.farX` / `Festival.farZ` from Task 6
- Produces: nothing new — `World.phones` simply grows

`buildPhones` runs at `index.html:1247`, which is **before** `Festival.init` at the line added in Task 2. So `Festival.farX` does not exist yet when `buildPhones` runs. Move the `Festival.init(this.scene)` call above `this.buildPhones()` to fix the ordering.

- [ ] **Step 1: Write the failing check**

Console:

```js
World.phones.geometry.attributes.position.count === 400
```

Expected: `false` — it returns `130`

- [ ] **Step 2: Fix the init ordering**

In `World.init`, move the `Festival.init` call so the block at `index.html:1236-1250` ends:

```js
    this.buildBarricade();
    this.buildProps();
    this.buildHaze();
    this.buildBlinders();
    Festival.init(this.scene);
    this.buildPhones();
    this.buildFx();
    Band.init(this.scene);
    Post.init(this.renderer);
```

`Festival.init` must run after `buildCrowd` (it does — `buildCrowd` is at `index.html:1240`) because nothing in `Festival` reads `World.crowdX`, and before `buildPhones`, which now reads `Festival.farX`.

- [ ] **Step 3: Rewrite the seeding loop**

Replace `buildPhones`'s opening at `index.html:1756-1767`:

```js
  buildPhones(){
    const N = 130;
```

with:

```js
  buildPhones(){
    const N = Q.phones;
```

and replace the body of its placement loop so it reads:

```js
    for(let i = 0; i < N; i++){
      const o = i * 3;
      /* 60% in the pit, 40% out in the far field — from the stage the phone
         sea is the shot, and it has to reach past the barricade rows */
      if(Festival.farX.length === 0 || Math.random() < 0.6){
        const j = (Math.random() * CROWD) | 0;
        pos[o]     = this.crowdX[j] + (Math.random() - 0.5) * 0.5;
        pos[o + 1] = this.crowdBaseY + 1.75 + Math.random() * 0.5;
        pos[o + 2] = this.crowdZ[j];
      } else {
        const j = (Math.random() * Festival.farX.length) | 0;
        pos[o]     = Festival.farX[j] + (Math.random() - 0.5) * 0.5;
        pos[o + 1] = this.crowdBaseY + 1.75 + Math.random() * 0.5;
        pos[o + 2] = Festival.farZ[j];
      }
      this.phoneBase[o] = 0.62 + Math.random() * 0.38;
      this.phoneBase[o + 1] = 0.70 + Math.random() * 0.30;
      this.phoneBase[o + 2] = 1.0;
      this.phonePhase[i] = Math.random() * Math.PI * 2;
      col[o] = col[o + 1] = col[o + 2] = 0;
    }
```

The `Festival.farX.length === 0` guard is what makes this correct at LOW quality, where the far field does not exist — without it, LOW divides into an empty array and places every phone at `NaN`.

- [ ] **Step 4: Verify at HIGH**

Reload. Console:

```js
World.phones.geometry.attributes.position.count === 400 &&
World.phones.geometry.attributes.position.array.every(v => Number.isFinite(v))
```

Expected: `true`

- [ ] **Step 5: Verify at LOW**

Switch to Quality · Low. Console:

```js
World.phones.geometry.attributes.position.count === 130 &&
World.phones.geometry.attributes.position.array.every(v => Number.isFinite(v))
```

Expected: `true`. The `every(Number.isFinite)` is the whole point of this step — it is what catches the empty-far-field division.

Switch back to Quality · High.

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "feat: scale the phone sea to 400 and seed it from the far field"
```

---

## Task 9: Reverse shots

Everything built in Tasks 4 through 8 that sits behind the crowd has been invisible in normal play until now. This task is what pays for it.

**Files:**
- Modify: `index.html:2335` (append two entries to `SHOTS`)
- Modify: `index.html:2338` (add a `SHOT_FOCUS` entry)

**Interfaces:**
- Consumes: the skyline and far crowd from Tasks 4-6
- Produces: two new `SHOTS` entries named `reverse` and `skyline`, picked up automatically by `Director.bag` at `index.html:2350`

- [ ] **Step 1: Write the failing check**

Console:

```js
SHOTS.length === 11 && SHOTS.some(s => s.n === 'reverse')
```

Expected: `false` — `SHOTS.length` is `9`

- [ ] **Step 2: Append the two shots**

The stage deck top is `y = -3.4 + 1.2 = -2.2` and its front edge is `z = -30 + 13 = -17`, from the deck placement at `index.html:1323`. Insert after the `back` entry at `index.html:2335`, keeping the array's closing `];`:

```js
  /* Turn around. Everything behind the crowd — the far field, the totems,
     the phone sea, the wheel — exists only because these two shots see it. */
  { n:'reverse', fov:62, a:[ -3.0, -1.0,-17.5,   2.0,-3.0, 30.0],
                         b:[  3.0, -0.4,-19.0,  -2.0,-2.4, 36.0], d:[4.0, 6.5] },
  { n:'skyline', fov:50, a:[  0.0,  9.0,-22.0,  14.0, 2.0, 70.0],
                         b:[  6.0, 11.0,-24.0,  22.0, 4.0, 80.0], d:[4.0, 6.0] }
```

- [ ] **Step 3: Add the follow-spot focus**

At `index.html:2338`, change:

```js
const SHOT_FOCUS = { gtr:[-9, -1, -25], bass:[9, -1, -25], singer:[0.3, -1, -21.5], drums:[0, 0.4, -37.5] };
```

to:

```js
const SHOT_FOCUS = { gtr:[-9, -1, -25], bass:[9, -1, -25], singer:[0.3, -1, -21.5], drums:[0, 0.4, -37.5],
                     reverse:[0, -4, 10] };
```

Without this entry `Director.next` falls back to `[0, -1, -26]` at `index.html:2367` and aims the follow spot at a stage that is behind the camera. With it, the spot rakes the pit — which is the look.

- [ ] **Step 4: Verify the shots exist**

Reload. Console:

```js
SHOTS.length === 11 && SHOTS.filter(s => s.n === 'reverse' || s.n === 'skyline').length === 2
```

Expected: `true`

- [ ] **Step 5: Verify the shots on screen**

Force each shot rather than waiting for the shuffle. Console:

```js
Director.next(SHOTS.findIndex(s => s.n === 'reverse'));
```

Expected: the camera sits on the stage lip looking out. Visible: the barricade, the near crowd, the far field receding, totems above the heads, the phone sea, and the wheel and masts on the horizon. Then:

```js
Director.next(SHOTS.findIndex(s => s.n === 'skyline'));
```

Expected: a higher, wider frame favouring the ferris wheel and the glow of the other stage.

- [ ] **Step 6: Check the composite**

Start an actual song — click "Play Demo Riff" — and let the director run until a reverse shot comes up on its own. The note highway still composites over frame centre under its own locked camera at `index.html:1981`; that is by design. Confirm the crowd behind it does not turn the gems into unreadable visual noise.

If it does: widen the gap by editing the `reverse` entry's `a` and `b` x-values so the densest crowd falls in the outer thirds. Do not touch the highway.

- [ ] **Step 7: Commit**

```bash
git add index.html
git commit -m "feat: add reverse and skyline camera shots"
```

---

## Task 10: Tuning pass and final verification

The three knobs the spec flagged as expected-to-need-adjustment, plus the full acceptance run. Nothing here is speculative — each is a value that can only be judged once everything above is on screen together.

**Files:**
- Modify: `index.html:1609` (haze opacity, if needed)
- Modify: `index.html` Festival module (far-crowd colour lift, if needed)
- Modify: `index.html:2350` (`Director` bag weighting, if needed)

**Interfaces:**
- Consumes: everything from Tasks 1-9
- Produces: the finished feature

- [ ] **Step 1: Haze**

Fog far moved from 130 to 220 in Task 3, which thins the near-field atmosphere. Play a full demo song and watch the stage-facing shots (`wide`, `pit`, `crane`, `back`).

If the stage now reads flat and airless, raise the haze sheet opacity at `index.html:1609` from `opacity: 0.012` and the matching `base` values in the loop at `index.html:1616`. Change one value, reload, look. Stop as soon as the beams read as shafts of light again.

If the stage looks right, change nothing and say so.

- [ ] **Step 2: Reverse shot frequency**

`Director.bag` at `index.html:2350` shuffles all eleven shots with equal weight, so reverse shots now appear roughly 18% of the time.

Play a full song and count how the cuts feel. If reverse shots come up too often, bias the bag by pushing the stage-facing indices twice. In `Director.next`, replace:

```js
        this.bag = SHOTS.map((s, k) => k);
```

with:

```js
        /* stage shots enter the bag twice: reverse cuts should punctuate,
           not dominate */
        this.bag = [];
        for(let k = 0; k < SHOTS.length; k++){
          this.bag.push(k);
          if(SHOTS[k].n !== 'reverse' && SHOTS[k].n !== 'skyline') this.bag.push(k);
        }
```

If the frequency already feels right, change nothing and say so.

- [ ] **Step 3: Far crowd colour**

Force a reverse shot and look at the far field:

```js
Director.next(SHOTS.findIndex(s => s.n === 'reverse'));
```

The far crowd should read as a mass of bodies fading into fog. If it reads as a flat black slab with no internal detail, raise the `SHIRTS` values in `buildFarCrowd`. If individual bodies read as too pale or plasticky against the near crowd, lower them.

- [ ] **Step 4: Full acceptance run at HIGH**

Set Quality · High. Play a full demo riff start to finish. Confirm every item:

1. No console errors at any point, including no GLSL compile errors.
2. The sky is visible with no seam or banding ring against the fog at any camera position.
3. The ferris wheel stays legible as a silhouette against the sky rather than dissolving into it.
4. The far crowd's bob does not visibly strobe.
5. Totems sit above head height and sway.
6. Reverse shots show the crowd, totems, phone sea and skyline together.
7. Stage-facing shots have not regressed: truss, amps, LED wall, blinders, spotlights, band and pyro all still work.
8. Gameplay is untouched — notes, hit windows, scoring, rock meter and the multiplier all behave exactly as before.
9. `Festival.selfCheck()` returns `true`.

- [ ] **Step 5: Full acceptance run at LOW**

Set Quality · Low. Reload and play a full demo riff. Confirm:

1. `Q.farCrowd === 0 && Festival.farCrowd === null`
2. `Festival.selfCheck() === true`
3. Every phone position is finite: `World.phones.geometry.attributes.position.array.every(v => Number.isFinite(v))`
4. Sky, wheel silhouette, palms and totems are all still present — LOW drops density, not the identity of the scene.
5. The frame rate holds at 60. Check with the browser's FPS meter, or in the console before playing:

```js
let f = 0, t0 = performance.now();
const probe = () => { f++; requestAnimationFrame(probe); };
probe();
setTimeout(() => console.log('fps', (f / ((performance.now() - t0) / 1000)).toFixed(1)), 5000);
```

Expected: a value at or near the display refresh rate. If LOW does not hold 60 on the target machine, reduce `QUALITY.low.palms` and `QUALITY.low.stars` first — they are pure decoration — before touching anything structural.

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "feat: tune haze, shot weighting and far-crowd colour"
```

- [ ] **Step 7: Tag the finished feature**

```bash
git tag festival-venue-v1
git log --oneline
```

Expected: eleven commits from the baseline through the tuning pass.

---

## Self-Review

**Spec coverage.** Every section of the spec maps to a task:

| Spec section | Task |
| --- | --- |
| 4.1 Sky and fog | 3 |
| 4.2 Skyline — ferris wheel | 4 |
| 4.2 Skyline — palms, glows, towers | 5 |
| 4.3 Far crowd | 6 |
| 4.4 Totems and flags | 7 |
| 4.5 Phone sea | 8 |
| 4.6 Reverse shots | 9 |
| 4.7 Quality toggle | 1 |
| 5 Performance budget | 10, Step 5 |
| 6 Verification | 6 (self-check), 10 (visual checks) |
| 8 Open tuning knobs | 10, Steps 1-3 |

The module skeleton (Task 2) and the repository baseline (Task 0) are plan infrastructure with no spec section, which is expected.

**Type consistency.** Names used across task boundaries, each defined once and referenced identically afterward: `Q` (Task 1, read in 3, 4, 5, 6, 8), `Festival.init(scene)` / `Festival.update(t, dt)` (Task 2), `Festival.farX` / `Festival.farZ` (Task 6, read in Task 8), `Festival.selfCheck()` (Task 6, run in Task 10), `Festival.skyMat.uniforms.uGlow` (Task 3), `Festival.wheelCol` / `Festival.wheelBase` (Task 4), `Festival.towerCol` (Task 5), `Festival.totemArr` (Task 7).

**Two ordering hazards are handled explicitly** rather than left to be discovered:

- `buildPhones` runs before `Festival.init` in the original `World.init` order, so Task 8 Step 2 moves the call. Without that move, `Festival.farX` is `undefined` when `buildPhones` reads it.
- At LOW quality the far field is empty, so Task 8's seeding needs the `Festival.farX.length === 0` guard or every phone lands at `NaN`. Task 8 Step 5 is the step that catches this.

**Adaptations from the skill's default shape**, made deliberately and visible here rather than silently:

- **No pytest, no test runner.** This is a single-file browser game with no build step and no package manager; adding a framework is explicitly out of scope in the spec. The TDD cycle is preserved in shape — write the check, watch it fail, implement, watch it pass — but the checks are console expressions and one assert-based `selfCheck()`. Task 6 Step 5 additionally proves the self-check can fail, since a check that cannot fail verifies nothing.
- **Task 0 creates the repository.** The skill assumes commits work. They did not, so the plan makes them work rather than writing commit steps that would error.
