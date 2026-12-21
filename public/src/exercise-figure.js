import { matchExercise } from './match-exercise.js';

const CATALOG_URL = './catalog/exercises.json';
const IMAGES_URL = './catalog/images/';

const dialog = document.querySelector('#exercise');
const dialogName = document.querySelector('#exercise-name');
const dialogImages = document.querySelector('#exercise-images');
const dialogSteps = document.querySelector('#exercise-steps');

let catalogRequest = null;

/** Figures are optional: without the catalog, the table works the same. */
function loadCatalog() {
  catalogRequest ??= fetch(CATALOG_URL)
    .then((response) => {
      if (!response.ok) throw new Error('Catálogo no disponible.');
      return response.json();
    })
    .catch(() => {
      catalogRequest = null;
      return [];
    });
  return catalogRequest;
}

function image(file, alt) {
  return Object.assign(document.createElement('img'), { src: IMAGES_URL + file, alt, width: 512, height: 512 });
}

function showDetails(entry) {
  dialogName.textContent = entry.nameEs;
  dialogImages.replaceChildren(...entry.images.map((file, index) => image(file, `Postura ${index + 1}`)));
  dialogSteps.replaceChildren(...entry.instructions.map((step) => (
    Object.assign(document.createElement('li'), { textContent: step })
  )));
  dialog.showModal();
}

/** Returns { button, update }. The button stays hidden until the exercise matches a figure. */
export function exerciseFigure(exercise) {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'figure', hidden: true });

  async function update() {
    const entry = matchExercise(await loadCatalog(), exercise);
    button.hidden = !entry;
    if (!entry) return;
    button.setAttribute('aria-label', `Ver cómo se hace: ${entry.nameEs}`);
    button.replaceChildren(image(entry.images.at(-1), ''));
    button.onclick = () => showDetails(entry);
  }

  update();
  return { button, update };
}
