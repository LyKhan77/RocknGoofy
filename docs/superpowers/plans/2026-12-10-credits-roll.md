# Credits End Roll Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `#creditsScreen` into a music-film "End Credits Roll" that thanks the tools, stack and AI behind the game, credits Lee Khan as producer, and keeps the manifest-backed AI disclosure.

**Architecture:**
- Static credits markup in `index.html` scrolls via a CSS `@keyframes` animation.
- `CreditsScreenView` controls it through the Web Animations API (`getAnimations()[0].playbackRate`, `finished`).
- It loops the encore `preview.ogg` with `HTMLAudioElement`, following the Set List preview pattern.
- The fictional band list comes from a pure function over `BUILTIN_SONGS`.

**Tech Stack:** TypeScript, DOM, Vitest (node env), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-credits-roll-design.md` (approved 2026-12-10).

## Global Constraints

- **IDs:** keep `#creditsScreen`, `#creditsAiList` (its manifest-generated HTML unchanged) and `#btnCreditsClose`.
- **Copy:** English, from mockup B and the spec. Producer is "Lee Khan". 3D meshes are credited as "Genex (Tripo)".
- **Dependencies and assets:** no new dependency, no new asset. The music is the existing `public/assets/songs/stage-dive-finale/preview.ogg` via `previewUrl()`.
- **Reduced motion:** `prefers-reduced-motion: reduce` turns off the roll animation and makes the column a scrollable list.
- **Docs:** ships inside the unreleased 0.3.0. Update `CHANGELOG.md` `[0.3.0]` and overwrite `TODO.md`. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.

## Review Focus

1. **Leaving Credits mid-roll:** preview audio must stop and the roll must reset, so reopening starts from the top (Task 1 e2e: preview paused after Esc).
2. **Holding Space while Credits is hidden:** must not change any animation, and must not scroll the page (`preventDefault` only when visible).
3. **Reaching the end of the roll:** stays on the closing card with `#btnCreditsClose` focused; no loop back.

---

### Task 1: End Credits Roll

**Files:**
- Modify:
  - `index.html` (`#creditsScreen`)
  - `src/ui/creditsScreen.ts`
  - `src/main.ts:627` (pass `store`)
  - `src/styles/main.css` (credits rules near `.creditsList`)
  - `tests/e2e/smoke.spec.ts` (Credits block)
- Test: `tests/unit/creditsScreen.test.ts`

**Interfaces:**
- Produces:
  - `export function uniqueArtists(songs: readonly { artist: string }[]): string[]` in `src/ui/creditsScreen.ts`;
  - constructor `new CreditsScreenView(bus, store, readSummary)`.

- [ ] **Step 1: Failing unit test** (`tests/unit/creditsScreen.test.ts`)

```ts
expect(uniqueArtists([{ artist: 'A' }, { artist: 'B' }, { artist: 'A' }])).toEqual(['A', 'B']);
const all = uniqueArtists(BUILTIN_SONGS);
expect(all.filter((a) => a === 'Kiki Voltage & The Goofs')).toHaveLength(1);
expect(all).toHaveLength(12);
expect(all[0]).toBe('The Tin Can Kids');
```

Run: `npx vitest run tests/unit/creditsScreen.test.ts`
Expected: FAIL (`uniqueArtists` is not a function).

- [ ] **Step 2: Implement `uniqueArtists`** (order-preserving `Set`); run the test.

Expected: PASS.

- [ ] **Step 3: Markup**

`#creditsScreen` becomes:
- `<div class="creditsWindow">` (masked viewport, 700px wide) wrapping `<div id="creditsRoll">` with the mockup B sections in order:
  - `h1` "ROCK & GOOFY!!!" and "THE GOOFY SESSIONS";
  - two `.cr` rows (role | name): "PRODUCED, DIRECTED & PLAY-TESTED BY | Lee Khan" and "CODE CO-WRITTEN WITH | Claude (Anthropic) via Claude Code";
  - `h2.sec` sections THE MUSIC / THE STAGE / THE CREW / IF THE TOOLS FORMED A BAND, rows exactly as mockup B;
  - `h2.sec` "FEATURING (ALL FICTIONAL)" + `<p id="creditsBands">`;
  - `h2.sec` "AI DISCLOSURE (FROM MANIFEST.JSON)" + the existing `<div id="creditsAiList" class="creditsList">`;
  - closing `p.creditsEnd` "THANKS FOR TURNING IT UP TO 11".
