import { readFile, writeFile } from 'node:fs/promises';

const [output, ...archives] = process.argv.slice(2);
if (!output || !archives.length)
  throw new Error(
    'Usage : node scripts/merge-xg-observations.mjs signaux.json archive1.json [...]'
  );
const xg = {};
for (const file of archives) {
  const archive = JSON.parse(await readFile(file, 'utf8'));
  for (const [id, entry] of Object.entries(archive.xg ?? {})) {
    const available = Date.parse(entry.availableAt);
    if (
      !/^espn-\d+$/.test(id) ||
      !Number.isFinite(available) ||
      !['Sportmonks', 'PitchAPI'].includes(entry.source) ||
      ![entry.home, entry.away].every((value) => Number.isFinite(value) && value >= 0)
    )
      continue;
    if (!xg[id] || available < Date.parse(xg[id].availableAt)) xg[id] = entry;
  }
}
await writeFile(output, JSON.stringify({ xg }, null, 2) + '\n');
console.log(`${Object.keys(xg).length} matchs avec une première observation xG.`);
