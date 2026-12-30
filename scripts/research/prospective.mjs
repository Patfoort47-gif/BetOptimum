// Exécution locale, seulement sur les lignes vérifiées par le journal de publication.
import { readFile } from 'node:fs/promises';
import { quality } from '../forecast-quality.mjs';
import { study } from './calibration.mjs';

const archive = JSON.parse(await readFile('data/predictions-history.json', 'utf8'));
const { verified, counts } = await quality(archive);
const [from, validation, test] = process.argv.slice(2);
const start = Date.parse(from);
if (
  ![from, validation, test].every((s) => typeof s === 'string' && s.endsWith('Z')) ||
  !(start < Date.parse(validation) && Date.parse(validation) < Date.parse(test))
)
  throw Error('Indiquer trois bornes UTC croissantes en ISO 8601 avec suffixe Z');
const rows = verified.filter((r) => Date.parse(r.capturedAt) >= start);
console.log(
  JSON.stringify(
    {
      from,
      checked: archive.length,
      verified: verified.length,
      counts,
      study: study(rows, validation, test)
    },
    null,
    2
  )
);
