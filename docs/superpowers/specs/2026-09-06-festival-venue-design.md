# Festival Venue — Design Spec

**Date:** 2026-09-06
**Target file:** `index.html` (single-file game, ~3699 lines)
**Status:** Approved for planning

---

## 1. Problem

The 3D venue reads as a closed indoor arena, not a live outdoor festival. Four
specific causes, each traceable to code:

| Cause | Location | Effect |
| --- | --- | --- |
| Opaque back wall, `PlaneGeometry(120, 60)` at z = −52 | `index.html:1327` | Hard box. No horizon, no depth past 52 units. |
| `scene.background = new THREE.Color(C_NAVY)` | `index.html:1196` | Flat fill. No sky, no gradient, no stars. |
| `CROWD = 1200`, 30 rows, ending at z ≈ +16 | `index.html:449`, `index.html:1526` | The crowd stops dead. A festival crowd must read to the horizon. |
| Nothing exists outside the stage volume | — | No skyline, no palms, no second-stage glow, no festival grounds. |

A fifth cause is structural rather than visual: **every one of the nine entries
in `SHOTS` (`index.html:2323`) points at the stage.** Cameras sit between
z = +18 and z = −26 and look toward z = −22 to −40. The crowd occupies
z = −12 to +16. Anything placed behind the crowd is therefore behind the camera
and is never rendered. Without new shots, festival scenery on the crowd side is
wasted work.

## 2. Goal

Turn the venue into a night-time outdoor festival at Coachella scale, while
preserving the existing Metallica-derived palette and the stage lighting look
that already works.

Non-goals, explicitly out of scope:

- Daylight or desert-dusk lighting. The palette in `index.html:435` stays.
- Any change to gameplay, scoring, charting, audio, or input.
- Any change to the note highway or its locked camera.
- Rewriting the stage, truss, amps, LED wall, blinders, or haze. These work.

## 3. Decisions

Four decisions were settled during brainstorming and are treated as fixed:

1. **Night festival, not desert dusk.** The venue opens up and gains scale, but
   the dark palette survives. A sunset re-skin would force a re-tune of the HUD
   and all five lane colors for readability.
2. **Scenery goes both beyond the stage and behind the crowd**, and two new
   camera shots are added so the crowd-side scenery is actually seen.
3. **New `Festival` module**, not an extension of `World`. `World` is already
   the largest module in the file at roughly 800 lines; `Band.init(this.scene)`
   at `index.html:1249` and `Post.init(this.renderer)` at `index.html:1250`
   establish the pattern of a sibling module receiving what it needs.
4. **Performance target is 60 FPS on an integrated GPU**, with a LOW/HIGH
   quality toggle layered on top. LOW is the integrated-GPU configuration.

## 4. Architecture

A new `Festival` module is declared after `World` and before `Band`. It owns
the sky, the far crowd, the skyline and the totems. It touches nothing else.

```js
const Festival = {
  init(scene, quality){
    this.q = quality;
    this.buildSky(scene);
    this.buildSkyline(scene);   // ferris wheel, palms, glows, light towers
    this.buildFarCrowd(scene);
    this.buildTotems(scene);
  },
  update(t, dt){ /* reads G.bassLevel / G.midLevel directly */ }
};
```

`Festival.update` reads `G.bassLevel` and `G.midLevel` off the global exactly as
`World.update` does at `index.html:1866`, so no audio state is threaded through
parameters.

Two one-line insertions into `World`:

```js
// World.init(), after Band.init(this.scene);
Festival.init(this.scene, Q);

// World.update(), after Band.update(t);
Festival.update(t, dt);
```

`Q` is a module-level constant resolved once at boot, before `Engine.boot()`
calls `World.init()`. It reads `localStorage['rockgoofy.quality']`, defaults to
`'high'`, and expands to the counts in the table in section 4.7:

```js
const QUALITY = {
  low:  { farCrowd:0,    palms:16, phones:130, stars:200, wheelChase:false, glows:false },
  high: { farCrowd:4000, palms:36, phones:400, stars:500, wheelChase:true,  glows:true  }
};
const Q = QUALITY[localStorage.getItem('rockgoofy.quality') === 'low' ? 'low' : 'high'];
```

`buildPhones` in `World` also reads `Q.phones` rather than its current hardcoded
`N = 130`.

### 4.1 Sky and fog

Two palette constants are added beside the existing four:

```js
const C_DUSK    = 0x131a2e;   // zenith
const C_HORIZON = 0x2a1520;   // deep wine, where sky meets ground
```

The sky is a single inverted sphere:

- `SphereGeometry(300, 32, 20)` with a `ShaderMaterial`, `side: THREE.BackSide`,
  `depthWrite: false`, `fog: false`, `renderOrder: -1`.
- The fragment shader produces a three-stop vertical gradient from `C_HORIZON`
  through `C_DUSK` to a darkened `C_NAVY` at the zenith, plus a warm glow lobe
  aimed along −z so the brightest part of the horizon sits behind the stage.
