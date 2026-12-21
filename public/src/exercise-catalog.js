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

/** A decorative figure that stays hidden until the exercise matches one. */
export function exerciseFigure(exercise) {
  const figure = element('span', { className: 'figure', hidden: true });
  findExercise(exercise).then((entry) => {
    if (!entry) return;
    figure.replaceChildren(catalogImage(entry.images.at(-1), ''));
    figure.hidden = false;
  });
  return figure;
}
