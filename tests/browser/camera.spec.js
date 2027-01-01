import { choosePhoto, expect, openWithPhoto, storedCapture, takePhoto, test, WORKOUT } from './fixtures.js';

test('asks the phone for a photo from its camera or its gallery', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#photo-input');
  await expect(input).toHaveAttribute('accept', 'image/*');
  // With capture the phone would open its camera only, without offering the gallery.
  await expect(input).not.toHaveAttribute('capture');

  await input.evaluate((element) => {
    element.click = () => {
      window.photoRequested = true;
    };
  });
  await page.locator('#start').click();
  expect(await page.evaluate(() => window.photoRequested)).toBe(true);
});

test('takes a photo and keeps it after a reload', async ({ page }) => {
  await page.goto('/');
  await takePhoto(page);
  await expect(page.locator('#status')).toContainText('1280 × 960');
  await expect(page.locator('#start')).toHaveText('Hacer otra foto');

  const capture = await storedCapture(page);
  expect(capture.size).toBeGreaterThan(0);
  expect(capture.type).toBe('image/jpeg');

  await page.reload();
  await expect(page.locator('#status')).toContainText('recuperada');
  await expect(page.locator('#preview')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('downloads the photo', async ({ page }) => {
  await page.goto('/');
  await takePhoto(page);
  const downloading = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^captura-\d+\.jpg$/);
  expect(await download.failure()).toBeNull();
});

test('replaces the photo and its workout with a new photo', async ({ page }) => {
  await openWithPhoto(page, WORKOUT);
  const previous = await storedCapture(page);
  await page.locator('#close-training').click();
  await expect(page.locator('#open-training')).toBeVisible();
  await takePhoto(page);
  await expect(page.locator('#open-training')).toBeHidden();
  const latest = await storedCapture(page);
  expect(latest.capturedAt).not.toBe(previous.capturedAt);
  expect(latest.workout).toBeUndefined();
});

test('keeps the last photo when the new one cannot be opened', async ({ page }) => {
  await openWithPhoto(page);
  const previous = await storedCapture(page);
  await choosePhoto(page, { name: 'rota.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') });
  await expect(page.locator('#status')).toContainText('No se pudo abrir la foto');
  await expect(page.locator('#preview')).toBeVisible();
  await expect(page.locator('#start')).toBeEnabled();
  expect((await storedCapture(page)).capturedAt).toBe(previous.capturedAt);
});
