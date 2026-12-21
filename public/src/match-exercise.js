// Finds the catalog figure for an exercise. A wrong figure is worse than none, so the movement
// must be the same word for word and the equipment must not contradict what was written.

/** Different ways to write the same thing, applied in order to lowercase text without accents. */
const SYNONYMS = [
  [/\b(db|dbs|dumbbells|mancuernas?)\b/g, 'dumbbell'],
  [/\b(kb|kbs|kettlebells|pesas? rusas?)\b/g, 'kettlebell'],
  [/\b(bb|barra)\b/g, 'barbell'],
  [/\b(barbell z|ez barbell|ez bar)\b/g, 'ezbar'],
  [/\b(poleas?|cables)\b/g, 'cable'],
  [/\bmaquina\b/g, 'machine'],
  [/\b(bandas?|band|resistance band)\b/g, 'banded'],
  [/\b(peso corporal|air(?= squat))\b/g, 'bodyweight'],
  [/\b(single|one|1) arm(ed)?\b|\ba (un brazo|una mano)\b/g, 'onearm'],
  [/\b(single|one|1) leg(ged)?\b|\ba una pierna\b/g, 'oneleg'],
  [/\bpull ?ups?\b/g, 'pullup'],
  [/\bchin ?ups?\b/g, 'chinup'],
  [/\bpush ?ups?\b/g, 'pushup'],
  [/\bsit ?ups?\b/g, 'situp'],
  [/\bstep ?ups?\b/g, 'stepup'],
  [/\bpush ?downs?\b/g, 'pushdown'],
  [/\b(military|strict|shoulder|overhead) press\b/g, 'overhead press'],
  [/\bfarmers? (carry|walk)\b/g, 'farmer walk'],
  [/\bback squat\b/g, 'barbell squat'],
  [/\b(rowing( machine| ergometer| erg)?|row erg|rower)\b/g, 'rowing'],
  [/\b(treadmill )?(running|run)\b/g, 'running'],
  [/\b(skipping|double unders?|skipping rope)\b/g, 'jump rope'],
  [/\b(ab|abs) (wheel|roller)( roll ?outs?)?\b/g, 'ab wheel'],
  [/\b(calories|cal)\b/g, ''],
  [/\b(pronated|overhand|prono|prona)( grip)?\b/g, ''],
  [/\b(per|each|por|cada) (leg|side|arm|pierna|lado|brazo)\b/g, ''],
  [/\b\d+ ?(m|km|kg|s|min|metros|meters?)\b/g, ''],
  [/\b(triceps? rope|rope triceps?) (extension|pushdown)s?\b/g, 'cable pushdown'],
  [/\b(assault|echo|fan) bike\b/g, 'air bike'],
  [/\bincline (barbell |dumbbell )?bench press\b/g, 'incline $1press'],
  // What a trainer usually means when only the short name is written.
  [/^(dips?|fondos?)$/g, 'chest dips'],
  [/^(leg|hamstring) curls?$/g, 'lying leg curl'],
  [/^cable rows?$/g, 'seated cable row'],
  [/^face pulls?$/g, 'cable face pull'],
  [/^hollow (hold|rock)s?$/g, 'hollow body hold'],
  [/^sentadillas?( con barbell)?$/g, 'barbell squat'],
  [/^remo con barbell$/g, 'barbell row'],
  [/^elevacion(es)? lateral(es)?$/g, 'dumbbell lateral raise'],
];

/** Words that do not change the movement. */
const NOISE = new Set(
  (
    'a al con de del el en la las los por the with on to and y ' +
    'standing conventional bent over biceps bicep triceps tricep exercise'
  ).split(' '),
);

/** Equipment, from the most to the least usual when the whiteboard does not say it. */
const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'bodyweight',
  'cable',
  'machine',
  'kettlebell',
  'ezbar',
  'banded',
  'trx',
  'smith',
];

const singular = (word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);

function parse(name) {
  let text = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  for (const [pattern, word] of SYNONYMS) text = text.replace(pattern, word).trim();
  const words = [
    ...new Set(
      text
        .split(' ')
        .filter((word) => word && !NOISE.has(word))
        .map(singular),
    ),
  ];
  return {
    movement: words
      .filter((word) => !EQUIPMENT.includes(word))
      .sort()
      .join(' '),
    equipment: words.filter((word) => EQUIPMENT.includes(word)),
  };
}

/** Lower is better; Infinity means other equipment. Entries that do not name any fit all. */
function equipmentDistance(wanted, offered) {
  if (wanted.length === 0) return offered.length === 0 ? 0 : 1 + EQUIPMENT.indexOf(offered[0]);
  if (offered.length === 0) return 1;
  return wanted.join() === offered.join() ? 0 : Infinity;
}

function findByName(catalog, name, field) {
  const wanted = parse(name);
  if (!wanted.movement) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const entry of catalog) {
    const offered = parse(entry[field]);
    if (offered.movement !== wanted.movement) continue;
    const distance = equipmentDistance(wanted.equipment, offered.equipment);
    if (distance < bestDistance) [best, bestDistance] = [entry, distance];
  }
  return best;
}

/** Returns the catalog entry for { name, nameEn }, or null when there is no clear match. */
export function matchExercise(catalog, { name, nameEn = '' }) {
  return (
    findByName(catalog, nameEn, 'nameEn') ?? findByName(catalog, name, 'nameEs') ?? findByName(catalog, name, 'nameEn')
  );
}
