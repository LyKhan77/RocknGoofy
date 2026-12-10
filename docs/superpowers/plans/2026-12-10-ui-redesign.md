# UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the settings-dump main menu with the "Festival Fence" poster menu plus a separate Options screen. Add a "Soundcheck" boot loading screen that waits for real work, restyle the song loading screen, and restyle the Set List as a cassette tape rack.

**Architecture:** Vanilla TypeScript DOM views wired through the existing `EventBus`, following the pattern in `src/ui/setlistScreen.ts`:
- one class per screen;
- `screen:show` to switch screens;
- window `keydown` gated on visibility;
- `input:padNav` / `input:padConfirm` / `input:padBack` for the gamepad.

Testable logic goes into pure functions with Vitest unit tests (node environment, no DOM). DOM behavior is covered by the Playwright smoke test.

**Tech Stack:** TypeScript, Vite, three r174, Vitest (node env), Playwright (serves `dist`, so build before e2e).

**Spec:** `docs/superpowers/specs/2026-12-10-ui-redesign-design.md` (approved 2026-12-10). Mockups are in the spec header link.

## Global Constraints

- **Dependencies and assets:** no new dependency; no new file under `public/assets/` (the manifest validator rejects uncataloged files).
- **DOM IDs:** IDs read by `ScreenManager` / e2e stay. Elements may move.
  - Menu: `#btnSetlist #btnDemo #btnPick #drop #filename #file #btnBand #btnGear #btnTutorial #btnCalibrate #btnCredits`.
  - Settings: `#diffRow #schemeRow #offset #offsetVal #qualRow #qualHint #volMusic #volSfx #volVoice #btnReduceFlash #btnReduceShake #btnSubtitles #btnLocale #btnPad`.
- **Styling:** tokens from `src/ui/tokens.css` only (`--ink --ink-2 --magenta --volt --cyan --paper --danger --chrome`, Anton/Barlow, `--border-ink`, `--shadow-*`). Hard offset shadows are allowed.
- **Rotation:** posters −2.5°…+2.5°, stickers ≤ 5°.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` removes:
  - hover transforms/rotations;
  - the poster entrance;
  - reel spin;
  - EQ bars.

  The boot active-row pulse is ≤ 1.2 Hz.
- **No fake waiting:** loading screens never wait a minimum time. Progress counts only finished tasks.
- **Copy:** UI copy is English, verbatim from the spec where quoted. Docs and `TODO.md` are in Bahasa Indonesia.
- **Per task:**
  - `npm test`, `npm run build`, `npx playwright test` all green;
  - `CHANGELOG.md` `[Unreleased]` updated;
  - `TODO.md` overwritten in full (project rule).
- **Commits:** every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.
- **Version:** bumped to `0.3.0` in the last task only.

## Review Focus

1. **Creating the `AudioContext` before a user gesture** (SFX decode during boot) must not log a console *error*. The existing e2e `expect(errors).toEqual([])` pins it (Task 3). If Chrome logs it as an error, defer `preloadCoreSfx` until after the gate.
2. **A GLB that 404s, or a `compileAsync` that never settles,** must not freeze boot. The row shows `skipped` and the gate still opens (Task 3 unit tests: reject and timeout).
3. **Clicking empty backdrop on Options or the menu, then pressing Esc / arrows,** must still work. Use window-level `keydown` gated on visibility, not focus-scoped (Task 1 e2e).
4. **At the e2e viewport 1036×695:**
   - the scaled poster cluster must not scroll;
   - every poster must receive its own click at its center (no overlap from rotation/scale or the fence layer).

   Task 2 e2e covers this with `elementFromPoint` per poster.
5. **Leaving the Set List, or a refused/failed preview,** must stop the reels. Only the audio `playing` event adds `.playing`; `stopPreview()` removes it (Task 5 e2e).

---

### Task 1: Options screen and settings move

**Files:**
- Create: `src/ui/optionsScreen.ts`
- Modify:
  - `index.html` (menu panels 2–3, new `#optionsScreen`)
  - `src/core/eventBus.ts` (`ScreenId`)
  - `src/ui/screens.ts` (screens record)
  - `src/ui/padScreen.ts:159` (return target)
  - `src/main.ts` (construct view)
  - `src/styles/main.css`
