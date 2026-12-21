// Copies the exercise figures from the RepDB package into the site. Its licence does not allow
// republishing the dataset, so public/catalog is built on each deploy and never committed.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const dataset = createRequire(import.meta.url).resolve('@repdb/exercises/exercises.json');
const output = new URL('../public/catalog/', import.meta.url);

const { exercises } = JSON.parse(await readFile(dataset, 'utf8'));
const catalog = exercises.map((exercise) => {
  const { start, peak, main } = exercise.images.flat;
  return {
    nameEn: exercise.name_en,
    nameEs: exercise.name_es,
    instructions: exercise.instructions_es,
    images: [start, peak, main].filter(Boolean).map((file) => path.basename(file)),
  };
});

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(path.join(path.dirname(dataset), 'images/flat'), new URL('images', output), { recursive: true });
await writeFile(new URL('exercises.json', output), JSON.stringify(catalog));
console.log(`Catálogo generado: ${catalog.length} ejercicios.`);
