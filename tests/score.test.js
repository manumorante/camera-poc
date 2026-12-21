import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreReading } from '../evals/score.js';

const expected = [{ part: 'Fuerza', exercises: [['zancada', '3', '12 por lado', '60 kg']] }];
const reading = (changes = {}) => ({
  blocks: [
    {
      part: 'Fuerza',
      instructions: '',
      exercises: [{ name: 'Zancadas', nameEn: 'Lunge', sets: '3', reps: '12 por pierna', load: '60kg', ...changes }],
    },
  ],
});

test('accepts a right reading written in another way', () => {
  assert.deepEqual(scoreReading(reading(), expected), { checked: 6, errors: [] });
});

test('reports wrong, missing and extra data', () => {
  assert.match(scoreReading(reading({ reps: '10' }), expected).errors.join(), /reps «10», debía ser «12 por lado»/);
  const { errors } = scoreReading(reading({ name: 'Prensa', nameEn: 'Leg Press' }), expected);
  assert.deepEqual(errors, ['falta «zancada»', 'sobra «Prensa»']);
});