- Test: `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces:
  - `ScreenId` gains `'options'`.
  - `class OptionsScreenView { constructor(bus: EventBus) }`.
  - DOM: `#optionsScreen`, `#btnOptions` (temporarily in the old menu panel 3; Task 2 moves it to the fence stencil), `#btnOptionsBack`.

- [ ] **Step 1: Update the e2e flow first (RED)**

In `tests/e2e/smoke.spec.ts`, before the Accessibility toggles, open Options. Then return to the menu before `#btnGear`. The quality loop and the `#volMusic` fill move inside an Options visit. Add this backdrop/Esc check:

```ts
await page.click('#btnOptions');
await expect(page.locator('#optionsScreen')).toBeVisible();
// ...existing #btnReduceFlash / #btnReduceShake / #btnLocale assertions...
await page.mouse.click(4, 4);
await page.keyboard.press('Escape');
await expect(page.locator('#menu')).toBeVisible();
```

Run: `npm run build && npx playwright test`
Expected: FAIL at `#btnOptions` (element not found).

- [ ] **Step 2: Move the settings into `#optionsScreen`**

Add `<div class="screen hidden" id="optionsScreen">` in `index.html` after the Set List screen:
- metal title `Options`;
- one column of `.panel` groups with `h2` headings `Gameplay`, `Video`, `Audio`, `Accessibility`, `Controls`.

Move these elements with their IDs unchanged:

| Group | Elements |
|---|---|
| Gameplay | `#diffRow`, `#schemeRow`, the Sync label with `#offset` and `#offsetVal` |
| Video | `#qualRow`, `#qualHint` |
| Audio | Music/SFX/Voice labels with `#volMusic`, `#volSfx`, `#volVoice` |
| Accessibility | `#btnReduceFlash`, `#btnReduceShake`, `#btnSubtitles`, `#btnLocale` |
| Controls | `#btnPad`, plus the gameplay hint block (sustain, Amp Dial 10+, Esc/R, 5 gem shapes) |

End the screen with `<button id="btnOptionsBack">Back</button>`.

In the menu, replace the moved controls with `<button id="btnOptions">Options</button>` in panel 3, next to `#btnBand`.

- [ ] **Step 3: Implement `OptionsScreenView` in `src/ui/optionsScreen.ts`**

- `#btnOptions` → `audio:uiClick` + `screen:show` `'options'`.
- `#btnOptionsBack`, window `keydown` `Escape`, and `input:padBack` → `audio:uiClick` + `screen:show` `'menu'`. Only while the screen is visible.
- `input:padNav`:
  - `dy` moves focus through `#optionsScreen` `button, input` in DOM order (clamped);
  - `dx` on a focused `input[type=range]` calls `stepUp()`/`stepDown()` and dispatches `input`.
- `input:padConfirm` clicks the focused button inside the screen.
- On `screen:show` `'options'`: `requestAnimationFrame` → focus the first button if focus is outside the screen.

Also:
- `ScreenId` gains `'options'`.
- `ScreenManager` record adds `options: el('optionsScreen')`.
- `main.ts` constructs `new OptionsScreenView(bus)` next to `SetlistScreenView`.
- `padScreen.ts:159` returns to `'options'` (Controllers now opens from Options).

- [ ] **Step 4: Style**

`#optionsScreen` reuses `.panel`. Add a max-width 760px column and a gap. It must fit 1036×695 with the screen's existing `overflow-y: auto`. Delete the now-empty `.menuGrid`/`.menuWide` rules only if no markup uses them.

- [ ] **Step 5: Verify**

Run: `npm test && npm run build && npx playwright test`
Expected: unit tests unchanged (all pass); e2e 1 passed.

- [ ] **Step 6: Docs and commit**

- `CHANGELOG.md` `[Unreleased]` → `### Added`: "Options screen (gameplay, video, audio, accessibility, controls)". `### Changed`: "Settings moved off the main menu into Options".
- Overwrite `TODO.md`: new phase "Fase 4 — UI Redesign", 6 slices, Slice 1 done with evidence.

```bash
git add index.html src tests CHANGELOG.md TODO.md
git commit -m "feat(ui): options screen; settings leave the main menu"
```

---

### Task 2: Festival Fence menu and menu camera shot

**Files:**
- Create:
  - `src/ui/menuFence.ts`
  - `src/styles/menuFence.css` (imported from `src/styles/main.css` like `tokens.css`)
  - `tests/unit/menuFence.test.ts`
  - `tests/unit/director.test.ts`
