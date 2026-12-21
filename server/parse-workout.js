import { AnalysisError } from './analysis-error.js';
import { normalizeDose } from './dose.js';
import { EXERCISE_TEXT_FIELDS, PARTS } from './whiteboard-prompt.js';

const clean = (value) => (typeof value === 'string' ? value.trim() : '');
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);

/** A lone number, as in "10 burpees", means repetitions, but the model sometimes calls it sets. */
function fixLoneNumber(exercise) {
  const writesSets = /\d\s*[x×*]|[x×]\s*\d|series|sets|rondas|rounds/i.test(exercise.original);
  if (!exercise.sets || exercise.reps || !exercise.original || writesSets) return exercise;
  return { ...exercise, sets: '', reps: exercise.sets };
}

/** In "5' row + hip mobility", the time belongs to the row, but the model sometimes gives it to the block too. */
function fixCopiedDose(block) {
  const dose = normalizeDose(block.instructions);
  const isCopied = block.exercises.some(({ reps }) => reps && normalizeDose(reps) === dose);
  return isCopied ? { ...block, instructions: '' } : block;
}

/** Keeps only known fields, so the page can rely on the shape whatever the model returns. */
export function parseWorkout(content) {
  let data;
  try {
    data = JSON.parse(content);
  } catch {
    data = null;
  }
  if (!Array.isArray(data?.blocks)) {
    throw new AnalysisError('La IA no ha devuelto un entrenamiento válido. Vuelve a intentarlo.');
  }

  const blocks = data.blocks
    .map((block) => ({
      part: PARTS.includes(block?.part) ? block.part : '',
      instructions: clean(block?.instructions),
      exercises: (Array.isArray(block?.exercises) ? block.exercises : [])
        .map((exercise) => ({
          ...Object.fromEntries(EXERCISE_TEXT_FIELDS.map((field) => [field, clean(exercise?.[field])])),
          name: capitalize(clean(exercise?.name)),
          uncertain: exercise?.uncertain === true,
        }))
        .filter((exercise) => exercise.name || exercise.original)
        .map(fixLoneNumber),
    }))
    .filter((block) => block.exercises.length > 0)
    .map(fixCopiedDose);

  if (blocks.length === 0) {
    throw new AnalysisError('No se han encontrado ejercicios. Acércate a la pizarra y evita los reflejos.', 422);
  }
  return { title: clean(data.title), blocks };
}
