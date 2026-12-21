import { expect, fitsScreen, openWithPhoto, storedCapture, test, WORKOUT } from './fixtures.js';

test('shows a whole class without a photo or the AI', async ({ page }) => {
  const analyses = [];
  await page.route('**/api/**', (route) => {
    analyses.push(route.request().url());
    return route.abort();
  });
  await page.goto('/?demo');
  await expect(page.locator('#route h3')).toHaveText(['Calentamiento', 'Fuerza', 'Cardio']);
  await expect(page.locator('#now .figure img')).toBeVisible();

  const next = page.locator('#next-step');
  while (await next.isEnabled()) {
    await page.waitForFunction(fitsScreen);
    await next.click();
  }
  await page.waitForFunction(fitsScreen);
  await expect(page.locator('#now .exercise')).toHaveCount(4);
  expect(analyses).toEqual([]);
});

test('leaves the saved workout as it was', async ({ page }) => {
  await openWithPhoto(page, WORKOUT);
  const saved = await storedCapture(page);
  await page.goto('/?demo');
  await page.locator('#next-step').click();
  await expect(page.locator('#route .done')).toHaveCount(1);
  expect(await storedCapture(page)).toEqual(saved);

  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.locator('#workout-title')).toHaveText('Pierna');
});
