import { expect, openWithPhoto, storedCapture, test, WORKOUT } from './fixtures.js';

test.beforeEach(({ page }) => openWithPhoto(page, WORKOUT));

test('shows the current step, the next one and the whole route, without the transcription', async ({ page }) => {
  await expect(page.locator('#now')).toHaveText(/Fuerza.*Peso muerto rumano.*4 × 10.*60 kg.*Revisar/s);
  await expect(page.locator('#next-step')).toHaveText(/Siguiente.*Ejercicio inventado.*3 × 45 s/s);
  await expect(page.locator('#previous-step')).toBeDisabled();
  await expect(page.locator('#route h3')).toHaveText(['Fuerza', 'Cardio']);
  await expect(page.locator('#route li')).toHaveCount(3);
  expect(await page.locator('#training').innerText()).not.toContain('alert(1)');
});

test('moves with the arrows and the route, and keeps the progress after a reload', async ({ page }) => {
  const now = page.locator('#now');
  await page.locator('#next-step').click();
  await expect(now).toContainText('Ejercicio inventado');
  await expect(page.locator('#route .done')).toHaveCount(1);
  await page.locator('#previous-step').click();
  await expect(now).toContainText('Peso muerto rumano');

  // A circuit is a single step.
  await page
    .locator('#route')
    .getByRole('button', { name: /Burpees/ })
    .click();
  await expect(now).toContainText('AMRAP 12 min');
  await expect(now.locator('.exercise')).toHaveCount(2);
  await expect(page.locator('#next-step')).toBeDisabled();

  await expect.poll(async () => (await storedCapture(page)).workout.step).toBe(2);
  await page.reload();
  await expect(now.locator('.exercise')).toHaveCount(2);
});

test('does not zoom with quick taps on the arrows', async ({ page }) => {
  for (const id of ['#previous-step', '#next-step']) {
    await expect(page.locator(id)).toHaveCSS('touch-action', 'manipulation');
  }
});

test('goes to the photo and back', async ({ page }) => {
  await page.locator('#close-training').click();
  await expect(page.locator('#preview')).toBeVisible();
  await expect(page.locator('#training')).toBeHidden();
  await page.locator('#open-training').click();
  await expect(page.locator('#training')).toBeVisible();
});

test('gives one exercise and two the same size', async ({ page }) => {
  const rows = page.locator('#now .exercise');
  const sizes = () =>
    rows.evaluateAll((nodes) =>
      nodes.map((node) => ({
        figure: node.querySelector('.figure').offsetWidth,
        text: getComputedStyle(node.querySelector('.name')).fontSize,
      })),
    );
  const [single] = await sizes();
  await page
    .locator('#route')
    .getByRole('button', { name: /Burpees/ })
    .click();
  await expect(rows).toHaveCount(2);
  expect(await sizes()).toEqual([single, single]);
});

/** Whether every part of the training screen is visible without scrolling. */
function fitsScreen() {
  const { scrollWidth, scrollHeight } = document.documentElement;
  const list = document.querySelector('#now .exercises');
  const parts = [...document.querySelectorAll('#training > *, #now .exercise')].map((node) =>
    node.getBoundingClientRect(),
  );
  return (
    list.scrollHeight <= list.clientHeight + 1 &&
    scrollWidth <= innerWidth &&
    scrollHeight <= innerHeight &&
    parts.every(({ top, left, bottom, right }) => top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth)
  );
}

for (const [width, height] of [
  [390, 844],
  [375, 550],
  [844, 390],
]) {
  test(`fits a ${width} × ${height} screen without scrolling, even with a wide font`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(fitsScreen);
    await page.addStyleTag({ content: ':root { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
    await page.waitForFunction(fitsScreen);
    await page
      .locator('#route')
      .getByRole('button', { name: /Burpees/ })
      .click();
    await page.waitForFunction(fitsScreen);
  });
}
