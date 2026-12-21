import { element } from './dom.js';
import { catalogImage, findExercise } from './exercise-catalog.js';

const FIELDS = ['name', 'sets', 'reps', 'load'];

const dialog = document.querySelector('#exercise');
const form = document.querySelector('#exercise-form');
const original = document.querySelector('#exercise-original');
const images = document.querySelector('#exercise-images');
const steps = document.querySelector('#exercise-steps');

let current = null;

async function showFigure() {
  const { exercise } = current;
  const entry = await findExercise(exercise);
  if (current?.exercise !== exercise) return;
  images.replaceChildren(...(entry?.images ?? []).map((file, index) => catalogImage(file, `Postura ${index + 1}`)));
  steps.replaceChildren(...(entry?.instructions ?? []).map((step) => element('li', { textContent: step })));
}

/** Shows how to do an exercise and lets the user correct it in place. Calls `onClose` afterwards. */
export function openExercise(exercise, onClose) {
  current = { exercise, onClose };
  for (const field of FIELDS) form.elements[field].value = exercise[field];
  original.textContent = `En la pizarra: «${exercise.original}»`;
  original.hidden = !exercise.original;
  images.replaceChildren();
  steps.replaceChildren();
  showFigure();
  dialog.showModal();
}

form.addEventListener('change', ({ target }) => {
  const { exercise } = current;
  exercise[target.name] = target.value.trim();
  // The English name described the exercise before the correction. The new figure waits until the
  // dialog closes: showing it now would move the button while it is being pressed.
  if (target.name === 'name') exercise.nameEn = '';
});

dialog.addEventListener('close', () => {
  const { exercise, onClose } = current;
  current = null;
  exercise.uncertain = false;
  onClose();
});
