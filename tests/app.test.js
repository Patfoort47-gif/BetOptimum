import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.location = { hash: '' };
globalThis.document = {
  querySelector: () => ({
    addEventListener: () => {},
    classList: { add: () => {}, toggle: () => {}, contains: () => false },
    style: {},
    dataset: {},
    set textContent(v) {},
    set innerHTML(v) {}
  }),
  querySelectorAll: () => [],
  documentElement: { classList: { add: () => {}, toggle: () => {}, contains: () => false } }
};
const {
  poisson,
  analyseMatch,
  recommendedMarket,
  confidenceKpi,
  optimizeCombo,
  selectionResult,
  settleBet,
  systemLines,
  settleSystemBet,
  selectSpotlight
} = await import('../src/model/model.js');
const {
  isInSecondaryOddsWindow,
  mergeCachedSecondaryOffers,
  mergeCachedOffers,
  summarizeOffers,
  nextOddsRefresh
} = await import('../src/model/odds-cache.js');
const { parseLiveEvent, liveEntryFromPayload, previousDate } = await import(
  '../src/matches/live.js'
);
const { sameTeam, canonicalTeam } = await import('../src/matches/team-match.js');
test('app.js se charge avec les calculs partagés', async () => {
  await import('../app.js');
});
test('Poisson produit une distribution normalisée', () => {
  let total = 0;
  for (let i = 0; i < 20; i++) total += poisson(i, 1.8);
  assert.ok(Math.abs(total - 1) < 1e-8);
});
test('analyse les probabilités 1N2 et les marchés', () => {
  const a = analyseMatch({
    home: 'A',
    away: 'B',
    homeGoals: 2,
    awayGoals: 1,
    odds: { home: 2, draw: 3, away: 4, over: 2, btts: 2 }
  });
  assert.ok(Math.abs(a.probs.home + a.probs.draw + a.probs.away - 1) < 0.001);
  assert.equal(a.markets.length, 5);
  assert.ok(a.probs.home > a.probs.away);
});
test('le combiné ne sélectionne jamais deux marchés du même match', () => {
  const matches = [1, 2, 3].map((i) => ({
    realOddsMarkets: ['home', 'draw', 'away', 'over', 'btts'],
    oddsBookmakerCounts: { home: 10, draw: 10, away: 10, over: 10, btts: 10 },
    id: String(i),
    home: `A${i}`,
    away: `B${i}`,
    homeGoals: 2,
    awayGoals: 1,
    odds: { home: 2, draw: 3.5, away: 4, over: 1.8, btts: 1.9 }
  }));
  const combo = optimizeCombo(matches, 3, 3);
  assert.equal(new Set(combo.map((x) => x.matchId)).size, combo.length);
  assert.ok(combo.length >= 2);
});
test('le nombre de matchs est une limite maximale', () => {
  const matches = [1, 2, 3, 4, 5].map((i) => ({
    realOddsMarkets: ['home', 'draw', 'away', 'over', 'btts'],
    oddsBookmakerCounts: { home: 10, draw: 10, away: 10, over: 10, btts: 10 },
    id: String(i),
    home: `A${i}`,
    away: `B${i}`,
    homeGoals: 1.8,
    awayGoals: 1,
    odds: { home: 1.7, draw: 3.5, away: 5, over: 1.9, btts: 1.9 }
  }));
  const combo = optimizeCombo(matches, 4, 3);
  assert.ok(combo.length <= 3);
  assert.ok(combo.length >= 2);
});
test('le profil sécurisé écarte les sélections trop risquées', () => {
  const matches = [1, 2, 3].map((i) => ({
    realOddsMarkets: ['home', 'draw', 'away', 'over', 'btts'],
    oddsBookmakerCounts: { home: 10, draw: 10, away: 10, over: 10, btts: 10 },
    id: String(i),
    home: `A${i}`,
    away: `B${i}`,
    homeGoals: 2.4,
    awayGoals: 0.5,
    odds: { home: 1.5, draw: 5, away: 8, over: 2.2, btts: 3 }
  }));
  const combo = optimizeCombo(matches, 2.5, 3, 'safe');
  assert.ok(combo.every((item) => item.probability >= 0.5 && item.odd <= 2.5));
});
test('le prono conseillé privilégie la confiance à un outsider spéculatif', () => {
  const match = {
    home: 'Favori',
    away: 'Outsider',
    homeGoals: 2.4,
    awayGoals: 0.6,
    odds: { home: 1.55, draw: 5, away: 15, over: 1.8, btts: 2.2 }
  };
  assert.equal(recommendedMarket(match), null);
  assert.notEqual(
    recommendedMarket({
      ...match,
      realOddsMarkets: ['home', 'away', 'over', 'btts'],
      oddsBookmakerCounts: { home: 10, away: 10, over: 10, btts: 10 }
    }).key,
    'away'
  );
});
test('l’indice global pondère la forme à 75 % et la confiance du jour à 25 %', () => {
  const predictions = [
      { date: '2026-10-11', status: 'won' },
      ...Array.from({ length: 8 }, (_, index) => ({
        date: `2026-10-${String(12 + index).padStart(2, '0')}`,
        status: index < 6 ? 'won' : 'lost'
      })),
      { date: '2026-10-22', status: 'lost' }
    ],
    matches = [
      { date: '2026-10-22', suggestedPick: { probability: 0.6 } },
      { date: '2026-10-22', suggestedPick: { probability: 0.8 } },
      { date: '2026-10-23', suggestedPick: { probability: 0.99 } }
    ],
    kpi = confidenceKpi(predictions, matches, '2026-10-22');
  assert.equal(kpi.recentCount, 8);
  assert.equal(kpi.wins, 6);
  assert.equal(kpi.todayCount, 2);
  assert.equal(kpi.form, 0.75);
  assert.equal(kpi.todayConfidence, 0.7);
  assert.equal(kpi.score, 0.7375);
});
test('l’indice global reste indisponible si une composante manque', () => {
  const kpi = confidenceKpi([], [], '2026-10-22');
  assert.equal(kpi.score, null);
  assert.equal(kpi.form, null);
  assert.equal(kpi.todayConfidence, null);
});
test('un combiné gagné est réglé seulement quand tous les matchs sont terminés', () => {
  const bet = {
    items: [
      { matchId: 'a', key: 'home' },
      { matchId: 'b', key: 'btts' }
    ]
  };
  assert.equal(
    settleBet(bet, [
      { id: 'a', completed: true, homeScore: 2, awayScore: 0 },
      { id: 'b', completed: false }
    ]),
    'pending'
  );
  assert.equal(
    settleBet(bet, [
      { id: 'a', completed: true, homeScore: 2, awayScore: 0 },
      { id: 'b', completed: true, homeScore: 2, awayScore: 1 }
    ]),
    'won'
  );
});
test('une sélection perdante clôture automatiquement le ticket', () => {
  const bet = {
    items: [
      { matchId: 'a', key: 'over' },
      { matchId: 'b', key: 'away' }
    ]
  };
  assert.equal(settleBet(bet, [{ id: 'a', completed: true, homeScore: 1, awayScore: 0 }]), 'lost');
});
test('un résultat homonyme ne remplace jamais un identifiant archivé', () => {
  const bet = { items: [{ matchId: 'ancien-id', match: 'Paris – Lyon', key: 'home' }] };
  assert.equal(
    settleBet(bet, [
      { id: 'nouvel-id', home: 'Paris', away: 'Lyon', completed: true, homeScore: 2, awayScore: 0 }
    ]),
    'pending'
  );
});
test('chaque ligne du combiné expose son résultat et son score', () => {
  const item = { matchId: 'a', key: 'btts' };
  const result = { id: 'a', completed: true, homeScore: 2, awayScore: 1 };
  assert.deepEqual(selectionResult(item, [result]), { status: 'won', result });
  assert.equal(selectionResult({ ...item, key: 'away' }, [result]).status, 'lost');
});
test('un système 2/3 crée trois doubles et tolère une erreur', () => {
  const items = ['a', 'b', 'c'].map((matchId) => ({ matchId, key: 'home', odd: 2 })),
    lines = systemLines(items, '2of3').map((line) => ({ ...line, stake: 3 })),
    results = [
      { id: 'a', completed: true, homeScore: 2, awayScore: 0 },
      { id: 'b', completed: true, homeScore: 1, awayScore: 0 },
      { id: 'c', completed: true, homeScore: 0, awayScore: 1 }
    ],
    settled = settleSystemBet({ items, systemLines: lines }, results);
  assert.equal(lines.length, 3);
  assert.equal(settled.status, 'won');
  assert.equal(settled.wonLines, 1);
  assert.equal(settled.returnAmount, 12);
});
test('un Yankee crée onze sous-paris', () => {
  assert.equal(
    systemLines(
      [1, 2, 3, 4].map((odd) => ({ odd })),
      'yankee'
    ).length,
    11
  );
});
test('une formule système refuse un nombre de sélections incompatible', () => {
  const items = [1, 2, 3, 4].map((odd) => ({ odd }));
  assert.deepEqual(systemLines(items, '2of3'), []);
  assert.deepEqual(systemLines(items.slice(0, 3), 'yankee'), []);
});
test('l’historique public des pronostics contient des résultats auditables', async () => {
  const items = JSON.parse(
    await readFile(new URL('../data/predictions-history.json', import.meta.url))
  );
  assert.ok(items.length > 0);
  assert.ok(
    items.every(
      (item) =>
        item.id &&
        item.date &&
        item.match &&
        Number(item.odd) > 1 &&
        [
          'pending',
          'provisional',
          'postponed',
          'cancelled',
          'refunded',
          'void',
          'voided',
          'won',
          'lost'
        ].includes(item.status)
    )
  );
  assert.ok(items.some((item) => item.status === 'won'));
  assert.ok(items.some((item) => item.status === 'lost'));
});
test('BET-309 : aucun formulaire ni accès client à l’ajout libre de capital', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8'),
    account = await readFile(new URL('../src/account/account.js', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /id="(?:edit-bankroll|bankroll-form|bankroll-dialog)"/);
  assert.doesNotMatch(account, /addCapital|rpc\('add_capital'/);
  assert.match(html, /L’ajout libre de capital est désactivé/);
});
test('la barre du haut réserve une zone sans chevauchement à la bankroll', async () => {
  const css = (
    await Promise.all(
      ['../styles.css', '../styles/details.css', '../styles/components.css'].map((path) =>
        readFile(new URL(path, import.meta.url), 'utf8')
      )
    )
  ).join('\n');
  assert.match(
    css,
    /\.topbar\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*max-content minmax\(0,\s*1fr\) max-content/
  );
  assert.match(
    css,
    /\.topbar-bankroll strong\s*\{[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap/
  );
});
test('les prochaines actualisations suivent 6 h et 18 h à Paris', () => {
  assert.deepEqual(nextOddsRefresh([6, 18], new Date('2026-10-22T06:00:00Z')), {
    hour: 18,
    tomorrow: false
  });
  assert.deepEqual(nextOddsRefresh([6, 18], new Date('2026-10-22T17:30:00Z')), {
    hour: 6,
    tomorrow: true
  });
});
test('les fournisseurs de cotes sont appelés uniquement par le workflow de collecte', async () => {
  const workflow = await readFile(
    new URL('../.github/workflows/update-fixtures.yml', import.meta.url),
    'utf8'
  );
  assert.match(workflow, /cron: '0 4,16 \* \* \*'/);
  assert.match(workflow, /cron: '0 5,17 \* \* \*'/);
  assert.match(workflow, /github.event.schedule/);
  assert.doesNotMatch(workflow, /date \+%H/);
  assert.doesNotMatch(workflow, /^\s{2}push:/m);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /PROPLINE_MARKET_STAGE: '3'/);
  assert.match(workflow, /PROPLINE_API_KEY/);
  assert.match(workflow, /THE_ODDS_API_KEY: \$\{\{ secrets\.THE_ODDS_API_KEY \}\}/);
});
test('BET-262 : la fenêtre des marchés secondaires couvre les sept prochains jours', () => {
  const now = Date.parse('2026-10-22T12:00:00Z');
  assert.equal(isInSecondaryOddsWindow({ kickoff: '2026-10-29T12:00:00Z' }, now), true);
  assert.equal(isInSecondaryOddsWindow({ kickoff: '2026-10-29T12:00:01Z' }, now), false);
  assert.equal(
    isInSecondaryOddsWindow({ kickoff: '2026-10-23T12:00:00Z', completed: true }, now),
    false
  );
});
test('les dernières cotes BTTS et Over sont conservées sans remplacer une offre fraîche', () => {
  const current = [{ name: 'Book A', home: 2, over: 1.82 }],
    previous = [
      { name: 'Book A', over: 1.91, btts: 1.74 },
      { name: 'Book B', btts: 1.8 }
    ],
    offers = mergeCachedSecondaryOffers(current, previous),
    a = offers.find((x) => x.name === 'Book A'),
    b = offers.find((x) => x.name === 'Book B');
  assert.equal(a.over, 1.82);
  assert.equal(a.overCached, undefined);
  assert.equal(a.btts, 1.74);
  assert.equal(a.bttsCached, true);
  assert.equal(b.btts, 1.8);
  assert.equal(b.bttsCached, true);
});
test('les dernières cotes 1N2 restent disponibles si le fournisseur ne répond pas', () => {
  const offers = mergeCachedOffers([], [{ name: 'Book A', home: 1.8, draw: 3.5, away: 4.2 }]),
    book = offers[0];
  assert.deepEqual([book.home, book.draw, book.away], [1.8, 3.5, 4.2]);
  assert.equal(book.homeCached, true);
});
test('le cache conserve ensemble 1N2, Over et BTTS sans remplacer une cote fraîche', () => {
  const offers = mergeCachedOffers(
      [{ name: 'Book A', home: 1.75 }],
      [{ name: 'Book A', home: 1.8, draw: 3.5, away: 4.2, over: 1.9, btts: 1.82 }]
    ),
    summary = summarizeOffers(offers);
  assert.equal(offers[0].home, 1.75);
  assert.equal(offers[0].homeCached, undefined);
  assert.deepEqual(
    [offers[0].draw, offers[0].away, offers[0].over, offers[0].btts],
    [3.5, 4.2, 1.9, 1.82]
  );
  assert.deepEqual(summary.counts, { home: 1, draw: 1, away: 1, over: 1, btts: 1 });
  assert.deepEqual(summary.cachedMarkets, ['draw', 'away', 'over', 'btts']);
  assert.equal(summary.averages.draw, 3.5);
});
test('le direct ESPN couvre avant-match, jeu, mi-temps, prolongation et fin', () => {
  const event = (state, name, completed = false, clock = '') => ({
      id: '42',
      status: {
        displayClock: clock,
        type: { state, name, completed, detail: name === 'STATUS_HALFTIME' ? 'Half Time' : '' }
      },
      competitions: [
        {
          competitors: [
            { homeAway: 'home', score: '2' },
            { homeAway: 'away', score: { value: 1 } }
          ]
        }
      ]
    }),
    pre = parseLiveEvent(event('pre', 'STATUS_SCHEDULED'), 1),
    live = parseLiveEvent(event('in', 'STATUS_IN_PROGRESS', false, "63'"), 2),
    half = parseLiveEvent(event('in', 'STATUS_HALFTIME'), 3),
    extra = parseLiveEvent(event('in', 'STATUS_EXTRA_TIME', false, "108'"), 4),
    done = parseLiveEvent(event('post', 'STATUS_FINAL', true), 5);
  assert.equal(pre.state, 'pre');
  assert.deepEqual([live.state, live.clock, live.home, live.away], ['in', "63'", 2, 1]);
  assert.equal(half.clock, 'Mi-temps');
  assert.deepEqual([extra.state, extra.clock], ['in', "108'"]);
  assert.deepEqual([done.state, done.completed], ['post', true]);
});
test('le direct retrouve un match dans un scoreboard ou un résumé et calcule la veille', () => {
  const event = {
    id: '99',
    status: { type: { state: 'in' } },
    competitions: [
      {
        competitors: [
          { homeAway: 'home', score: 1 },
          { homeAway: 'away', score: 0 }
        ]
      }
    ]
  };
  assert.equal(liveEntryFromPayload({ events: [event] }, 'espn-99', 10).home, 1);
  assert.equal(liveEntryFromPayload({ header: event }, 'espn-99', 10).away, 0);
  assert.equal(liveEntryFromPayload({ events: [] }, 'espn-99'), null);
  assert.equal(previousDate('2026-01-01'), '2025-12-31');
});
test('les noms fournisseurs sont rapprochés avec alias, accents et mots génériques', () => {
  assert.equal(sameTeam('Stade Rennais FC', 'Rennes'), true);
  assert.equal(sameTeam('Paris Saint-Germain', 'Paris SG'), true);
  assert.equal(sameTeam('Internazionale', 'Inter Milan'), true);
  assert.equal(sameTeam('Atlético de Madrid', 'Atletico Madrid'), true);
  assert.equal(sameTeam('AC Milan', 'Milan'), true);
  assert.equal(sameTeam('Manchester City', 'Leicester City'), false);
  assert.equal(canonicalTeam('Stade Rennais FC'), 'rennes');
});
test('BET-278 : l’affiche sans cote réelle reste masquée', () => {
  assert.equal(
    selectSpotlight(
      [{ id: 'sans', kickoff: '2026-10-22T20:00:00Z', priority: 100, featured: true }],
      Date.parse('2026-10-22T08:00:00Z')
    ),
    null
  );
});

test('le générateur peut dépasser cinq matchs et cherche dans tout le calendrier éligible', () => {
  const matches = Array.from({ length: 24 }, (_, index) => ({
    id: String(index),
    home: `A${index}`,
    away: `B${index}`,
    homeGoals: 2.4,
    awayGoals: 0.5,
    realOddsMarkets: ['home'],
    oddsBookmakerCounts: { home: 10 },
    odds: { home: 1.25 }
  }));
  assert.equal(optimizeCombo(matches, 1.25 ** 7, 24).length, 7);
  const lateMatches = matches.map((match, index) =>
    index < 18 ? { ...match, odds: { home: 1.5 } } : match
  );
  const combo = optimizeCombo(lateMatches, 1.25 ** 2, 24);
  assert.equal(combo.length, 2);
  assert.ok(combo.every((pick) => Number(pick.matchId) >= 18));
  assert.deepEqual(optimizeCombo([], 3, 0), []);
});
