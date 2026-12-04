import { readFile, writeFile } from 'node:fs/promises';
import { scoreSnapshots } from './score-shadow-model.mjs';
import { marketSpec } from '../src/model/markets.js';

const [historyFile, reportFile, ...snapshotFiles] = process.argv.slice(2);
if (!historyFile || !reportFile)
  throw new Error(
    'Usage : node scripts/weekly-shadow-report.mjs historique.json rapport.json [snapshots...]'
  );
const history = JSON.parse(await readFile(historyFile, 'utf8'));
const snapshots = await Promise.all(
  snapshotFiles.map(async (file) => JSON.parse(await readFile(file, 'utf8')))
);
const dayInParis = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  dateStyle: 'short'
});
const today = dayInParis.format(new Date());
const end = new Date(today + 'T00:00:00Z');
const start = new Date(end.getTime() - 7 * 86400000).toISOString().slice(0, 10);
const last = new Date(end.getTime() - 86400000).toISOString().slice(0, 10);
const rows = history.rows.filter(({ kickoff }) => {
  const day = dayInParis.format(new Date(kickoff * 1000));
  return day >= start && day <= last;
});
const { result1N2, markets } = scoreSnapshots({ rows }, snapshots);
const primary = [
  ['1N2', result1N2],
  ['Plus de 2,5 buts', markets.find(({ key }) => key === 'over')],
  ['BTTS', markets.find(({ key }) => key === 'btts')]
];
const report = {
  start,
  end: last,
  timezone: 'Europe/Paris',
  snapshots: snapshots.length,
  result1N2,
  markets
};
await writeFile(reportFile, JSON.stringify(report, null, 2) + '\n');

const decimal = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4
});
const format = (value) => (value == null ? '—' : decimal.format(value));
function printTable(entries) {
  console.log(
    '| Marché | Réglés | Ajustés | Remboursés | Brier actuel | Brier candidat | Calibration actuelle | Calibration candidat |'
  );
  console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const [label, market] of entries)
    console.log(
      `| ${label} | ${market?.count ?? 0} | ${market?.adjusted ?? 0} | ${market?.refunded ?? 0} | ${format(market?.referenceBrier)} | ${format(market?.candidateBrier)} | ${format(market?.referenceCalibrationError)} | ${format(market?.candidateCalibrationError)} |`
    );
}

console.log(`# Comparaison des modèles du ${start} au ${last}\n`);
console.log(
  `${snapshots.length} archives lues. Période définie par le coup d’envoi, en heure de Paris. Un score plus bas est meilleur.\n`
);
if (!markets.length)
  console.log(
    'Aucune sélection réglée et associée à une prévision admissible sur cette période.\n'
  );
printTable(primary);
if (markets.length) {
  console.log('\n<details><summary>Détail par sélection</summary>\n');
  printTable(markets.map((market) => [marketSpec(market.key)?.label ?? market.key, market]));
  console.log('\n</details>');
}
