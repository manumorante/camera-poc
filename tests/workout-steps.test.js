import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doseText, stepDose, stepName, workoutRoute, workoutSteps } from '../public/src/workout-steps.js';

const exercises = (...names) => names.map((name) => ({ name }));

test('makes a step of each exercise and of each whole circuit', () => {
  const steps = workoutSteps({
    blocks: [
      { part: 'Calentamiento', instructions: '', exercises: exercises('Bici') },
      { part: 'Fuerza', instructions: '', exercises: exercises('Sentadilla', 'Remo') },
      { part: 'Fuerza', instructions: 'EMOM 8 min', exercises: exercises('Peso muerto') },
      { part: 'Cardio', instructions: 'AMRAP 12 min', exercises: exercises('Burpees', 'Carrera') },
    ],
  });
  assert.deepEqual(
    steps.map((step) => step.exercises.map(({ name }) => name)),
    [['Bici'], ['Sentadilla'], ['Remo'], ['Peso muerto'], ['Burpees', 'Carrera']],
  );
  assert.deepEqual(
    workoutRoute(steps).map(({ part, steps: group }) => [part, group.map(({ index }) => index)]),
    [
      ['Calentamiento', [0]],
      ['Fuerza', [1, 2, 3]],
      ['Cardio', [4]],
    ],
  );
});

test('reads workouts saved before classes had parts', () => {
  const steps = workoutSteps({ blocks: [{ name: 'A', instructions: '', exercises: exercises('Fondos') }] });
  assert.equal(steps[0].part, '');
});

test('writes sets and repetitions briefly', () => {
  const dose = (sets, reps) => doseText({ sets, reps });
  assert.deepEqual(
    [dose('4', '8'), dose('', '10'), dose('3', ''), dose('', '200 m'), dose('', '')],
    ['4 × 8', '10 reps', '3 series', '200 m', ''],
  );
});

test('names and summarises a step', () => {
  const squat = { name: 'Sentadilla', sets: '5', reps: '5', load: '75 %' };
  const unread = { name: '', original: 'xx 10', sets: '', reps: '10', load: '' };
  const single = { instructions: 'EMOM 8 min', exercises: [squat] };
  const circuit = { instructions: '3 rondas', exercises: [squat, unread] };
  assert.deepEqual([stepName(single), stepDose(single)], ['Sentadilla', '5 × 5 · 75 %']);
  assert.deepEqual([stepName(circuit), stepDose(circuit)], ['Sentadilla + xx 10', '3 rondas']);
});