- A `uGlow` uniform is driven by `G.bassLevel` at ±8% amplitude. Larger values
  read as a strobe rather than as atmosphere.

Stars are a `Points` cloud of 500 points confined to the upper hemisphere,
reusing the shared sprite returned by `Highway.initTextures()` — the same
texture already used by `buildPhones` (`index.html:1750`) and by the fx system.
Twinkle reuses the phase-array approach from `buildPhones`.

Two edits to existing code:

- **Delete** the back wall mesh at `index.html:1327`.
- **Retint and extend the fog.** `index.html:1197` becomes
  `new THREE.Fog(C_HORIZON, 40, 220)`, from `new THREE.Fog(C_NAVY, 26, 130)`.

The fog change is required, not cosmetic. The ferris wheel sits roughly 113
world units from a reverse-shot camera. Under the current fog it would be
painted `C_NAVY` while the sky horizon behind it is warm, and the silhouette
would dissolve into a color the sky does not contain. The fog color and the
shader's horizon stop must be the same constant.

Raising the fog far plane from 130 to 220 thins the atmospheric falloff on the
existing stage. The three haze sheets built at `index.html:1597` carry the
near-field air and should compensate, but their opacity values are a known
tuning knob for the implementation pass.

### 4.2 Skyline

Placed behind the crowd, z = +60 to +110, plus a flanking group beyond the
stage.

**Ferris wheel.** Centered at `(42, 8, +95)`, radius 22. Geometry is merged via
the existing `mergeParts` helper (`index.html:1010`): hub cylinder, 24 spokes,
two rim rings, 24 gondola boxes. One `Mesh` with a near-black
`MeshBasicMaterial` — fog supplies the silhouette. The mesh is parented to a
`Group` rotating on Z at 0.05 rad/s.

Wheel lights are a `Points` cloud of 72 points (24 gondola lamps, 48 rim lamps)
in warm amber, additive, parented to the same rotating `Group`. An index-based
sine gives a chase pattern.

The wheel is deliberately off-axis at x = +42. Centered, it reads as a logo;
off-axis, it reads as a place.

**Palms.** A merged geometry of one tapered trunk plus seven splayed fronds,
instanced 36 times with a near-black `MeshBasicMaterial`. Two groups:

- Field: z = +30 to +100, x = ±90.
- Flanking: x = ±48, z = −55 to −85. This group is visible past the truss
  towers in the existing stage-facing shots, so every shot benefits, not only
  the new ones.

**Second-stage glow.** Two additive planes at x = ±70, z = +70, one warm and
one cool, on slow independent opacity pulses. Two draw calls, and they carry
the idea that a festival is happening beyond this stage.

**Light towers.** Four slim silhouette masts with a blinking red aircraft lamp.
A scale cue at negligible cost.

### 4.3 Far crowd

One `InstancedMesh` of 4000, using a single merged body-plus-head geometry.
Arms are omitted: they do not read past roughly 30 units under fog, and
dropping them removes an entire instance buffer.

Placement is a wedge that widens with distance:

- `z` sampled as `18 + Math.pow(Math.random(), 0.7) * 54`, biasing density
  toward the front so the field thins naturally toward the back.
- `x = (Math.random() - 0.5) * (34 + (z - 18) * 1.9)`.

**The update writes one float per instance, every third frame.** Only the Y
translate at `A[o + 13]` changes; the remaining fifteen matrix entries are
written once at build time and never touched again. The near crowd loop at
`index.html:1930` writes roughly fifty floats per instance every frame — the
far crowd deliberately does not. Cost is about 1300 float writes per frame
against the near crowd's 60000.

This shortcut gets a `ponytail:` comment naming the ceiling and the upgrade
path: move the bob into a vertex shader if the CPU write ever profiles hot.

Instance colors derive from the existing `SHIRTS` and `SKINS` sets at
`index.html:1513`, lifted brighter. At this fog depth the current values render
as pure black.

### 4.4 Totems and flags

Thirty-four instances in the near crowd, z = −10 to +16, with poles standing
2.5 to 4.5 units above head height. Geometry is a merged pole cylinder plus a
sign plane, instanced, with per-instance color. Sway is a sine on Z rotation
scaled by `G.midLevel`. Thirty-four full matrix writes per frame is free.

A few instances use a taller pole and a narrower, longer sign to read as flags,
and sway further.

**The sign texture atlas is deliberately skipped.** `InstancedMesh` cannot
offset UVs per instance without a custom attribute and a shader patch. A flat
per-instance accent color drawn from crimson, bone, steel and amber, seen under
the existing bloom at that distance, reads as a totem. Add the atlas only if
the flat version looks wrong in practice.

### 4.5 Phone sea

`buildPhones` (`index.html:1750`) changes `N` from 130 to 400, seeding 60% from
near-crowd positions and 40% from far-crowd positions. The existing twinkle
logic is untouched.

This is one constant and one branch, and it is the highest impact-per-line
change in the spec. The phone sea is the subject of the reverse shot.

### 4.6 Reverse shots