- Modify:
  - `index.html` (`#menu` content)
  - `src/render/director.ts`
  - `src/ui/setlistScreen.ts:41` (`#setlistCount` text)
  - `src/main.ts`
  - `src/styles/main.css` (`#menu` rules)
  - `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `#btnOptions` (Task 1).
- Produces:

```ts
export type PosterId = 'btnSetlist' | 'btnDemo' | 'btnPick' | 'btnBand' | 'btnGear' | 'btnOptions' | 'btnTutorial' | 'btnCalibrate' | 'btnCredits';
export type NavDir = 'left' | 'right' | 'up' | 'down';
export function nextPoster(from: PosterId, dir: NavDir): PosterId; // returns `from` when no neighbor
export function fitScale(w: number, h: number): number;            // Math.min(w / 1280, h / 720)
export class MenuFenceView { constructor(bus: EventBus) }
// director.ts
export const MENU_SHOT: { fov: number; pos: readonly [number, number, number]; look: readonly [number, number, number] };
```

- [ ] **Step 1: Write the failing unit tests**

`tests/unit/menuFence.test.ts`:

```ts
expect(fitScale(1280, 720)).toBe(1);
expect(fitScale(1036, 695)).toBeCloseTo(0.809, 3);
expect(fitScale(1920, 1080)).toBe(1.5);
expect(nextPoster('btnSetlist', 'right')).toBe('btnDemo');
expect(nextPoster('btnSetlist', 'left')).toBe('btnSetlist');
expect(nextPoster('btnDemo', 'down')).toBe('btnBand');
expect(nextPoster('btnPick', 'down')).toBe('btnOptions');
expect(nextPoster('btnGear', 'down')).toBe('btnTutorial');
// every non-self move has a way back
for (const [from, dir, back] of [['btnDemo','right','left'],['btnPick','right','left'],['btnBand','up','down']] as const)
  expect(nextPoster(nextPoster(from, dir), back)).toBe(from);
```

`tests/unit/director.test.ts`: create a `Director` and a `PerspectiveCamera`. Call `update(0.016, cam, { phase: 'menu', reduceShake: false, strobe: 0, bassLevel: 0 } as GameState)` twice. Expect:
- `cam.position.toArray()` to equal `MENU_SHOT.pos` (`toBeCloseTo` per axis, 5 digits);
- `cam.fov === MENU_SHOT.fov`.

Run: `npx vitest run tests/unit/menuFence.test.ts tests/unit/director.test.ts`
Expected: FAIL (module / export not found).

- [ ] **Step 2: Implement `MENU_SHOT` + the menu branch in `Director.update`**

Behavior:
- When `store.phase === 'menu'`: set `camera.fov` / position / lookAt to `MENU_SHOT` with no sway or shake, call `updateProjectionMatrix` only when fov changes, and return.
- Otherwise: current behavior unchanged.

Starting values: `fov: 50, pos: [0, -2.0, 22.0], look: [0, 6.0, -30.0]`. They must frame the truss + LED wall in the top third, above the fence. Tune them by screenshot in Step 6. Keep the unit test reading `MENU_SHOT`, not literals.

- [ ] **Step 3: Implement `nextPoster` / `fitScale` / `MenuFenceView` in `src/ui/menuFence.ts`**

Neighbor table (from the D2 mockup):

| From | left | right | up | down |
|---|---|---|---|---|
| btnSetlist | — | btnDemo | — | — |
| btnDemo | btnSetlist | btnPick | — | btnBand |
| btnBand | btnSetlist | btnOptions | btnDemo | — |
| btnPick | btnDemo | btnGear | — | btnOptions |
| btnOptions | btnBand | btnTutorial | btnPick | — |
| btnGear | btnPick | — | — | btnTutorial |
| btnTutorial | btnOptions | btnCalibrate | btnGear | btnCredits |
| btnCalibrate | btnTutorial | — | btnGear | btnCredits |
| btnCredits | btnOptions | — | btnTutorial | — |

`MenuFenceView`:
- sets `#posterStage.style.scale = String(fitScale(innerWidth, innerHeight))` on construct and on `resize`;
- window `keydown` arrows (menu visible only) → focus `nextPoster(activeId, dir)`. If the active element is not a poster, focus `btnSetlist`. Call `preventDefault`.
- `input:padNav` → same with `dx`/`dy` mapped to a direction;
- `input:padConfirm` → click the focused poster;
- `screen:show` `'menu'` → `requestAnimationFrame` focus `#btnSetlist` if focus is outside `#menu`.