- Outside the roll:
  - `<p class="creditsNow">NOW PLAYING · STAGE DIVE FINALE</p>`;
  - hint row "HOLD SPACE · FAST-FORWARD · A · TOGGLE 4× · ESC / B · BACK";
  - `#btnCreditsClose` (text "Back to Stage").

Remove the old `.metal` title, `.rule` and `.panel` wrapper.

- [ ] **Step 4: CSS**

- `#creditsScreen`: transparent background so the 3D stage shows (`background: rgba(11,7,16,.55)`), no padding, overflow hidden.
- `.creditsWindow`: centered absolute column `width: min(700px, 92vw)`, full height, `mask-image: linear-gradient(180deg, transparent 0, #000 18%, #000 82%, transparent 100%)`.
- `#creditsRoll`: `animation: creditsRoll 70s linear both`, from `translateY(100vh)` to `translateY(-100%)`.
- `.cr`: 2-column grid. Role right-aligned 12px 800 letterspaced; name 19px 600.
- `h2.sec`: Anton 26px magenta, centered.
- `#creditsAiList` inside the roll: 14px, centered.
- `.creditsEnd`: Anton 46px volt.
- Reduced motion:
  - `#creditsRoll { animation: none }`;
  - `.creditsWindow { overflow-y: auto; mask-image: none }`.

- [ ] **Step 5: `CreditsScreenView` behavior**

Constructor `(bus, store, readSummary)`; `main.ts:627` passes `store`. On construct:
- `render()` (unchanged `#creditsAiList` HTML);
- `#creditsBands.textContent = uniqueArtists(BUILTIN_SONGS).join(' · ')`.

On `screen:show`:

| Event | Behavior |
|---|---|
| `'credits'` | Restart the roll: `anim = roll.getAnimations()[0]` (may be undefined under reduced motion). Set `anim.currentTime = 0`, `anim.playbackRate = 1`, `anim.play()`. `anim.finished.then(() => btnCreditsClose.focus())`. Start the preview: `new Audio(previewUrl(stage-dive-finale meta))`, `loop`, `volume = store.volumeMusic`, `play().catch(() => {})`. |
| any other screen | `preview.pause()`, `preview = null`, `anim?.cancel()`. |

Input, only while the screen is visible:
- window `keydown` Space → `preventDefault`, `playbackRate = 4`;
- `keyup` Space → `1`;
- `pointerdown` / `pointerup` on `#creditsScreen` (not on the button) → `4` / `1`;
- `input:padConfirm` toggles between `4` and `1`;
- Esc keydown and `input:padBack` → `audio:uiClick` + `screen:show` `'menu'`.

`#btnCreditsClose` keeps going to the menu.

- [ ] **Step 6: e2e** (replace the current Credits block in `smoke.spec.ts`)

```ts
await page.click('#btnCredits');
await expect(page.locator('#creditsScreen')).toBeVisible();
await expect(page.locator('#creditsAiList')).toContainText('prop.amp-stack');
await expect(page.locator('#creditsAiList')).toContainText('ElevenLabs');
await expect(page.locator('#creditsRoll')).toContainText('Lee Khan');
await expect(page.locator('#creditsBands')).toContainText('Arpeggio Overlord');
expect(await page.locator('#creditsRoll').evaluate((e) => e.getAnimations().length)).toBeGreaterThan(0);
await page.keyboard.press('Escape');
await expect(page.locator('#menu')).toBeVisible();
expect(await page.locator('#creditsRoll').evaluate((e) => e.getAnimations().length)).toBe(0);
```

The last line proves the roll was cancelled on leave.

Run: `npm test && npm run build && npx playwright test`
Expected: unit all pass, e2e 1 passed.

- [ ] **Step 7: Visual + commit**

- Screenshots: credits mid-roll at 1280×720 and 1036×695, plus reduced-motion. Check that names are not clipped and that the stage shows behind.
- CHANGELOG `[0.3.0]` `### Changed`: the Credits screen line.
- Overwrite `TODO.md` (credits slice done).
- Spec status → implemented.

```bash
git add index.html src tests CHANGELOG.md TODO.md docs
git commit -m "feat(credits): end credits roll thanking the tools, stack and AI"
```