The stage deck top is at y = −2.2 (`−3.4 + 1.2`) and its front edge at
z = −17 (`−30 + 13`), from the deck placement at `index.html:1323`. Two entries are
appended to `SHOTS`:

```js
{ n:'reverse', fov:62, a:[-3.0,-1.0,-17.5,  2.0,-3.0, 30.0],
                       b:[ 3.0,-0.4,-19.0, -2.0,-2.4, 36.0], d:[4.0,6.5] },
{ n:'skyline', fov:50, a:[ 0.0, 9.0,-22.0, 14.0, 2.0, 70.0],
                       b:[ 6.0,11.0,-24.0, 22.0, 4.0, 80.0], d:[4.0,6.0] },
```

`SHOT_FOCUS` (`index.html:2338`) gains `reverse: [0, -4, 10]`. Without it the
shot falls back to `[0, -1, -26]` and the follow spot points at a stage that is
behind the camera; with it, the spot rakes the pit.

`Director.bag` shuffles all shots with equal weight, so two of eleven entries
means reverse shots appear about 18% of the time. If that proves too frequent,
weight the bag.

Two properties of the existing code make this cheap. First, crowd bodies are
yaw-symmetric — a cylinder torso and a sphere head, with no face — so being
viewed from the stage requires no geometry change. Second, the blinders at
`index.html:1622` fire from the truss toward the crowd, which means during a
reverse shot they light the subject rather than the lens.

One risk: `World.render()` composites the highway over frame center under a
locked camera regardless of the venue shot. If the crowd behind the highway
reads as visual noise during a reverse shot, bias the shot's camera so the
densest crowd falls in the outer thirds.

### 4.7 Quality toggle

Stored under its own `localStorage` key, `rockgoofy.quality`. It is not folded
into the `rockgoofy.binds.v1` record used by `Binds` (`index.html:2692`);
mixing unrelated settings into a bindings blob causes migration pain later, and
a separate key costs two lines.

The UI is one row in the existing setup panel with LOW and HIGH buttons, styled
after the difficulty selector already present there.

Applying a change writes the value and calls `location.reload()`.
`Engine.boot()` at `index.html:3231` runs `World.init()` at page load, before
the menu is shown, and `InstancedMesh` counts are fixed at construction.
Anything other than a reload requires a teardown-and-rebuild system that
nothing else in this file needs.

| Setting | LOW | HIGH |
| --- | --- | --- |
| Far crowd | 0 | 4000 |
| Palms | 16 | 36 |
| Phones | 130 | 400 |
| Stars | 200 | 500 |
| Wheel lights | static | chase |
| Second-stage glows | off | on |
| Sky, skyline silhouette, totems | on | on |

Sky, skyline silhouette and totems remain enabled in LOW. They cost almost
nothing and they are the substance of the change.

**Default is HIGH.** A plain first run undercuts the purpose of the work; a
stuttering one is worse, but recoverable in two clicks.

## 5. Performance budget

Per frame, at HIGH:

| Item | Cost |
| --- | --- |
| Near crowd, 1200 | ~60000 float writes (unchanged) |
| Far crowd, 4000 | ~1300 float writes, every 3rd frame |
| Sky dome | 1 mesh, no per-frame update |
| Ferris wheel | 1 merged mesh, 1 group rotation |
| Wheel lights | 72 points, index-sine |
| Palms | 1 instanced mesh, static |
| Totems | 34 full matrix writes |
| Phones | 400 points (was 130) |

Draw calls added: 8 at HIGH, 5 at LOW. One mesh deleted (the back wall).

## 6. Verification

The project is a single-file browser game with no test framework, and adding
one is out of scope.

The only non-trivial logic in this spec is the far-crowd placement math, which
gets one self-check of roughly ten lines, callable from the console:

- Every one of the 4000 generated positions falls inside the intended wedge
  bounds.
- No instance lands in front of the barricade line at z = −14
  (`index.html:1709`).

Everything else in this spec is visual and is verified by looking at it. The
specific visual checks for the implementation pass:

1. No horizon seam between the sky dome and the fog at any camera position in
   the shot list.
2. The ferris wheel silhouette stays legible against the sky rather than
   dissolving into it — this is the fog-color check.
3. The existing stage-facing shots have not regressed after the fog far plane
   moved from 130 to 220.
4. The far crowd's Y-bob does not visibly strobe at its every-third-frame
   update rate.
5. LOW quality holds 60 FPS on an integrated GPU.

## 7. Estimated size

Roughly 430 new lines for the `Festival` module, about 12 changed lines in
`World`, 2 added entries in `SHOTS` plus one in `SHOT_FOCUS`, and about 25
lines of UI for the quality toggle.

## 8. Open tuning knobs

Three values are chosen on judgment and are expected to need adjustment once
visible:

1. **Haze opacity**, after the fog far plane moves to 220.
2. **Reverse-shot frequency**, currently 2 of 11 shots at equal weight.
3. **Far-crowd color lift**, which trades silhouette purity against the field
   going pure black under fog.