- [ ] **Step 4: Rebuild `#menu` markup + `menuFence.css`**

Follow mockup D2 at a 1280×720 design size.

`#menu` styling:
- no `.screen` dark background, no padding, no scroll;
- logo `<h1 id="title">ROCK &amp; GOOFY!!!</h1>` centered at top 78px, Anton 96px volt, `text-shadow: 5px 5px 0 #000`.

`.fence` (full-bleed):
- `top: 32%`, bottom 0;
- `border-top: 6px solid #000`;
- background: `radial-gradient(ellipse at 28% 0%, rgba(255,246,200,.16), transparent 45%)`, `radial-gradient(ellipse at 74% 0%, rgba(25,227,255,.14), transparent 45%)`, `repeating-linear-gradient(90deg, #17121b 0 318px, #000 318px 320px)`.

`#posterStage`: `position: absolute; width: 1280px; height: 720px; left: 50%; bottom: 0; translate: -50% 0; transform-origin: bottom center`.

Posters inside `#posterStage` (absolute, values from the mockup):

| Element | left | top | w × h | rotate | Background / content |
|---|---|---|---|---|---|
| `#btnSetlist` | 50 | 255 | 400×430 | −2° | Magenta halftone top 170px + paper body. "TONIGHT!", `<span id="setlistCount">`, "WARM-UP · MAIN · HEADLINER · ENCORE", featuring line from the spec, 110px volt "PLAY" stamp |
| `#btnDemo` | 480 | 262 | 250×190 | 2° | Volt. "QUICK RIFF" / "No ticket needed. One riff, straight to the stage." |
| `#btnBand` | 480 | 482 | 250×190 | −2.5° | Magenta. "BAND LINEUP" / "Auditions daily. Swap outfits, hair and instruments." |
| `#btnPick` | 760 | 252 | 260×300 | −1.5° | Cyan. "OPEN MIC NIGHT" / "Bring your own MP3 or WAV. Auto-charted, stays on your machine." Contains `#drop` (dashed, text "DROP A SONG FILE HERE") and `#filename` |
| `#btnGear` | 1045 | 268 | 200×220 | 2.5° | Paper. "GEAR & PICKS" / "Pawn shop is open. Guitars, picks and neck skins." |
| `#btnOptions` | 770 | 588 | — | — | Stencil "OPTIONS" Anton 50px paper + "SOUND · VIDEO · CONTROLS" |
| `#btnTutorial` | 1050 | 520 | — | −4° | Sticker, volt |
| `#btnCalibrate` | 1150 | 548 | — | 5° | Sticker, paper |
| `#btnCredits` | 1060 | 590 | — | 2° | Sticker "CREDITS & AI", magenta |
| hint plate | 1045 | 650 | 200 | −1° | "ARROWS · ENTER · ESC" |

States:
- `.poster:hover, .poster:focus-visible` → `rotate: 0deg; scale: 1.04; z-index: 5`, transition 220ms `cubic-bezier(.2,1.3,.4,1)`, plus a 3px volt focus ring.
- `#drop.over` → dashed volt.
- `#menu:not(.hidden) #posterStage` → animation `translateY(110%) → 0` over 300ms ease-out.
- Reduced motion: no transforms/animation.

Other changes:
- Delete the dead old-header CSS (`.brandHeader`, `#subtitle`, `.eqBars`) and restyle `#title`. No TS reads them.
- Make sure no element inside a `<button>` is interactive. `#drop` is a `<span>`; its click/drag handlers stay in `ScreenManager`.
- `#btnPick` click still opens the picker. Drop the duplicate `#drop` onclick if it now double-fires.
- `setlistScreen.ts:41` writes `` `${BUILTIN_SONGS.length}-SONG SET` ``.
- `main.ts` constructs `new MenuFenceView(bus)`.

- [ ] **Step 5: e2e (no scroll + every poster clickable)**

After `#menu` is visible in `smoke.spec.ts`, replace the `#btnDemo` `elementFromPoint` check with a loop over all 9 `PosterId`s. Each must:
- satisfy `btn.contains(elementFromPoint(center))`;
- have `#menu` with `scrollHeight <= clientHeight`.

