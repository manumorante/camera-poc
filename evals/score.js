import { normalizeDose } from '../server/dose.js';

const plain = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Ignores differences that mean the same to the athlete, such as "por pierna" and "por lado". */
const dose = (value) =>
  normalizeDose(plain(value).replace(/(\/|por |cada )(pierna|lado|brazo)|c\/[lu]/g, 'por lado'))
    .replace(/[@+]/g, '')
    .replace(/(^\d+)reps$/, '$1');

const flatten = (blocks) =>
  blocks.flatMap(({ exercises, ...block }) => exercises.map((exercise) => ({ block, exercise })));

/** Compares a reading with what the board says. Returns the number of data checked and what differs. */
export function scoreReading(workout, expectedBlocks) {
  const pending = flatten(workout.blocks);
  const errors = [];
  let checked = 0;

  for (const { block, exercise } of flatten(expectedBlocks)) {
    const [name, sets, reps, load] = exercise;
    const matches = ({ exercise: read }) => new RegExp(name).test(plain(`${read.name} / ${read.nameEn}`));
    // The same exercise can be twice on a board, so the one in the right part goes first.
    const inPart = pending.findIndex((read) => matches(read) && read.block.part === block.part);
    const index = inPart >= 0 ? inPart : pending.findIndex(matches);
    checked += 1;
    if (index < 0) {
      errors.push(`falta «${name}»`);
      continue;
    }

    const [read] = pending.splice(index, 1);
    const check = (field, found, expected, isRight) => {
      checked += 1;
      if (!isRight) errors.push(`${read.exercise.name}: ${field} «${found}», debía ser «${expected}»`);
    };
    for (const [field, expected] of Object.entries({ sets, reps, load })) {
      check(field, read.exercise[field], expected, dose(read.exercise[field]) === dose(expected));
    }
    if (block.part) check('part', read.block.part, block.part, read.block.part === block.part);
    const { instructions = '' } = block;
    const found = dose(read.block.instructions);
    check(
      'instructions',
      read.block.instructions,
      instructions,
      instructions ? found.includes(dose(instructions)) : !found,
    );
  }

  for (const { exercise } of pending) {
    checked += 1;
    errors.push(`sobra «${exercise.name}»`);
  }
  return { checked, errors };
}
