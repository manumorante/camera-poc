import { expect, openWithPhoto, storedCapture, test, WORKOUT } from './fixtures.js';

test.beforeEach(({ page }) => openWithPhoto(page, WORKOUT));

test('shows the figure, the steps and the transcription as plain text', async ({ page }) => {
  await expect(page.locator('#now .figure img')).toBeVisible();
  await page.locator('#now .exercise').click();
  await expect(page.locator('#exercise-original')).toHaveText('En la pizarra: «RDL <script>alert(1)</script>»');
  await expect(page.locator('#exercise script')).toHaveCount(0);
  await expect(page.locator('#exercise-steps li')).not.toHaveCount(0);
  const images = page.locator('#exercise-images img');
  await expect(images).toHaveCount(2);
  await expect.poll(() => images.evaluateAll((nodes) => nodes.every((node) => node.naturalWidth > 0))).toBe(true);
});

test('saves a correction and clears the warning', async ({ page }) => {
  await page.locator('#now .exercise').click();
  await page.getByLabel('Reps').fill('12');
  await page.getByRole('button', { name: 'Listo' }).click();
  await expect(page.locator('#now')).toContainText('4 × 12');
  await expect(page.locator('#now .badge')).toBeHidden();
  await expect.poll(async () => (await storedCapture(page)).workout.blocks[0].exercises[0].reps).toBe('12');
  await page.reload();
  await expect(page.locator('#route')).toContainText('4 × 12');
});

test('finds the figure of an unknown exercise once its name is corrected', async ({ page }) => {
  await page.locator('#next-step').click();
  await expect(page.locator('#now .figure svg')).toBeVisible();
  await page.locator('#now .exercise').click();
  await expect(page.locator('#exercise-images img')).toHaveCount(0);
  await page.getByLabel('Ejercicio', { exact: true }).fill('Plancha');
  await page.getByRole('button', { name: 'Listo' }).click();
  await expect(page.locator('#now .figure img')).toBeVisible();
});