Run: `npm test && npm run build && npx playwright test`
Expected: all unit tests pass; e2e 1 passed.

- [ ] **Step 6: Visual check**

Run the built app (`npx vite preview`). Take Playwright screenshots of the menu at 1036×695, 1280×720, and 1920×1080 into the scratchpad. Check:
- the stage top is visible above the fence;
- no poster text is clipped;
- the logo does not collide with posters.

Tune `MENU_SHOT` until the truss/LED wall sits in the top third.

- [ ] **Step 7: Docs and commit**

- CHANGELOG `### Changed`: "Main menu redesigned as a festival-fence poster wall with keyboard and gamepad navigation; menu camera holds a fixed shot of the stage".
- Overwrite `TODO.md` (Slice 2 done, screenshot paths).

```bash
git add index.html src tests CHANGELOG.md TODO.md
git commit -m "feat(menu): festival fence poster menu with pad/keyboard nav and fixed menu shot"
```

---

### Task 3: Boot "Soundcheck" screen

**Files:**
- Create:
  - `src/ui/bootTasks.ts`
  - `src/ui/bootScreen.ts`
  - `src/ui/tips.ts`
  - `tests/unit/bootTasks.test.ts`
- Modify:
  - `src/venue/props.ts:98-157` (`ready`)
  - `src/venue/stage.ts:12,31` (`propsReady`)
  - `src/audio/context.ts:164-178` (`preloadCoreSfx` returns a Promise)
  - `src/core/eventBus.ts` (`ScreenId` `'boot'`)
  - `src/ui/screens.ts` (record)
  - `index.html` (`#bootScreen`)
  - `src/main.ts:638-644` (routing)
  - `src/styles/main.css`
  - `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces:

```ts
// src/ui/bootTasks.ts
export type BootStatus = 'pending' | 'active' | 'done' | 'skipped';
export interface BootTask { id: string; run: () => Promise<unknown> }
export function runBootTasks(
  tasks: readonly BootTask[],
  onChange: (statuses: readonly BootStatus[], progress: number) => void,
  timeoutMs?: number, // default 10_000
): Promise<BootStatus[]>;
export function litSegments(progress: number, segments?: number): number; // default 20, Math.round(progress * segments)
// VenueProps
readonly ready: Promise<void>;     // resolves after every GLB template swap (or null result) finished
// VenueStage
get propsReady(): Promise<void>;
// AudioEngine
preloadCoreSfx(): Promise<void>;   // Promise.all of the existing fetchAndDecode calls
// src/ui/bootScreen.ts
export class BootScreenView {
  constructor(bus: EventBus);
  render(statuses: readonly BootStatus[], progress: number): void;
  waitForGate(): Promise<void>; // enables #btnBootGate; resolves on first keydown | pointerdown | input:padConfirm
}
```

- [ ] **Step 1: Write the failing tests** (`tests/unit/bootTasks.test.ts`)

```ts
it('runs in order and reports progress', async () => {
  const seen: string[] = [];
  const log: [string[], number][] = [];
  const r = await runBootTasks(
    ['a', 'b'].map((id) => ({ id, run: async () => void seen.push(id) })),
    (s, p) => log.push([[...s], p]),
  );
  expect(seen).toEqual(['a', 'b']);
  expect(r).toEqual(['done', 'done']);
  expect(log.at(-1)).toEqual([['done', 'done'], 1]);
  expect(log.some(([s]) => s[0] === 'active')).toBe(true);
});
it('skips a rejecting task and continues', async () => {
  const r = await runBootTasks([{ id: 'x', run: () => Promise.reject(new Error('404')) }, { id: 'y', run: async () => {} }], () => {});
  expect(r).toEqual(['skipped', 'done']);
});
it('skips a task past the timeout', async () => {
  const r = await runBootTasks([{ id: 'hang', run: () => new Promise(() => {}) }], () => {}, 20);
  expect(r).toEqual(['skipped']);
});
it('lights LED segments from progress', () => {
  expect(litSegments(0)).toBe(0);
  expect(litSegments(0.5)).toBe(10);
  expect(litSegments(1)).toBe(20);
});
```

Run: `npx vitest run tests/unit/bootTasks.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 2: Implement `runBootTasks` / `litSegments`**

