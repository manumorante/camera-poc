import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseWorkout } from '../server/parse-workout.js';

const instructionsAfter = (instructions, reps) =>
  parseWorkout(
    JSON.stringify({ blocks: [{ part: 'Calentamiento', instructions, exercises: [{ name: 'Remo', reps }] }] }),
  ).blocks[0].instructions;

test('removes from the block a dose that belongs to its exercise, however it is written', () => {
  for (const [instructions, reps] of [
    ['5 minutos', "5'"],
    ['5 min', '5 minutos'],
    ["5'", '5 min'],
    ['30 s', '30"'],
  ]) {
    assert.equal(instructionsAfter(instructions, reps), '', `${instructions} / ${reps}`);
  }
});

test('keeps the block instructions when they say something else', () => {
  assert.equal(instructionsAfter('10 min', '5 min'), '10 min');
  assert.equal(instructionsAfter('AMRAP 5 min', '5 min'), 'AMRAP 5 min');
  assert.equal(instructionsAfter('5 min', '5 s'), '5 min');
  assert.equal(instructionsAfter('3 rondas', ''), '3 rondas');
});
