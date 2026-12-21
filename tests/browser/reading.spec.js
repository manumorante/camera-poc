import { expect, openWithPhoto, storedCapture, test, WORKOUT } from './fixtures.js';

test('sends the photo only when asked, then shows and saves the workout', async ({ page }) => {
  const requests = [];
  await page.route('**/api/analyze', async (route) => {
    requests.push(route.request().headers()['content-type']);
    await route.fulfill({ json: { workout: WORKOUT } });
  });
  await openWithPhoto(page);
  expect(requests).toEqual([]);

  await page.locator('#analyze').click();
  await expect(page.locator('#training')).toBeVisible();
  await expect(page.locator('main')).toBeHidden();
  expect(requests).toEqual(['image/jpeg']);
  await expect.poll(async () => (await storedCapture(page)).workout?.title).toBe('Pierna');
});

test('blocks the controls while reading and explains a failure', async ({ page }) => {
  let finishReading;
  const reading = new Promise((resolve) => {
    finishReading = resolve;
  });
  await page.route('**/api/analyze', async (route) => {
    await reading;
    await route.fulfill({ status: 503, json: { error: 'Servicio temporalmente no disponible.' } });
  });
  await openWithPhoto(page);

  await page.locator('#analyze').click();
  await expect(page.locator('#start')).toBeDisabled();
  await expect(page.locator('#analyze')).toBeDisabled();
  await expect(page.locator('#analysis')).toHaveAttribute('aria-busy', 'true');

  finishReading();
  await expect(page.locator('#analysis-status')).toHaveText('Servicio temporalmente no disponible.');
  await expect(page.locator('#start')).toBeEnabled();
  await expect(page.locator('#analyze')).toBeEnabled();
  await expect(page.locator('#analysis')).toHaveAttribute('aria-busy', 'false');
});