Sequential `await` with `Promise.race([task.run(), timeout])`. Any rejection or timeout → `'skipped'`. Call `onChange` once when a task becomes `active` and once when it ends. `progress` = settled count / total. Clear the timeout timer after each task.

Run: `npx vitest run tests/unit/bootTasks.test.ts`
Expected: PASS.

- [ ] **Step 3: Readiness hooks**

- `VenueProps.ready`: `Promise.all` of the existing `loadTemplate(...).then(swap)` chains (an empty list resolves at once). Returns `void`.
- `VenueStage.propsReady` returns `this.props.ready`.
- `AudioEngine.preloadCoreSfx` returns `Promise.all(ids.map(fetchAndDecode)).then(() => {})`. Existing `void` callers in `session.ts:107,161` are unaffected.

- [ ] **Step 4: `#bootScreen` markup + `BootScreenView`**

Markup (`index.html`, first screen, not hidden by default; copy from the spec):
- `h1` "SOUNDCHECK";
- `p` "Check one, two. The crew is getting the stage ready.";
- an `<ul id="bootRows">` with 4 `li[data-task]`:

| data-task | Row text | Tag |
|---|---|---|
| fonts | Hanging the banners | FONTS |
| props | Rigging the amp stacks | GLB PROPS |
| shaders | Warming up the lights | SHADER COMPILE |
| sfx | Arming the sound effects | AUDIO BUFFERS |

- `<div id="bootMeter" role="progressbar" aria-valuemin="0" aria-valuemax="100">` with 20 `<i>` segments;
- `<button id="btnBootGate" disabled>PRESS ANY KEY TO PLUG IN</button>`;
- a `<p id="bootTip">`;
- inline SVG mic stand under a spotlight cone (static, `aria-hidden`).

`BootScreenView.render`:
- sets `li.dataset.status`;
- lights the first `litSegments(progress)` segments (`.lit`). Color comes from the segment index: cyan for 0–7, volt for 8–12, magenta for 13–19.
- sets `aria-valuenow`.

The tip is `randomTip()` from a new `src/ui/tips.ts`, which exports `TIPS: readonly string[]` and `randomTip(): string`. The lines are:
- "Hold through the glowing tails on sustain notes."
- "Push the Amp Dial to 10+ for OVERDRIVE: 2x multiplier and lightning."
- "Esc pauses, R restarts the song."

CSS:
- `li[data-status=active]` pulses opacity at 900ms (≤ 1.2 Hz);
- `done` shows a cyan check box (inline SVG via CSS mask or `::before`, not a Unicode glyph);
- `skipped` shows a dim strike-through.

- [ ] **Step 5: Wire boot in `main.ts`**

Replace the routing block at `main.ts:638-644`. Keep `startMainLoop` as is (the boot screen is opaque).

```ts
bus.emit('screen:show', { screen: 'boot' });
const boot = new BootScreenView(bus);
await runBootTasks([
  { id: 'fonts', run: () => document.fonts.ready },
  { id: 'props', run: () => sceneHost.stage.propsReady },
  { id: 'shaders', run: async () => {
      await sceneHost.renderer.compileAsync(sceneHost.venueScene, sceneHost.cineCam);
      await sceneHost.renderer.compileAsync(sceneHost.playScene, sceneHost.playCam);
  } },
  { id: 'sfx', run: () => audio.preloadCoreSfx() },
], (s, p) => boot.render(s, p));
await boot.waitForGate();
void audio.init().resume();
bus.emit('audio:uiClick');
// then the existing photo / band / menu routing
```

If `main` is not `async`, wrap this in an `async` IIFE after `startMainLoop`.

Also: `ScreenId` gains `'boot'`; `ScreenManager` record adds `boot: el('bootScreen')`.

- [ ] **Step 6: e2e**

At the top of `smoke.spec.ts` after `goto`:

```ts
await expect(page.locator('#bootScreen')).toBeVisible();
await expect(page.locator('#btnBootGate')).toBeEnabled({ timeout: 30_000 });
await page.keyboard.press('Space');
await expect(page.locator('#photoScreen')).toBeVisible();
```

The final `expect(errors).toEqual([])` must stay green (Review Focus 1).

Run: `npm test && npm run build && npx playwright test`
Expected: all pass.

- [ ] **Step 7: Visual check, docs, commit**

- Screenshot boot mid-run and gate-ready at 1280×720.
- CHANGELOG `### Added`: "Soundcheck boot screen: waits for fonts, 3D props, shader compile and sound effects, then PRESS ANY KEY unlocks audio".
- Overwrite `TODO.md`.

