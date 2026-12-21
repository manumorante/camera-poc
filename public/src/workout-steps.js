/**
 * Splits a workout into what is done at one time: a single exercise,
 * or a whole circuit when its exercises share rounds or a clock.
 * Returns [{ part, instructions, exercises }] in whiteboard order.
 */
export function workoutSteps(workout) {
  return workout.blocks.flatMap(({ part = '', instructions, exercises }) => {
    const isCircuit = Boolean(instructions) && exercises.length > 1;
    const groups = isCircuit ? [exercises] : exercises.map((exercise) => [exercise]);
    return groups.map((group) => ({ part, instructions, exercises: group }));
  });
}

/** Groups consecutive steps of the same part of the class: [{ part, steps: [{ step, index }] }]. */
export function workoutRoute(steps) {
  const route = [];
  steps.forEach((step, index) => {
    if (route.at(-1)?.part !== step.part) route.push({ part: step.part, steps: [] });
    route.at(-1).steps.push({ step, index });
  });
  return route;
}

/** "4 × 8", "10 reps", "3 series", "200 m"… */
export function doseText({ sets, reps }) {
  if (sets && reps) return `${sets} × ${reps}`;
  if (sets) return `${sets} series`;
  return /^\d+$/.test(reps) ? `${reps} reps` : reps;
}

export const exerciseName = (exercise) => exercise.name || exercise.original;
/** "Burpees + Dominadas" for a circuit. */
export const stepName = ({ exercises }) => exercises.map(exerciseName).join(' + ');
/** What to do in a step, briefly: the rounds or clock of a circuit, or the dose and load of an exercise. */
export const stepDose = ({ exercises, instructions }) =>
  exercises.length > 1 ? instructions : [doseText(exercises[0]), exercises[0].load].filter(Boolean).join(' · ');
