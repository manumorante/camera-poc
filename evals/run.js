/** Reads the simulated boards with the published app and scores the result. Each board costs about 0.0013 $. */
import { readFile } from 'node:fs/promises';
import { scoreReading } from './score.js';

const PRODUCTION = 'https://camera-poc-seven.vercel.app';
const [target = PRODUCTION, ...only] = process.argv.slice(2);

const boards = JSON.parse(await readFile(new URL('boards.json', import.meta.url), 'utf8'));
const names = Object.keys(boards).filter((name) => only.length === 0 || only.includes(name));

async function readBoard(name) {
  const response = await fetch(new URL('/api/analyze', target), {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg', ...(process.env.EVAL_COOKIE && { Cookie: process.env.EVAL_COOKIE }) },
    body: await readFile(new URL(`boards/${name}.jpg`, import.meta.url)),
  });
  const result = await response.json().catch(() => null);
  if (!result?.workout) throw new Error(result?.error || `respuesta ${response.status}`);
  return result.workout;
}

const results = await Promise.all(
  names.map(async (name) => {
    try {
      return { name, ...scoreReading(await readBoard(name), boards[name]) };
    } catch (error) {
      return { name, failure: error.message };
    }
  }),
);

let checked = 0;
let right = 0;
for (const { name, failure, ...score } of results) {
  if (failure) {
    console.log(`✗ ${name}: sin lectura (${failure})`);
    process.exitCode = 1;
    continue;
  }
  checked += score.checked;
  right += score.checked - score.errors.length;
  console.log(`${score.errors.length ? '~' : '✓'} ${name}: ${score.checked - score.errors.length}/${score.checked}`);
  for (const error of score.errors) console.log(`    ${error}`);
}
if (checked) console.log(`\nAcierto: ${((100 * right) / checked).toFixed(1)} % (${right} de ${checked} datos)`);