```bash
git add index.html src tests CHANGELOG.md TODO.md
git commit -m "feat(boot): soundcheck boot screen with real load tasks and audio gate"
```

---

### Task 4: Song loading in Soundcheck style

**Files:**
- Create:
  - `src/ui/loadingSteps.ts`
  - `tests/unit/loadingSteps.test.ts`
- Modify:
  - `index.html` (`#loading`)
  - `src/ui/screens.ts:48-51` (`loading:progress`)
  - `src/styles/main.css:641-665`

**Interfaces:**
- Produces: `export function pushLoadingStep(steps: readonly string[], text: string): string[]`. It returns a new array with `text` appended, unless `text` equals the last entry.
- Consumes: `randomTip()` from `src/ui/tips.ts` (Task 3).

- [ ] **Step 1: Failing test**

```ts
expect(pushLoadingStep([], 'A')).toEqual(['A']);
expect(pushLoadingStep(['A'], 'A')).toEqual(['A']);
expect(pushLoadingStep(['A'], 'B')).toEqual(['A', 'B']);
```

Run: `npx vitest run tests/unit/loadingSteps.test.ts`
Expected: FAIL.

- [ ] **Step 2: Implement `pushLoadingStep`; run the test**

Expected: PASS.

- [ ] **Step 3: Restyle `#loading` and the progress handler**

Markup:
- `h1` "CHARTING THE RIFF" (volt, Anton);
- `<ul id="loadSteps">`;
- the existing `#barOuter > #barFill` (kept);
- `#loadTxt` kept but visually hidden (`.sr-only`, still used for screen readers);
- `<p id="loadTip">`.

`ScreenManager`:
- keep `private loadSteps: string[] = []`;
- on `screen:show` `'loading'`, reset it and set a random tip;
- on `loading:progress`, set `loadSteps = pushLoadingStep(loadSteps, text)` and re-render `#loadSteps`: all `li` `data-status="done"` except the last (`active`). Same visuals as the boot rows.

`#barFill`: `background: repeating-linear-gradient(90deg, var(--volt) 0 22px, transparent 22px 27px)`, keeping the width from `pct`.

- [ ] **Step 4: Verify + visual**

Run: `npm test && npm run build && npx playwright test`
Expected: all pass.

Screenshot `#loading` during a song load (Playwright: click Set List → Play, capture before `#hud.on`).

- [ ] **Step 5: Docs and commit**

- CHANGELOG `### Changed`: "Song loading screen shows each loading step and a segmented meter".
- Overwrite `TODO.md`.

```bash
git add index.html src tests CHANGELOG.md TODO.md
git commit -m "feat(loading): soundcheck-style song loading steps"
```

---

### Task 5: Set List "Tape Rack"

**Files:**
- Modify:
  - `src/ui/setlistScreen.ts` (row markup, stars, `select`, preview events)
  - `index.html` (`#setDetail` cassette, Play label)
  - `src/styles/main.css` (`#setlist`, `#setDetail` rules)
  - `tests/unit/songCatalog.test.ts` or a new `tests/unit/setlistScreen.test.ts`
  - `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `export function reelDuration(bpm: number): string` in `src/ui/setlistScreen.ts`. It returns `` `${(240 / bpm).toFixed(2)}s` `` (4 beats per reel turn).
- Consumes: existing `select()`, `playPreview()`, `stopPreview()`. All IDs and behaviors stay.

- [ ] **Step 1: Failing test** (`tests/unit/setlistScreen.test.ts`)

```ts
expect(reelDuration(120)).toBe('2.00s');
expect(reelDuration(148)).toBe('1.62s');
expect(reelDuration(78)).toBe('3.08s');
```

Run: `npx vitest run tests/unit/setlistScreen.test.ts`
Expected: FAIL (export missing). `setlistScreen.ts` only touches the DOM inside the constructor, so importing it in the node test env is safe.

- [ ] **Step 2: Implement `reelDuration`; run the test**

Expected: PASS.

- [ ] **Step 3: Rows become cassettes**

In `renderList`:
- `btn.dataset.tier = song.tier`;
- the star span holds `song.stars` inline SVG stars (5-point path from the mockup, `aria-hidden`), keeping the existing `aria-label`.

CSS (tier color via `[data-tier=warmup|main|headliner|encore]` → `--cyan|--volt|--magenta|--danger`):
- `.setSong`: square-cornered paper box with a 3px ink border. The tier stripe is a 10px `::before` block at the left edge with its own 3px ink right border, like the mockup's label stripe. Anton title, Barlow band, tabular-nums BPM. The list background is the dark rack (`--ink` with a 8px wood-brown left edge).
- `.setSong:hover, .setSong:focus-visible`: `transform: translateX(28px) rotate(-1.2deg)`, `box-shadow: var(--shadow-md)`, 240ms `cubic-bezier(.2,1.5,.4,1)`.
- `.setSong[aria-current=true]`: `translateX(56px)` + `outline: 3px solid var(--magenta)`.
- `.setTier` uses the tier color text + a rule line.
- Add `overflow-x: visible` / padding-right ≥ 60px so ejected tapes are not clipped.

- [ ] **Step 4: Cassette in the detail panel**

Above `#setDetailTitle`, add `<div id="setCassette" aria-hidden="true">`:
- a label with `#setCassetteTitle`, `#setCassetteBand`, and a tier-colored strip;
- an inline SVG with two `g.reel`.

