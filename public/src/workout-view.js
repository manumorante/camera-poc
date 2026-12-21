import { element } from './dom.js';
import { exerciseFigure } from './exercise-catalog.js';
import { openExercise } from './exercise-details.js';
import { doseText, workoutRoute, workoutSteps } from './workout-steps.js';

const CLASS_NAME = 'HYBRYD';
const MIN_ROW_HEIGHT = 40;

const title = document.querySelector('#workout-title');
const now = document.querySelector('#now');
const route = document.querySelector('#route');
const previousButton = document.querySelector('#previous-step');
const nextButton = document.querySelector('#next-step');

let workout = null;
let steps = [];
let onChange = null;

const exerciseName = (exercise) => exercise.name || exercise.original;
const stepName = ({ exercises }) => exercises.map(exerciseName).join(' + ');
const stepDose = ({ exercises, instructions }) =>
  exercises.length > 1 ? instructions : [doseText(exercises[0]), exercises[0].load].filter(Boolean).join(' · ');

function exerciseCard(exercise) {
  return element('button', {
    type: 'button',
    className: 'exercise',
    onclick: () => openExercise(exercise, changed),
    children: [
      exerciseFigure(exercise),
      element('span', {
        className: 'exercise-text',
        children: [
          element('span', { className: 'name', textContent: exerciseName(exercise) }),
          element('span', { className: 'dose', textContent: doseText(exercise) }),
          element('span', { className: 'load', textContent: exercise.load }),
          element('span', { className: 'badge', textContent: 'Revisar', hidden: !exercise.uncertain }),
        ],
      }),
    ],
  });
}

function showNow(step) {
  const heading = [step.part, step.instructions].filter(Boolean).join(' · ');
  now.replaceChildren(
    element('h2', { textContent: heading || 'Ahora' }),
    element('div', { className: 'exercises', children: step.exercises.map(exerciseCard) }),
  );
  roomObserver.disconnect();
  roomObserver.observe(now.querySelector('.exercises'));
}

/** Pairs the rows of a long circuit if they are too low, then shrinks the text until it fits, down to half its size. */
function fitNow() {
  const list = now.querySelector('.exercises');
  const count = list.children.length;
  const paired = count > 2 && list.clientHeight / count < MIN_ROW_HEIGHT;
  list.classList.toggle('paired', paired);
  now.style.setProperty('--rows', paired ? Math.ceil(count / 2) : count);

  // Browsers round these heights, so one pixel of difference is not an overflow.
  const overflows = () =>
    [list, ...list.querySelectorAll('.exercise')].some((node) => node.scrollHeight > node.clientHeight + 1);
  let scale = 1;
  do {
    now.style.setProperty('--scale', scale);
    scale -= 0.1;
  } while (scale >= 0.5 && overflows());
}

// The room changes when the phone turns.
const roomObserver = new ResizeObserver(fitNow);

function showNext(step) {
  nextButton.disabled = !step;
  nextButton.replaceChildren(
    element('span', { className: 'label', textContent: 'Siguiente' }),
    ...(step
      ? [
          ...step.exercises.slice(0, 1).map(exerciseFigure),
          element('span', { className: 'name', textContent: stepName(step) }),
          element('span', { className: 'dose', textContent: stepDose(step) }),
          element('span', { className: 'arrow', textContent: '→', ariaHidden: 'true' }),
        ]
      : [element('span', { className: 'name', textContent: 'Nada más: este es el último.' })]),
  );
}

function routeStep({ step, index }) {
  const button = element('button', {
    type: 'button',
    onclick: () => goTo(index),
    children: [
      element('span', { className: 'name', textContent: stepName(step) }),
      element('span', { className: 'dose', textContent: stepDose(step) }),
    ],
  });
  if (index === workout.step) button.setAttribute('aria-current', 'step');
  const classes = [
    step.exercises.length > 1 && 'circuit',
    index < workout.step && 'done',
    step.exercises.some(({ uncertain }) => uncertain) && 'uncertain',
  ];
  return element('li', { className: classes.filter(Boolean).join(' '), children: [button] });
}

function showRoute() {
  const hadFocus = route.contains(document.activeElement);
  route.replaceChildren(
    ...workoutRoute(steps).map((group) =>
      element('section', {
        className: group.part === 'Calentamiento' ? 'warm-up' : '',
        children: [
          element('h3', { textContent: group.part, hidden: !group.part }),
          element('ol', { children: group.steps.map(routeStep) }),
        ],
      }),
    ),
  );
  const current = route.querySelector('[aria-current]');
  current.scrollIntoView({ block: 'nearest' });
  if (hadFocus) current.focus();
}

function render() {
  title.textContent = workout.title || CLASS_NAME;
  showNow(steps[workout.step]);
  showNext(steps[workout.step + 1]);
  showRoute();
  previousButton.disabled = workout.step === 0;
}

function changed() {
  render();
  onChange();
}

function goTo(index) {
  workout.step = index;
  changed();
}

previousButton.addEventListener('click', () => goTo(workout.step - 1));
nextButton.addEventListener('click', () => goTo(workout.step + 1));

/** Shows the workout at its saved step. Progress and edits change `workout` in place and call `onChange`. */
export function showWorkout(newWorkout, newOnChange) {
  workout = newWorkout;
  onChange = newOnChange;
  steps = workoutSteps(workout);
  workout.step ??= 0;
  render();
}
