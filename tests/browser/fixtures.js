import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';

/** Every test also fails if the page throws an error that nobody handles. */
export const test = base.extend({
  pageErrors: [
    async ({ page }, use) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** A strength part with one doubtful and one unknown exercise, and a circuit. */
export const WORKOUT = {
  title: 'Pierna',
  blocks: [
    {
      part: 'Fuerza',
      instructions: '',
      exercises: [
        {
          name: 'Peso muerto rumano',
          nameEn: 'Romanian Deadlift',
          original: 'RDL <script>alert(1)</script>',
          sets: '4',
          reps: '10',
          load: '60 kg',
          uncertain: true,
        },
        {
          name: 'Ejercicio inventado',
          nameEn: 'Made Up Exercise',
          original: 'plancha',
          sets: '3',
          reps: '45 s',
          load: '',
          uncertain: false,
        },
      ],
    },
    {
      part: 'Cardio',
      instructions: 'AMRAP 12 min',
      exercises: [
        { name: 'Burpees', nameEn: 'Burpee', original: '8 burpees', sets: '', reps: '8', load: '', uncertain: false },
        {
          name: 'Dominadas',
          nameEn: 'Pull Up',
          original: '5 pull ups',
          sets: '',
          reps: '5',
          load: '',
          uncertain: false,
        },
      ],
    },
  ],
};

/** Reads what the page stored in this browser. The photo itself becomes its size and type. */
export function storedCapture(page) {
  return page.evaluate(async () => {
    const { loadCapture } = await import('/src/capture-store.js');
    const { file, ...capture } = await loadCapture();
    return { ...capture, size: file.size, type: file.type };
  });
}

/** Opens the page as if a photo, and maybe its workout, had been saved in an earlier visit. */
export async function openWithPhoto(page, workout) {
  await page.goto('/');
  await page.evaluate(async (savedWorkout) => {
    const { saveCapture } = await import('/src/capture-store.js');
    const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 960 });
    canvas.getContext('2d').fillRect(0, 0, 1280, 960);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg'));
    const file = new File([blob], 'captura-1.jpg', { type: 'image/jpeg' });
    await saveCapture({
      file,
      width: 1280,
      height: 960,
      capturedAt: '2026-01-01T00:00:00.000Z',
      workout: savedWorkout,
    });
  }, workout);
  await page.reload();
  await expect(page.locator(workout ? '#training' : '#preview')).toBeVisible();
}

/** A real whiteboard, 1280 × 960. */
export const BOARD_PHOTO = fileURLToPath(new URL('../../evals/boards/1-facil.jpg', import.meta.url));

/** Hands the page a photo as the phone would, once #start has asked for it. */
export async function choosePhoto(page, photo) {
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#photo-input').setInputFiles(photo);
}

export async function takePhoto(page) {
  await choosePhoto(page, BOARD_PHOTO);
  await expect(page.locator('#status')).toContainText('Imagen guardada');
}

/** Whether every part of the training screen is visible without scrolling. */
export function fitsScreen() {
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
