import { exerciseFigure } from './exercise-figure.js';

const COLUMNS = [
  { field: 'sets', label: 'Series' },
  { field: 'reps', label: 'Reps' },
  { field: 'load', label: 'Peso' },
];

function element(tag, { children = [], ...properties } = {}) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function exerciseRow(exercise, onEdit) {
  const figure = exerciseFigure(exercise);
  const badge = element('span', { className: 'badge', textContent: 'Revisar', hidden: !exercise.uncertain });

  const editor = (field, label, className) => {
    const input = element('textarea', { value: exercise[field], rows: 1, className });
    input.setAttribute('aria-label', `${label} de ${exercise.name || exercise.original}`);
    input.addEventListener('input', () => { exercise[field] = input.value; });
    input.addEventListener('change', () => {
      exercise.uncertain = false;
      badge.hidden = true;
      onEdit();
    });
    return input;
  };

  const name = editor('name', 'Nombre', 'name');
  name.addEventListener('change', () => {
    // The English name described the exercise before the correction.
    exercise.nameEn = '';
    figure.update();
    onEdit();
  });
  const notes = editor('notes', 'Notas', 'notes');
  notes.placeholder = 'Notas';
  return element('tr', {
    children: [
      element('th', {
        scope: 'row',
        children: [
          figure.button,
          name,
          element('span', { className: 'original', textContent: `«${exercise.original}»`, hidden: !exercise.original }),
          badge,
          notes,
        ],
      }),
      ...COLUMNS.map(({ field, label }) => element('td', { children: [editor(field, label)] })),
    ],
  });
}

function blockSection(block, onEdit) {
  const headers = ['Ejercicio', ...COLUMNS.map(({ label }) => label)];
  return element('section', {
    className: 'block',
    children: [
      element('h3', { textContent: block.name, hidden: !block.name }),
      element('p', { className: 'instructions', textContent: block.instructions, hidden: !block.instructions }),
      element('table', {
        children: [
          element('thead', {
            children: [element('tr', {
              children: headers.map((label) => element('th', { scope: 'col', textContent: label })),
            })],
          }),
          element('tbody', { children: block.exercises.map((exercise) => exerciseRow(exercise, onEdit)) }),
        ],
      }),
    ],
  });
}

/** Shows an editable workout. Edits change `workout` in place and then call `onEdit`. */
export function showWorkout(container, workout, onEdit) {
  container.replaceChildren(
    element('p', { className: 'workout-title', textContent: workout.title, hidden: !workout.title }),
    ...workout.blocks.map((block) => blockSection(block, onEdit)),
    element('p', { className: 'workout-notes', textContent: workout.notes, hidden: !workout.notes }),
  );
}