Also:
- An EQ element `#setPreviewEq` (4 `<i>`) next to `#setPreviewHint`.
- `#btnSetPlay` text "INSERT TAPE & PLAY".
- `select()`:
  - fills the cassette title and band;
  - sets `#setCassette` `dataset.tier`;
  - sets `#setDetail.style.setProperty('--reel-dur', reelDuration(meta.bpm))`.
- `playPreview()`: `a.addEventListener('playing', () => el('setDetail').classList.add('playing'))`.
- `stopPreview()`: `el('setDetail').classList.remove('playing')`.

CSS:
- `.reel { animation: spin var(--reel-dur) linear infinite; animation-play-state: paused; transform-box: fill-box; transform-origin: center }`;
- `#setDetail.playing .reel, #setDetail.playing #setPreviewEq i { animation-play-state: running }`.

- [ ] **Step 5: e2e**

In the Set List block:

```ts
await expect(songs.first()).toHaveAttribute('data-tier', 'warmup');
await expect(page.locator('#btnSetPlay')).toHaveText('INSERT TAPE & PLAY');
```

After the `Escape` back to the menu:

```ts
await expect(page.locator('#setDetail')).not.toHaveClass(/\bplaying\b/);
```

The existing tests also check `.setTitle` text, so keep that span and class.

Run: `npm test && npm run build && npx playwright test`
Expected: all pass.

- [ ] **Step 6: Visual check, docs, commit**

- Screenshot Set List at 1036×695 and 1280×720 (hover one tape, one selected, preview playing).
- CHANGELOG `### Changed`: "Set List restyled as a cassette tape rack; tapes slide out on hover and the deck reels spin at the song's tempo during preview".
- Overwrite `TODO.md`.

```bash
git add index.html src tests CHANGELOG.md TODO.md
git commit -m "feat(setlist): tape rack restyle with tempo-synced reels"
```

---

### Task 6: QC and release 0.3.0

**Files:**
- Modify:
  - `package.json` / `package-lock.json` (version)
  - `CHANGELOG.md`
  - `TODO.md`
  - `docs/superpowers/specs/2026-12-10-ui-redesign-design.md` (status line)

- [ ] **Step 1: Full verification**

Run: `npm test && npm run build && npx playwright test --repeat-each 2 --workers 1`
Expected: all unit tests pass; e2e 2 passed.

- [ ] **Step 2: Reduced-motion pass**

Playwright `page.emulateMedia({ reducedMotion: 'reduce' })`. Screenshot menu, boot, and Set List. Check:
- posters are not animated on entrance;
- tapes do not move on hover (highlight only);
- reels are static.

- [ ] **Step 3: Release**

- `npm version 0.3.0 --no-git-tag-version`.
- CHANGELOG: move `[Unreleased]` into `## [0.3.0] - <today>`, leaving an empty `[Unreleased]`.
- Spec status → "diimplementasikan (v0.3.0)".
- Overwrite `TODO.md`: Slices 1–6 done; open items for the user = play-test + merge decision.

```bash
git add package.json package-lock.json CHANGELOG.md TODO.md docs
git commit -m "chore(release): 0.3.0 ui redesign"
```
