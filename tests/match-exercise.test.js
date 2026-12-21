import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { matchExercise } from '../public/src/match-exercise.js';

const { exercises } = createRequire(import.meta.url)('@repdb/exercises/exercises.json');
const catalog = exercises.map((exercise) => ({ nameEn: exercise.name_en, nameEs: exercise.name_es }));
const match = (exercise) => matchExercise(catalog, { name: '', ...exercise })?.nameEn ?? null;

test('finds the figure from the usual English names', () => {
  const cases = {
    Squat: 'Barbell Back Squat',
    'Military Press': 'Barbell Overhead Press',
    'Incline Dumbbell Bench Press': 'Incline Dumbbell Press',
    'KB swings': 'Kettlebell Swing',
    'Single-Leg Romanian Deadlift': 'Single Leg Romanian Deadlift',
    'Pull ups': 'Pull-Up',
    'Handstand Push-ups': 'Handstand Push Ups',
    'Face Pull': 'Cable Face Pull',
    Dips: 'Chest Dips',
    'Row erg': 'Rowing Machine',
    'Lunges per leg': 'Lunge',
    'Pull up pronated grip': 'Pull-Up',
    'Run 200 m': 'Running',
    'Run 200 meters': 'Running',
    'Triceps Rope Extension': 'Cable Tricep Pushdown',
    'Double unders': 'Jump Rope',
    'Assault Bike': 'Air Bike',
  };
  for (const [nameEn, expected] of Object.entries(cases)) assert.equal(match({ nameEn }), expected, nameEn);
});

test('finds the figure from a name corrected in Spanish', () => {
  const cases = {
    Sentadilla: 'Barbell Back Squat',
    Dominadas: 'Pull-Up',
    'Remo con barra': 'Bent-Over Barbell Row',
    'Curl de bíceps con mancuernas': 'Dumbbell Bicep Curl',
  };
  for (const [name, expected] of Object.entries(cases)) assert.equal(match({ name }), expected, name);
});

test('shows no figure rather than a wrong one', () => {
  for (const nameEn of ['', 'Press', 'Dumbbell', 'Made Up Exercise', 'Kettlebell Bench Press', 'Decline Squat']) {
    assert.equal(match({ nameEn }), null, nameEn);
  }
});
