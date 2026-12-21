import { element } from './dom.js';
import { matchExercise } from './match-exercise.js';

const CATALOG_URL = './catalog/exercises.json';
const IMAGES_URL = './catalog/images/';

let catalogRequest = null;

/** Figures are optional: without the catalog, everything else works the same. */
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

/** Returns { nameEs, instructions, images } or undefined when no figure clearly matches. */
export async function findExercise(exercise) {
  return matchExercise(await loadCatalog(), exercise);
}

export function catalogImage(file, alt) {
  return element('img', { src: IMAGES_URL + file, alt, width: 512, height: 512 });
}

const PLACEHOLDER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
  <path d="M8 12h8M6 7v10M18 7v10M3 10v4M21 10v4"/></svg>`;

/** A decorative figure. Its place never changes: a dumbbell fills it when the exercise has none. */
export function exerciseFigure(exercise) {
  const figure = element('span', { className: 'figure', ariaHidden: 'true', innerHTML: PLACEHOLDER });
  findExercise(exercise).then((entry) => {
    if (entry) figure.replaceChildren(catalogImage(entry.images.at(-1), ''));
  });
  return figure;
}
