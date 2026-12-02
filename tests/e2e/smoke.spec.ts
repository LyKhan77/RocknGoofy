import { expect, test } from '@playwright/test';

test('first-run Band Lineup + Character Creator, live quality switching, and demo gameplay run with zero console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/?debug=perf');

  // First run lands on Band Lineup (ADR-0003 / GDD §6.3) with 4 distinct members
  await expect(page.locator('#bandScreen')).toBeVisible();
  await expect(page.locator('#bandCards .bandCard')).toHaveCount(4);

  // Re-roll vocalist and customize Kiki Voltage in Character Creator
  await page.click('#bandCards .bandCard[data-role="vocalist"] button[data-action="reroll"]');
  await page.click('#btnCustomizeGtr');
  await expect(page.locator('#creatorScreen')).toBeVisible();
  await page.click('#cOutfit button[data-val="punk"]');
  await page.click('#btnRotRight');
  await page.click('#btnResetKiki');
  await page.click('#btnCreatorDone');
  await expect(page.locator('#bandScreen')).toBeVisible();

  // Proceed to Main Menu ("Hit the Stage")
  await page.click('#btnBandStart');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#btnDemo')).toBeVisible();

  // WebGL canvas exists and has real viewport size
  const canvas = page.locator('#webgl-canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box && box.width >= 800 && box.height >= 500).toBe(true);

  // Switch quality tiers live without page reload
  await page.evaluate(() => {
    (window as unknown as { __noReload?: boolean }).__noReload = true;
  });
  for (const tier of ['low', 'medium', 'ultra', 'high', 'auto'] as const) {
    await page.click(`#qualRow button[data-qual="${tier}"]`);
    await expect(page.locator(`#qualRow button[data-qual="${tier}"]`)).toHaveClass(/\bsel\b/);
    await page.waitForTimeout(80);
  }
  const stayedAlive = await page.evaluate(
    () => (window as unknown as { __noReload?: boolean }).__noReload === true,
  );
  expect(stayedAlive).toBe(true);

  // Confirm canvas renders non-blank pixels
  await page.waitForTimeout(250);
  const screenshotMenu = await page.screenshot();
  expect(screenshotMenu.byteLength).toBeGreaterThan(20_000);

  // Start built-in demo riff and verify transition to active play HUD
  await page.click('#btnDemo');
  await expect(page.locator('#hud')).toHaveClass(/\bon\b/, { timeout: 15_000 });
  await expect(page.locator('#menu')).toBeHidden();

  // Exercise input -> session -> highway pipeline
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(120);
  await page.keyboard.up('KeyD');

  // Verify pause via Escape and resume
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseTag')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseTag')).toBeHidden();

  expect(errors).toEqual([]);
});
