import { expect, openCamera, openWithPhoto, storedCapture, takePhoto, test, WORKOUT } from './fixtures.js';

const isCameraOff = (page) => page.evaluate(() => document.querySelector('video').srcObject === null);

/** Hides the page and shows it again, as when switching apps. */
const leaveAndReturn = (page) =>
  page.evaluate(() => {
    for (const hidden of [true, false]) {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });

test('takes a photo, turns the camera off and keeps the photo after a reload', async ({ page }) => {
  await page.goto('/');
  await openCamera(page);
  const track = await page.evaluateHandle(() => document.querySelector('video').srcObject.getVideoTracks()[0]);
  await page.locator('#capture').click();
  await expect(page.locator('#status')).toContainText('Imagen guardada');
  expect(await track.evaluate(({ readyState }) => readyState)).toBe('ended');

  const capture = await storedCapture(page);
  expect(capture.size).toBeGreaterThan(0);
  expect(capture.type).toBe('image/jpeg');
  expect(capture.width).toBeGreaterThanOrEqual(1280);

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

test('goes back to the last photo when the camera is closed', async ({ page }) => {
  await openWithPhoto(page);
  await openCamera(page);
  await page.locator('#cancel').click();
  expect(await isCameraOff(page)).toBe(true);
  await expect(page.locator('#preview')).toBeVisible();
});

test('turns the camera off when leaving the page', async ({ page }) => {
  await page.goto('/');
  await openCamera(page);
  await leaveAndReturn(page);
  expect(await isCameraOff(page)).toBe(true);
  await expect(page.locator('#capture')).toBeHidden();
  await expect(page.locator('#start')).toBeEnabled();
});

test('turns the camera off when leaving the page while it is still opening', async ({ page }) => {
  await openWithPhoto(page);
  await page.evaluate(() => {
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (constraints) =>
      new Promise((resolve) => {
        window.finishOpening = async () => {
          window.lateStream = await open(constraints);
          resolve(window.lateStream);
        };
      });
  });
  await page.locator('#start').click();
  await expect(page.locator('#start')).toBeDisabled();
  await expect(page.locator('#preview')).toBeHidden();

  await leaveAndReturn(page);
  await expect(page.locator('#preview')).toBeVisible();
  await expect(page.locator('#start')).toBeDisabled();

  await page.evaluate(() => window.finishOpening());
  await expect(page.locator('#start')).toBeEnabled();
  expect(await page.evaluate(() => window.lateStream.getVideoTracks()[0].readyState)).toBe('ended');
  expect(await isCameraOff(page)).toBe(true);
  await expect(page.locator('#status')).toContainText('Cámara cerrada');
});

test('explains how to allow the camera when permission is denied', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError');
    };
  });
  await page.locator('#start').click();
  await expect(page.locator('#status')).toContainText('Permite el acceso');
  await expect(page.locator('#start')).toBeEnabled();
});
