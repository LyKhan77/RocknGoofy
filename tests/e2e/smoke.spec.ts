import { expect, test } from '@playwright/test';

test('first-run Photosensitivity, Band Lineup, Character Creator, Gear Shop + Picks + Profile import/export, Accessibility, live quality switching, and gameplay run cleanly', async ({ page }) => {
  test.setTimeout(60_000); // full-app walk: two song loads + WebGL warm-up exceed the 30 s default on a busy CPU
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/?debug=perf');

  // Boot Soundcheck (ui-redesign spec §7.3): real load tasks, then PRESS ANY KEY unlocks audio
  await expect(page.locator('#bootScreen')).toBeVisible();
  await expect(page.locator('#btnBootGate')).toBeEnabled({ timeout: 30_000 });
  await expect(page.locator('#bootRows li[data-status="pending"], #bootRows li[data-status="active"]')).toHaveCount(0);
  await page.keyboard.press('Space');

  // First run lands on unskippable Photosensitivity Warning (GDD §10, ui-ux-spec §3)
  await expect(page.locator('#photoScreen')).toBeVisible();
  await page.click('#btnPhotoOk');

  // Next lands on Band Lineup (ADR-0003)
  await expect(page.locator('#bandScreen')).toBeVisible();
  await expect(page.locator('#bandCards .bandCard')).toHaveCount(4);

  // Re-roll vocalist & test Character Creator
  await page.click('#bandCards .bandCard[data-role="vocalist"] button[data-action="reroll"]');
  await page.click('#btnCustomizeGtr');
  await expect(page.locator('#creatorScreen')).toBeVisible();
  await page.click('#btnRotRight');
  await page.click('#btnResetKiki');
  // Layout A: segment tab → item card commits; hover only previews and is discarded on Done
  await page.click('#creatorTabs [data-tab="top"]');
  await page.click('#cGrid [data-val="leatherJacket"]');
  await page.hover('#cGrid [data-val="hoodie"]');
  // Arrow keys walk the 3-column card grid (spec §5.5)
  await page.focus('#cGrid [data-val="bandTee"]');
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.val)).toBe('leatherJacket');
  await page.keyboard.press('ArrowDown');
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.val)).toBe('hawaiian');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.val)).toBe('bandTee');
  await page.click('#btnCreatorDone');
  await expect(page.locator('#bandScreen')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rockgoofy.profile.v2')!).guitarist.top.id);
  expect(saved).toBe('leatherJacket'); // hover hoodie is not saved

  // Enter Main Menu & verify zero click-trap hidden overlays on visible buttons
  await page.click('#btnBandStart');
  await expect(page.locator('#menu')).toBeVisible();

  // Festival Fence (ui-redesign spec §7.2): every poster takes its own click at its centre and the menu never scrolls
  await page.locator('#posterStage').evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)));
  const fence = await page.evaluate(() => {
    const ids = ['btnSetlist', 'btnDemo', 'btnPick', 'btnBand', 'btnGear', 'btnOptions', 'btnTutorial', 'btnCalibrate', 'btnCredits'];
    const blocked = ids.filter((id) => {
      const btn = document.getElementById(id)!;
      const r = btn.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !(top && btn.contains(top));
    });
    const menu = document.getElementById('menu')!;
    return { blocked, scrolls: menu.scrollHeight > menu.clientHeight };
  });
  expect(fence).toEqual({ blocked: [], scrolls: false });
  await expect(page.locator('#btnSetlist')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#btnDemo')).toBeFocused();

  // Settings live on their own Options screen (ui-redesign spec §7.1)
  await page.click('#btnOptions');
  await expect(page.locator('#optionsScreen')).toBeVisible();

  // Test Accessibility toggles ("Reduce Flashing", "Reduce Shake", "Subtitles", "Locale")
  await page.click('#btnReduceFlash');
  await expect(page.locator('body')).toHaveClass(/\breduce-flashing\b/);
  await page.click('#btnReduceShake');
  await expect(page.locator('body')).toHaveClass(/\breduce-shake\b/);
  await page.click('#btnLocale');
  await expect(page.locator('#btnLocale')).toContainText('Lang: ID');
  await page.click('#btnLocale');
  await expect(page.locator('#btnLocale')).toContainText('Lang: EN');

  // Switch quality tiers live without page reload
  await page.evaluate(() => {
    (window as unknown as { __noReload?: boolean }).__noReload = true;
  });
  for (const tier of ['low', 'medium', 'ultra', 'high', 'auto'] as const) {
    await page.click(`#qualRow button[data-qual="${tier}"]`);
    await expect(page.locator(`#qualRow button[data-qual="${tier}"]`)).toHaveClass(/\bsel\b/);
    await page.waitForTimeout(60);
  }
  const stayedAlive = await page.evaluate(
    () => (window as unknown as { __noReload?: boolean }).__noReload === true,
  );
  expect(stayedAlive).toBe(true);

  // Verify Volume sliders persist cleanly
  await page.locator('#volMusic').fill('65');
  await page.locator('#volMusic').dispatchEvent('input');

  // Empty backdrop click drops focus to <body>; Esc must still go back
  await page.mouse.click(4, 4);
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeVisible();

  // Open Gear & Picks shop: unlock Single-Cut (40P from 50P starter), test NeckSkin & Profile export/import
  await page.click('#btnGear');
  await expect(page.locator('#gearScreen')).toBeVisible();
  await expect(page.locator('#gearPicks')).toContainText('50 Picks');
  await page.click('#gBody button[data-item-id="body:single-cut"]');
  await expect(page.locator('#gearPicks')).toContainText('10 Picks');
  await expect(page.locator('#gBody button[data-val="single-cut"]')).toHaveClass(/\bsel\b/);

  await page.click('#gearTabs button[data-tab="neck"]');
  await page.click('#nPalette button[data-val="okabeIto"]');
  await page.click('#nGlow button[data-val="true"]');

  await page.click('#gearTabs button[data-tab="profile"]');
  await page.click('#btnExportProfile');
  const exported = await page.locator('#profileJsonBox').inputValue();
  expect(exported).toContain('"schemaVersion": 2');
  expect(exported).toContain('"single-cut"');
  await page.click('#btnImportProfileText');
  await expect(page.locator('#gearStatus')).toContainText('Profile imported successfully');

  await page.click('#btnGearDone');
  await expect(page.locator('#menu')).toBeVisible();

  // Verify Credits & AI Disclosure screen reads from manifest.json cleanly
  await page.click('#btnCredits');
  await expect(page.locator('#creditsScreen')).toBeVisible();
  await expect(page.locator('#creditsAiList')).toContainText('prop.amp-stack');
  await expect(page.locator('#creditsAiList')).toContainText('ElevenLabs');
  // End Credits Roll (credits-roll spec): producer credit, fictional bands from the setlist, roll animating
  await expect(page.locator('#creditsRoll')).toContainText('Lee Khan');
  await expect(page.locator('#creditsBands')).toContainText('Arpeggio Overlord');
  expect(await page.locator('#creditsRoll').evaluate((e) => e.getAnimations().length)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeVisible();
  expect(await page.locator('#creditsRoll').evaluate((e) => e.getAnimations().length)).toBe(0); // roll cancelled on leave
  await page.click('#btnCredits');
  await expect(page.locator('#creditsScreen')).toBeVisible();
  await page.click('#btnCreditsClose');
  await expect(page.locator('#menu')).toBeVisible();

  // Verify Latency Calibration Wizard opens and closes cleanly
  await page.click('#btnCalibrate');
  await expect(page.locator('#calibrationScreen')).toBeVisible();
  await page.click('#btnCalStart');
  await expect(page.locator('#btnCalTap')).toBeEnabled();
  await page.click('#btnCalClose');
  await expect(page.locator('#menu')).toBeVisible();

  // Set List screen (setlist spec §6.3): own page, tier labels, arrow walk updates detail + loops a preview clip
  await page.click('#btnSetlist');
  await expect(page.locator('#setlistScreen')).toBeVisible();
  const songs = page.locator('#setlist .setSong');
  const songCount = await songs.count();
  expect(songCount).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#setlist .setTier').first()).toHaveText('WARM-UP');
  await expect(songs.first()).toBeFocused();
  await expect(songs.first()).toHaveAttribute('data-tier', 'warmup'); // tape rack: tier stripe per cassette (spec §7.5)
  await expect(page.locator('#btnSetPlay')).toHaveText('INSERT TAPE & PLAY');
  const previewReq = page.waitForRequest(/\/preview\.ogg$/);
  await page.keyboard.press('ArrowDown');
  await expect(songs.nth(1)).toBeFocused();
  await expect(page.locator('#setDetailTitle')).toHaveText((await songs.nth(1).locator('.setTitle').textContent())!);
  await expect(page.locator('#setDetailNotes')).toContainText(/\d+ notes/);
  await previewReq;
  for (let i = 1; i < songCount - 1; i++) await page.keyboard.press('ArrowDown');
  await expect(songs.last()).toBeFocused();
  await expect(songs.last()).toBeInViewport();
  await expect(page.locator('#setDetail')).toHaveClass(/playing/); // preview audible: deck reels spin
  await page.mouse.click(4, 4); // empty backdrop: focus drops to <body>, Esc must still go back
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#setDetail')).not.toHaveClass(/playing/); // reels stop with the preview

  // Start original dual-stem song (Voltage Overload) and verify HAND-CHARTED HUD, Amp-to-11 Dial, unique lane glyphs, & Pause card
  await page.click('#btnSetlist');
  await expect(songs.last()).toBeFocused(); // reopening keeps the last selection
  await page.click('#setlist [data-song="garage-day-parade"]'); // first click on another row only selects
  await expect(page.locator('#setDetailTitle')).toHaveText('Garage Day Parade');
  await page.click('#setlist [data-song="voltage-overload"]');
  await expect(page.locator('#setDetailTitle')).toHaveText('Voltage Overload');
  await expect(page.locator('#setlistScreen')).toBeVisible();
  await page.click('#btnSetPlay');
  await expect(page.locator('#hud')).toHaveClass(/\bon\b/, { timeout: 25_000 });
  await expect(page.locator('#hudSub')).toContainText('HAND-CHARTED');
  await expect(page.locator('#ampDialWrap')).toBeVisible();
  await expect(page.locator('#dialVal')).toHaveText('5.5');
  await expect(page.locator('#keyRow .shapeGlyph')).toHaveCount(5);
  await expect(page.locator('#flowGauge i')).toHaveCount(16);
  await page.keyboard.press('Enter'); // SPECIAL before the Flow gauge is full: no-op
  await expect(page.locator('#flowPanel')).toBeHidden();

  await page.keyboard.down('KeyD');
  await page.waitForTimeout(100);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseTag')).toBeVisible();
  await page.click('#btnResume');
  await expect(page.locator('#pauseTag')).toBeHidden();

  // A second setlist song loads its own stems & chart
  await page.keyboard.press('Escape');
  await page.click('#btnPauseMenu');
  await expect(page.locator('#menu')).toBeVisible();
  await page.click('#btnSetlist');
  await page.click('#setlist [data-song="garage-day-parade"]');
  await page.keyboard.press('Enter'); // Enter / A on the selected row starts it
  await expect(page.locator('#hud')).toHaveClass(/\bon\b/, { timeout: 25_000 });
  await expect(page.locator('#hudSub')).toContainText('Garage Day Parade');
  await expect(page.locator('#flowPanel')).toBeHidden();
  await expect(page.locator('#flowGauge i.on')).toHaveCount(0); // gauge reset for the new song

  expect(errors).toEqual([]);
});
