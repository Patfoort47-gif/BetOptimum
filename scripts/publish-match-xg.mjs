// Réunit les xG d'équipe et le calendrier public sans transmettre le secret au navigateur.
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { checkPitchApiXg } from './check-pitchapi-xg.mjs';

const leagueIds = {
  'Ligue des champions': 2,
  'Coupe du monde des clubs': 3412,
  'Premier League': 8,
  'La Liga': 564,
  Bundesliga: 82,
  'Serie A': 384,
  'Ligue 1': 301,
  'Ligue des nations': 1538,
  'Qualifications Coupe du monde': 720,
  'Europa League': 5,
  'FA Cup': 24,
  'Coupe de France': 307,
  'Copa del Rey': 570,
  'Coppa Italia': 390,
  'DFB-Pokal': 109,
  'Conference League': 2286,
  'Carabao Cup': 27,
  'Ligue 2': 304
};
const normalize = (name) =>
  String(name ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// Variantes usuelles d'un même club dans les calendriers des fournisseurs.
const clubAliases = new Map(
  [
    ['Bodø/Glimt', 'FK Bodø/Glimt', 'Bodo Glimt'],
    ['LASK', 'LASK Linz'],
    ['Feyenoord', 'Feyenoord Rotterdam'],
    ['Porto', 'FC Porto'],
    ['Atlético Madrid', 'Atlético de Madrid', 'Atletico Madrid'],
    ['Viking', 'Viking FK'],
    ['Inter', 'Inter Milan', 'Internazionale', 'FC Internazionale Milano'],
    ['Stuttgart', 'VfB Stuttgart'],
    ['Lille', 'LOSC Lille'],
    ['Bayern Munich', 'Bayern München', 'FC Bayern München'],
    ['Paris Saint-Germain', 'Paris SG', 'PSG'],
    ['Roma', 'AS Roma'],
    ['Olympiacos', 'Olympiakos', 'Olympiacos Piraeus'],
    ['Milan', 'AC Milan'],
    ['Lyon', 'Olympique Lyonnais'],
    ['Lillestrøm', 'Lillestrøm SK'],
    ['Rennes', 'Stade Rennais', 'Stade Rennais FC'],
    ['Sunderland', 'Sunderland AFC'],
    ['Hoffenheim', 'TSG Hoffenheim', 'TSG 1899 Hoffenheim'],
    ['Sturm Graz', 'SK Sturm Graz'],
    ['Ajax', 'Ajax Amsterdam', 'AFC Ajax'],
    ['Thun', 'FC Thun'],
    ['Hearts', 'Heart of Midlothian'],
    ['Monaco', 'AS Monaco'],
    ['Jablonec', 'FK Jablonec'],
    ['Lugano', 'FC Lugano']
  ].flatMap(([canonical, ...aliases]) =>
    aliases.map((alias) => [normalize(alias), normalize(canonical)])
  )
);
const club = (name) => {
  const key = normalize(name);
  return clubAliases.get(key) ?? key;
};

function* matchedFixtures(matches, fixtures) {
  const index = new Map();
  for (const fixture of fixtures) {
    const participants = fixture.participants ?? [];
    const home = club(participants.find((team) => team.meta?.location === 'home')?.name);
    const away = club(participants.find((team) => team.meta?.location === 'away')?.name);
    if (!home || !away || !Number.isFinite(fixture.starting_at_timestamp)) continue;
    const key = [fixture.league_id, home, away].join(':');
    const candidates = index.get(key) ?? new Map();
    candidates.set(fixture.id, fixture);
    index.set(key, candidates);
  }
  for (const match of matches) {
    if (!match.completed || match.voided || !/^espn-\d+$/.test(match.id)) continue;
    const league = Object.hasOwn(leagueIds, match.league) ? leagueIds[match.league] : null;
    const key = [league, club(match.home), club(match.away)].join(':');
    const kickoff = Date.parse(match.kickoff);
    const candidates = [...(index.get(key)?.values() ?? [])].filter(
      (fixture) => Math.abs(kickoff - fixture.starting_at_timestamp * 1000) <= 15 * 60000
    );
    if (candidates.length === 1) yield [match.id, candidates[0]];
  }
}

export function matchXg(matches, fixtures) {
  const result = {};
  for (const [id, fixture] of matchedFixtures(matches, fixtures)) {
    const goals = (fixture.xgfixture ?? []).filter((stat) => stat.type?.code === 'expected-goals');
    const home = goals.find((stat) => stat.location === 'home')?.data?.value;
    const away = goals.find((stat) => stat.location === 'away')?.data?.value;
    if ([home, away].every((value) => Number.isFinite(value) && value >= 0))
      result[id] = { home, away, source: 'Sportmonks' };
  }
  return result;
}

async function collect(matches, token) {
  const days = matches
    .filter((match) => match.completed && !match.voided && /^\d{4}-\d{2}-\d{2}$/.test(match.date))
    .map((match) => match.date)
    .sort();
  if (!token || !days.length) return {};
  const start = new Date(Date.parse(days[0]) - 86400000).toISOString().slice(0, 10);
  const end = new Date(Date.parse(days.at(-1)) + 86400000).toISOString().slice(0, 10);
  const url = new URL(`https://api.sportmonks.com/v3/football/fixtures/between/${start}/${end}`);
  url.searchParams.set('include', 'participants;xGFixture.type');
  url.searchParams.set('per_page', '50');
  const fixtures = [];
  for (let page = 1; page <= 80; page++) {
    url.searchParams.set('page', String(page));
    const response = await fetch(url, {
      headers: { Authorization: token },
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error(`Réponse Sportmonks HTTP ${response.status}`);
    const { data, pagination } = await response.json();
    if (!Array.isArray(data)) throw new Error('Réponse Sportmonks invalide');
    fixtures.push(...data);
    if (!pagination?.has_more) return matchXg(matches, fixtures);
  }
  throw new Error('Pagination Sportmonks incomplète');
}

const pitchLeagues = {
  'Ligue 1': ['FRA', /^Ligue 1$/i],
  'Ligue 2': ['FRA', /^Ligue 2$/i],
  'Premier League': ['ENG', /^Premier League$/i],
  'La Liga': ['ESP', /^(La Liga|LaLiga|Primera División)$/i],
  Bundesliga: ['GER', /^Bundesliga$/i],
  'Serie A': ['ITA', /^Serie A$/i],
  'Ligue des champions': [null, /^(UEFA )?Champions League$/i],
  'Europa League': [null, /^(UEFA )?Europa League$/i],
  'Conference League': [null, /^(UEFA )?(Europa )?Conference League$/i]
};

async function collectPitch(matches, key) {
  const catalog = await checkPitchApiXg([], key);
  const leagues = Array.isArray(catalog) ? catalog : catalog.leagues;
  const result = {};
  for (const [name, [country, aliases]] of Object.entries(pitchLeagues)) {
    const pending = matches.filter(
      (match) => match.completed && !match.voided && match.league === name
    );
    if (!pending.length) continue;
    const leaguesFound = leagues.filter(
      (league) =>
        /^l_[a-z0-9]+$/i.test(league.id) &&
        (!country || league.country_code === country) &&
        aliases.test(league.name)
    );
    if (leaguesFound.length !== 1) continue;
    const response = await fetch(
      `https://api.pitchapi.dev/v1/leagues/${leaguesFound[0].id}/matches?status=played`,
      {
        headers: { 'X-API-KEY': key },
        redirect: 'error',
        signal: AbortSignal.timeout(12000)
      }
    );
    if (!response.ok) throw new Error(`PitchAPI HTTP ${response.status}`);
    const { data } = await response.json();
    const fixtures = (Array.isArray(data) ? data : data.matches).map((match) => ({
      id: match.id,
      league_id: leagueIds[name],
      starting_at_timestamp: Date.parse(match.time_utc) / 1000,
      participants: [
        { name: match.home_team?.name, meta: { location: 'home' } },
        { name: match.away_team?.name, meta: { location: 'away' } }
      ]
    }));
    const linked = [...matchedFixtures(pending, fixtures)];
    if (!linked.length) continue;
    const stats = await checkPitchApiXg(
      linked.map(([, match]) => match.id),
      key
    );
    const byId = new Map(stats.matches.map((match) => [match.id, match]));
    for (const [id, fixture] of linked) {
      const match = byId.get(fixture.id);
      if (match?.homeXg != null && match.awayXg != null)
        result[id] = { home: match.homeXg, away: match.awayXg, source: 'PitchAPI' };
    }
  }
  return result;
}

export function prepareXgObservations(matches, fresh, previous, retrievedAt) {
  const valid = (entry) =>
    ['Sportmonks', 'PitchAPI'].includes(entry?.source) &&
    ['home', 'away'].every((side) => Number.isFinite(entry[side]) && entry[side] >= 0);
  const published = {};
  const xg = {};
  const coverage = {};
  for (const match of matches) {
    if (!match.completed || match.voided || !/^espn-\d+$/.test(match.id)) continue;
    const league = (coverage[match.league] ??= { completed: 0, collected: 0, cached: 0 });
    league.completed++;
    const observed = fresh[match.id];
    const prior = previous[match.id];
    const kickoff = Date.parse(match.kickoff);
    if (valid(observed) && Number.isFinite(kickoff) && kickoff < Date.parse(retrievedAt)) {
      const entry = { ...observed, availableAt: retrievedAt };
      const sameReading =
        valid(prior) &&
        prior.source === entry.source &&
        prior.home === entry.home &&
        prior.away === entry.away;
      published[match.id] = sameReading ? prior : entry;
      league.collected++;
      if (!match.regulation?.extraTime) xg[match.id] = entry;
    } else if (valid(prior)) {
      published[match.id] = prior;
      league.cached++;
    }
  }
  return { published, archive: { retrievedAt, coverage, xg } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [fixturesFile, publicFile, archiveFile] = process.argv.slice(2);
  if (!fixturesFile || !publicFile || !archiveFile)
    throw new Error(
      'Usage : node scripts/publish-match-xg.mjs fixtures.json public.json archive.json'
    );
  const { matches } = JSON.parse(await readFile(fixturesFile, 'utf8'));
  const previous = await readFile(publicFile, 'utf8')
    .then(JSON.parse)
    .catch((error) => {
      if (error.code === 'ENOENT') return {};
      throw error;
    });
  let fresh = {};
  const failures = [];
  try {
    fresh = await collect(matches, process.env.SPORTMONKS_API_TOKEN);
  } catch (error) {
    failures.push('Sportmonks');
    console.warn('Collecte des xG Sportmonks indisponible.', error.name);
  }
  if (process.env.PITCHAPI_API_KEY) {
    try {
      const fallback = await collectPitch(
        matches.filter((match) => !fresh[match.id]),
        process.env.PITCHAPI_API_KEY
      );
      fresh = { ...fallback, ...fresh };
    } catch (error) {
      failures.push('PitchAPI');
      console.warn('Collecte des xG PitchAPI indisponible.', error.name);
    }
  }
  const { published, archive } = prepareXgObservations(
    matches,
    fresh,
    previous,
    new Date().toISOString()
  );
  await writeFile(publicFile, JSON.stringify(published) + '\n');
  await writeFile(archiveFile, JSON.stringify({ ...archive, failures }, null, 2) + '\n');
  const entries = Object.values(archive.xg);
  console.log(`xG d’équipe publiables pour ${Object.keys(published).length} matchs.`);
  console.log(
    `Observations de recherche : ${entries.length} (Sportmonks : ${entries.filter((entry) => entry.source === 'Sportmonks').length}, PitchAPI : ${entries.filter((entry) => entry.source === 'PitchAPI').length}).`
  );
  if (process.env.GITHUB_STEP_SUMMARY)
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      '## Couverture xG\n\n| Compétition | Terminés | Récupérés | En cache |\n| --- | ---: | ---: | ---: |\n' +
        Object.entries(archive.coverage)
          .map(
            ([league, counts]) =>
              `| ${league} | ${counts.completed} | ${counts.collected} | ${counts.cached} |`
          )
          .join('\n') +
        '\n\nExclusions et provenance : voir l’artefact xG.\n'
    );
}
