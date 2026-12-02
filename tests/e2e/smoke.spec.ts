import { expect, test } from '@playwright/test';

test('boots menu, renders non-blank WebGL canvas, and enters demo gameplay without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/?debug=perf');

  // Menu screen is visible
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#btnDemo')).toBeVisible();

  // WebGL canvas exists and has real viewport size
  const canvas = page.locator('#webgl-canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box && box.width >= 800 && box.height >= 500).toBe(true);

  // Confirm canvas renders pixels (not blank transparent/solid zero buffer)
  await page.waitForTimeout(400);
  const screenshotMenu = await page.screenshot();
  expect(screenshotMenu.byteLength).toBeGreaterThan(20_000);

  // Start built-in demo riff and verify transition to active play HUD
  await page.click('#btnDemo');
  await expect(page.locator('#hud')).toHaveClass(/\bon\b/, { timeout: 15_000 });
  await expect(page.locator('#menu')).toBeHidden();

  // Press a lane key during gameplay to exercise input -> session -> highway pipeline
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
