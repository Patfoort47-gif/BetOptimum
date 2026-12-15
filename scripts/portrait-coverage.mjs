import { cutouts } from '../src/matches/thesportsdb-photos.js';
// Les correspondances ne garantissent pas qu'une URL distante restera disponible.
import { readFile } from 'node:fs/promises';
import { apiPhotos } from '../src/matches/api-player-photos.js';
import { portraits } from '../src/matches/player-catalog.js';

const clubs = JSON.parse(
  await readFile(new URL('../config/portrait-roster.json', import.meta.url))
);
const { standings } = JSON.parse(await readFile(new URL('../data/fixtures.json', import.meta.url)));
const leagues = {
  'Ligue 1': 'fra.1',
  'Premier League': 'eng.1',
  'La Liga': 'esp.1',
  'Serie A': 'ita.1',
  Bundesliga: 'ger.1'
};
const rows = [
  'Championnat,Club,ID ESPN,Effectif,Portraits locaux,API-Football,TheSportsDB,Total référencé'
];
for (const [league, slug] of Object.entries(leagues)) {
  const members = standings[league].groups.flatMap((group) => group.rows);
  let total = 0,
    covered = 0,
    count = 0,
    remote = 0,
    sportsdb = 0;
  for (const { id, name } of members) {
    const club = clubs[id];
    if (!club || club.league !== slug) throw Error('Effectif à actualiser pour ' + name);
    const players = Object.keys(club.players);
    const available = players.filter((key) => Object.hasOwn(portraits, key));
    const extra = players.filter((key) => !portraits[key] && apiPhotos[key]).length;
    const added = players.filter(
      (key) => !portraits[key] && !apiPhotos[key] && cutouts[key]
    ).length;
    sportsdb += added;
    remote += extra;
    if (available.length || extra || added) covered++;
    total += players.length;
    count += available.length;
    rows.push(
      [
        league,
        JSON.stringify(name),
        id,
        players.length,
        available.length,
        extra,
        added,
        available.length + extra + added
      ].join(',')
    );
  }
  console.error(
    `${league} : ${covered}/${members.length} clubs, ${count + remote + sportsdb}/${total} joueurs dont ${remote} via API-Football et ${sportsdb} via TheSportsDB`
  );
}
console.log(rows.join('\n'));
