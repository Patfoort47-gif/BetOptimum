import { matchReading, studies } from './studies.mjs';
import { escapeHtml as e } from '../../src/core/html.js';
import { parisDate, poisson } from '../../src/model/model.js';
import { marketSpec } from '../../src/model/markets.js';
import { quoteAvailable, selectionBookmakerCount } from '../../src/model/quote-policy.js';
import { predictionReport, publicPredictionHistory } from '../../src/history/prediction-report.js';
import { calibrationReport } from '../../src/history/prediction-calibration.js';
import { competitions, guides } from './content.mjs';
import { articles } from './articles.mjs';
import { hasScore, matchPath, slug } from './snapshots.mjs';
import { link, list, origin, paragraph, section, table } from './render.mjs';

const leaguePaths = new Map(competitions.map(([name, key]) => [name, `/competitions/${key}/`]));
const sides = ['home', 'away'];
const localTime = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Paris'
});
const time = (value) =>
  Number.isFinite(Date.parse(value))
    ? `<time datetime="${e(value)}">${e(localTime.format(new Date(value)))}</time> (Paris)`
    : 'Date indisponible';
const decimal = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const rate = (n) => `${decimal(n * 100)} %`;
const score = (m) => `${m.homeScore} – ${m.awayScore}`;
const label = (m) => `${m.home} – ${m.away}`;
const links = (entries) => list(entries.map(([path, title]) => link(path, title)));
const unavailable = paragraph('Données indisponibles pour cet échantillon.');
const sectionIf = (title, body) => (body ? section(title, body) : '');
const sectionLinks = (entries) => section('Pour approfondir', links(entries));
const recent = (a, b) => String(b.kickoff ?? b.date).localeCompare(String(a.kickoff ?? a.date));
const goals = (games, name) => {
  const values = games.map((g) => [
    g[name + 'Score'],
    g[(name === 'home' ? 'away' : 'home') + 'Score']
  ]);
  return [
    String(games.length),
    ...[0, 1].map((column) =>
      decimal(values.reduce((sum, row) => sum + row[column], 0) / games.length)
    )
  ];
};

export function seoPages(fixtures, forecasts, history, now = Date.now()) {
  const today = parisDate(now);
  const known = fixtures.matches.filter(
    (m) =>
      /^espn-\d+$/.test(m.id) &&
      m.home &&
      m.away &&
      m.league &&
      !m.voided &&
      Number.isFinite(Date.parse(m.kickoff))
  );
  const upcoming = known
    .filter((m) => !m.completed && Date.parse(m.kickoff) > now)
    .sort((a, b) => recent(b, a));
  const results = [
    ...new Map(
      [...forecasts.map((m) => ({ ...m, ...m.result })), ...(fixtures.settlements ?? []), ...known]
        .filter(hasScore)
        .map((m) => [m.id, m])
    ).values()
  ].sort(recent);
  const featured = new Map(
    known
      .filter((m) => leaguePaths.has(m.league) && (m.featured || m.priority >= 70))
      .map((m) => [m.id, { ...m, path: matchPath(m) }])
  );
  const calendarById = new Map(fixtures.matches.map((m) => [m.id, m]));
  for (const forecast of forecasts) {
    const current = calendarById.get(forecast.id);
    featured.set(forecast.id, {
      ...forecast,
      ...forecast.result,
      scheduledKickoff: current?.kickoff ?? forecast.kickoff,
      voided: Boolean(current?.voided || forecast.result?.voided),
      verifiedAt: forecast.result?.verifiedAt
    });
  }

  const standings = new Map(
    competitions.flatMap(([name]) => {
      const entry = fixtures.standings?.[name];
      const age = now - Date.parse(entry?.capturedAt);
      return age >= 0 && age <= 7 * 864e5 && entry?.groups?.length ? [[name, entry]] : [];
    })
  );
  const teamMatches = new Map();
  for (const [league] of competitions) {
    for (const group of fixtures.standings?.[league]?.groups ?? []) {
      for (const row of group.rows) {
        const team = teamMatches.get(row.id) ?? {
          id: row.id,
          name: row.name,
          entries: [],
          leagues: new Set()
        };
        team.leagues.add(league);
        teamMatches.set(row.id, team);
      }
    }
  }
  for (const m of [...known, ...featured.values()]) {
    if (!leaguePaths.has(m.league)) continue;
    for (const side of sides) {
      const id = String(m[side + 'Id']);
      if (!/^\d+$/.test(id) || !m[side]) continue;
      const team = teamMatches.get(id) ?? { id, name: m[side], entries: [], leagues: new Set() };
      team.leagues.add(m.league);
      team.entries.push(m);
      teamMatches.set(id, team);
    }
  }
  const teamPages = new Map(
    [...teamMatches.values()]
      .filter(
        (team) =>
          new Set(team.entries.map((m) => m.id)).size >= 2 ||
          [...team.leagues].some((league) =>
            fixtures.standings?.[league]?.groups.some((group) =>
              group.rows.some((row) => row.id === team.id)
            )
          )
      )
      .map((team) => [team.id, { ...team, path: `/equipes/${slug(team.name)}-${team.id}/` }])
  );
  const teamLink = (name, id) =>
    teamPages.has(String(id)) ? link(teamPages.get(String(id)).path, name) : e(name);
  const matchLink = (m) =>
    featured.has(m.id) ? link(featured.get(m.id).path, label(m)) : e(label(m));
  const matchRows = (rows, limit = 12) =>
    rows.length
      ? list(
          rows
            .slice(0, limit)
            .map(
              (m) =>
                `${matchLink(m)} · ${hasScore(m) ? e(score(m)) + ' · ' : ''}${m.kickoff ? time(m.kickoff) : e(m.date)}`
            )
        )
      : unavailable;
  const sourceDate = `<p>Calendrier ESPN publié le ${time(fixtures.generatedAt)}.</p>`;
  const pages = [];
  const add = (path, title, description, body, extra) =>
    pages.push({ path, title, description, body, ...extra });

  const quotes = upcoming
    .flatMap((m) =>
      ['home', 'draw', 'away']
        .filter((key) => quoteAvailable(m, key))
        .map((key) => [
          matchLink(m),
          e(marketSpec(key, m).label),
          e(decimal(Number(m.odds[key]))),
          e(selectionBookmakerCount(m, key)),
          e(m.oddsCachedMarkets?.includes(key) ? 'Cache' : 'Fournisseur')
        ])
    )
    .slice(0, 24);

  const example = featured.get('espn-401915369');
  const exampleSections =
    example?.probabilities &&
    example.homeStats &&
    example.awayStats &&
    hasScore(example) &&
    !example.voided
      ? {
          'statistiques-football': section(
            'Comparer Liverpool et Porto avant le match',
            table(
              [
                'Équipe',
                'Matchs utilisés',
                'Buts marqués par match',
                'Buts encaissés par match',
                'Source'
              ],
              [
                ['home', example.home],
                ['away', example.away]
              ].map(([side, team]) => {
                const stats = example[side + 'Stats'];
                return [
                  team,
                  stats.sample,
                  decimal(stats.avgScored),
                  decimal(stats.avgConceded),
                  stats.source
                ].map(e);
              }),
              'Forme récente archivée'
            ) +
              paragraph(
                'Les moyennes portent sur les rencontres exploitables pour chaque équipe avant la prévision. Les adversaires et le nombre de matchs diffèrent entre les deux séries.'
              ) +
              `<p>${link(example.path, 'Vérifier la forme récente et le score final')}</p>`
          ),
          'probabilites-football': section(
            'Reproduire le calcul sur Liverpool et Porto',
            paragraph(
              `La prévision archivée utilise ${decimal(example.homeGoals)} but attendu pour Liverpool et ${decimal(example.awayGoals)} pour Porto. Pour le score 2 à 1, appliquez P(k) = exp(−λ) × λᵏ / k! à chaque équipe, puis multipliez P(Liverpool = 2) par P(Porto = 1). Ce score vaut environ ${rate(poisson(2, example.homeGoals) * poisson(1, example.awayGoals))}.`
            ) +
              paragraph(
                `Construisez de la même façon les cases de 0 à 40 buts par équipe. Divisez chaque case par la somme de la grille, puis additionnez les cases selon que le score de Liverpool est supérieur, égal ou inférieur à celui de Porto. L’archive indique respectivement ${rate(example.probabilities.home)}, ${rate(example.probabilities.draw)} et ${rate(example.probabilities.away)}.`
              ) +
              `<p>${link(example.path, 'Vérifier les paramètres et la prévision archivée')}</p>`
          ),
          methodologie: section(
            'Des résultats récents à la prévision',
            paragraph(
              `Pour Liverpool et Porto, prenez les moyennes archivées avant le match. Liverpool marque ${decimal(example.homeStats.avgScored)} buts par rencontre et Porto en encaisse ${decimal(example.awayStats.avgConceded)}. La moyenne des deux, multipliée par 1,08, donne environ ${decimal(example.homeGoals)}. Pour Porto, combinez ses ${decimal(example.awayStats.avgScored)} buts marqués avec les ${decimal(example.homeStats.avgConceded)} buts encaissés par Liverpool, puis multipliez par 0,92. Vous obtenez environ ${decimal(example.awayGoals)}. Les moyennes affichées sont arrondies.`
            ) +
              `<p>${link('/probabilites-football/', 'Passer de ces moyennes au calcul du 1N2')} · ${link(example.path, 'Consulter la prévision et les sources')}</p>`
          )
        }
      : {};

  for (const [key, title, heading, desc, sections] of guides) {
    const related = {
      'pronostics-foot': [
        ['/pronostic-foot-du-jour/', 'Pronostic foot du jour'],
        ['/analyses/', 'Analyses de rencontres'],
        ['/probabilites-football/', 'Interpréter le 1N2'],
        ['/conseils/analyser-match-football/', 'Suivre une méthode d’analyse de match']
      ],
      'statistiques-football': [
        ['/equipes/', 'Données par équipe'],
        ['/competitions/', 'Données par compétition'],
        ['/conseils/statistiques-equipe/', 'Comparer la forme de deux équipes']
      ],
      'probabilites-football': [
        ['/methodologie/', 'Calcul des probabilités par Poisson'],
        ['/performances/', 'Résultats du modèle'],
        ['/lexique-des-paris/', 'Définitions des cotes et de la value']
      ],
      'comparateur-cotes': [
        ['/#matches', 'Ouvrir les marchés dans le calendrier'],
        ['/conseils/interpreter-cote/', 'Calculer le retour et la probabilité implicite']
      ],
      'simulateur-bankroll': [
        ['/#bankroll', 'Ouvrir le simulateur de bankroll'],
        ['/conseils/bankroll-virtuelle/', 'Suivre l’exposition des tickets en cours'],
        ['/performances/', 'Consulter le rendement simulé']
      ],
      methodologie: [
        ['/statistiques-football/', 'Moyennes et échantillons'],
        ['/performances/', 'Registre des pronostics'],
        ['/bilan-des-pronostics/#integrite', 'Origine et intégrité des résultats'],
        ['/conseils/modele-de-poisson-football/', 'Reproduire un calcul avec la loi de Poisson']
      ],
      faq: [
        ['/methodologie/', 'Méthodologie'],
        ['/simulateur-bankroll/', 'Simulation en mode invité']
      ]
    };
    add(
      `/${key}/`,
      title,
      desc,
      sections.map(([h, p]) => section(h, paragraph(p))).join('') +
        (exampleSections[key] ?? '') +
        (key === 'comparateur-cotes'
          ? section(
              'Cotes 1N2 observées sur les prochains matchs',
              `<p>Flux des cotes vérifié le ${time(fixtures.oddsRefreshedAt)}. Ouvrez le marché dans l’application pour comparer les offres par bookmaker et leur fraîcheur.</p>` +
                (quotes.length
                  ? table(
                      ['Match', 'Issue', 'Cote', 'Bookmakers', 'Origine'],
                      quotes,
                      'Cotes observées'
                    )
                  : unavailable)
            )
          : '') +
        sectionLinks(related[key]),
      { heading }
    );
  }

  const todayMatches = known.filter((m) => m.date === today);
  add(
    '/pronostic-foot-du-jour/',
    'Pronostic foot du jour',
    'Retrouvez les rencontres de la journée en heure de Paris et les analyses disponibles.',
    sourceDate +
      section(
        'Rencontres du jour',
        todayMatches.length
          ? matchRows(todayMatches, 30)
          : paragraph(
              'Aucune rencontre du jour dans le calendrier publié. Consultez le calendrier interactif pour vérifier la dernière actualisation.'
            )
      ) +
      sectionLinks([
        ['/', 'Ouvrir le calendrier interactif'],
        ['/analyses/', 'Retrouver les analyses'],
        ['/pronostics-foot/', 'Apprendre à lire un pronostic']
      ]),
    { index: todayMatches.some((m) => featured.get(m.id)?.probabilities) }
  );
  add(
    '/matchs/',
    'Calendrier des matchs de football',
    'Consultez les dates des prochaines rencontres et les derniers scores publiés.',
    sourceDate +
      section('Prochaines rencontres', matchRows(upcoming, 24)) +
      section('Derniers scores officiels', matchRows(results, 24)) +
      sectionLinks([
        ['/', 'Calendrier interactif et filtres'],
        ['/competitions/', 'Calendrier par compétition']
      ])
  );
  const documented = [...featured.values()]
    .filter((m) => m.probabilities && !m.voided)
    .sort(recent);
  const archived = documented.filter((m) => Date.parse(m.kickoff) <= now);
  add(
    '/analyses/',
    'Analyses de matchs de football',
    'Retrouvez les analyses de rencontres, les données observées et les probabilités conservées avant le coup d’envoi.',
    section(
      'Rencontres à venir',
      matchRows(
        upcoming.filter((m) => featured.get(m.id)?.probabilities),
        Infinity
      )
    ) +
      section('Prévisions archivées', matchRows(archived, Infinity)) +
      sectionIf(
        'Exemple à vérifier après le match',
        exampleSections.methodologie
          ? `<p>${link(example.path, 'Liverpool et Porto')}. Comparez l’issue que le modèle jugeait la plus probable au score final ESPN. La fiche permet de vérifier les deux informations.</p>`
          : ''
      ) +
      section(
        'Lire une analyse',
        paragraph(
          'La fiche précise la provenance des statistiques, la date de capture et les données manquantes. Les scores officiels sont ajoutés aux prévisions archivées.'
        )
      ) +
      sectionLinks([
        ['/methodologie/', 'Méthode de calcul'],
        ['/performances/', 'Résultats historiques'],
        ['/matchs/', 'Calendrier complet']
      ])
  );

  const publicRows = publicPredictionHistory(history).filter((row) => row.date <= today);
  const selections = new Map(publicPredictionHistory(history).map((row) => [row.id, row]));
  for (const m of featured.values()) {
    const path = m.path;
    if (!/^\/analyses\/[a-z0-9-]+-espn-\d+\/$/.test(path)) continue;
    const before = Date.parse(m.kickoff);
    const scheduledKickoff = m.scheduledKickoff ?? m.kickoff;
    const previous = results.filter(
      (r) => r.id !== m.id && (r.kickoff ? Date.parse(r.kickoff) < before : r.date < m.date)
    );
    const encounters = previous.filter(
      (r) =>
        m.homeId &&
        m.awayId &&
        [r.homeId, r.awayId].map(String).includes(String(m.homeId)) &&
        [r.homeId, r.awayId].map(String).includes(String(m.awayId))
    );
    const stats = sides
      .map((side) => {
        const s = m[side + 'Stats'];
        const form = (s?.recent ?? []).filter((row) => Date.parse(row.date) < before).slice(0, 5);
        const values =
          m.probabilities && [s?.avgScored, s?.avgConceded].every(Number.isFinite)
            ? paragraph(
                `${s.sample} matchs utilisés : ${decimal(s.avgScored)} but(s) marqué(s) et ${decimal(s.avgConceded)} encaissé(s) par match en moyenne. Source : ${s.source || m.statsSource}.`
              )
            : '';
        const venue = (s?.recent ?? []).filter(
          (row) =>
            Date.parse(row.date) < before &&
            ['V', 'N', 'D'].includes(row.result) &&
            row.opponent &&
            [row.homeScore, row.awayScore].every(Number.isInteger) &&
            row[side === 'home' ? 'away' : 'home'] === row.opponent
        );
        return section(
          `Forme récente de ${m[side]}`,
          values +
            (form.length
              ? list(form.map((row) => `${e(row.opponent)} · ${e(row.result)} · ${time(row.date)}`))
              : unavailable) +
            paragraph(
              venue.length
                ? `Échantillon ${side === 'home' ? 'à domicile' : 'à l’extérieur'} : matchs · buts marqués par match · buts encaissés par match : ${goals(venue, side).join(' · ')}.`
                : `Statistiques ${side === 'home' ? 'à domicile' : 'à l’extérieur'} indisponibles.`
            )
        );
      })
      .join('');
    const probs = m.probabilities
      ? `<p>Prévision enregistrée le ${time(m.capturedAt)}. Buts estimés par le modèle : ${decimal(m.homeGoals)} à domicile et ${decimal(m.awayGoals)} à l’extérieur.</p>` +
        list(
          Object.entries(m.probabilities).map(
            ([key, value]) =>
              `${e(
                {
                  home: 'Victoire à domicile',
                  draw: 'Match nul',
                  away: 'Victoire à l’extérieur',
                  over: 'Plus de 2,5 buts',
                  btts: 'Les deux équipes marquent'
                }[key]
              )} · ${e(rate(value))}`
          )
        )
      : paragraph('Probabilités d’avant-match indisponibles dans le registre SEO.');
    const leaguePath = leaguePaths.get(m.league);
    const other = [...featured.values()]
      .filter((r) => r.id !== m.id && r.league === m.league && r.probabilities)
      .sort(recent)
      .slice(0, 4);
    const title = `${label(m)} : analyse du ${m.date}`;
    const resultText = m.voided
      ? 'Rencontre annulée.'
      : hasScore(m)
        ? `Score final ESPN : ${score(m)}.`
        : Date.parse(scheduledKickoff) > now
          ? 'Rencontre à venir.'
          : 'Score final indisponible.';
    const details = hasScore(m)
      ? `Score final ESPN ${score(m)}. Retrouvez la forme des équipes et les probabilités archivées disponibles.`
      : m.probabilities
        ? 'Consultez la forme des équipes et les probabilités 1N2 enregistrées avant le coup d’envoi.'
        : 'Retrouvez les données de forme disponibles et la date de la rencontre.';
    const description = `${m.home} - ${m.away}, ${m.league}, le ${m.date}. ${details}`;
    add(
      path,
      title,
      description,
      `<p>${time(scheduledKickoff)} · ${link(leaguePath, m.league)}.</p><p>${teamLink(m.home, m.homeId)} · ${teamLink(m.away, m.awayId)}</p>` +
        section('Résultat', paragraph(resultText)) +
        (hasScore(m) && m.verifiedAt ? `<p>Score vérifié le ${time(m.verifiedAt)}.</p>` : '') +
        section('Probabilités du modèle de Poisson', probs) +
        matchReading(m, selections.get(m.id)) +
        stats +
        sectionIf(
          'Confrontations directes dans l’historique disponible',
          encounters.length ? matchRows(encounters, 5) : ''
        ) +
        sectionLinks([
          ...(calendarById.has(m.id)
            ? [[`/#match-${m.id}`, 'Ouvrir la fiche dans le calendrier interactif']]
            : []),
          ['/methodologie/', 'Calcul du 1N2'],
          ['/conseils/analyser-match-football/', 'Vérifier les sources et la forme des équipes']
        ]) +
        (other.length ? section('Autres analyses de la compétition', matchRows(other)) : ''),
      {
        parent: ['/analyses/', 'Analyses'],
        capturedAt: m.capturedAt,
        index: Boolean(
          m.probabilities &&
            !m.voided &&
            (now - Date.parse(scheduledKickoff) <= 48 * 3600000 || hasScore(m))
        ),
        measurementPage: 'view_match_analysis',
        data:
          !m.voided && m.probabilities
            ? {
                '@type': 'Article',
                headline: title,
                description,
                inLanguage: 'fr',
                mainEntityOfPage: origin + path,
                author: { '@type': 'Organization', name: 'PronoSafe', url: origin + '/' }
              }
            : null
      }
    );
  }

  const competitionDirectory = [];
  for (const [name, key, , intro] of competitions) {
    const scheduled = upcoming.filter((m) => m.league === name);
    const played = results.filter((m) => m.league === name);
    const teams = [...teamPages.values()].filter((team) => team.leagues.has(name));
    const rankings = new Map();
    for (const m of played)
      for (const side of sides) {
        const id = String(m[side + 'Id']);
        if (!/^\d+$/.test(id)) continue;
        const row = rankings.get(id) ?? { id, name: m[side], count: 0, scored: 0, conceded: 0 };
        row.count++;
        row.scored += m[side + 'Score'];
        row.conceded += m[side === 'home' ? 'awayScore' : 'homeScore'];
        rankings.set(id, row);
      }
    const standing = standings.get(name);
    const analyses = documented.filter((m) => m.league === name);
    competitionDirectory.push({
      path: `/competitions/${key}/`,
      name,
      detailed: played.length >= 5 && Boolean(scheduled.length || standing)
    });
    const seasonTeams =
      standing?.groups
        .flatMap((group) => group.rows)
        .filter((row) => row.played >= 2 && [row.scored, row.conceded].every(Number.isInteger))
        .map((row) => ({ ...row, count: row.played })) ?? [];
    const rankedTeams = seasonTeams.length ? seasonTeams : [...rankings.values()];
    const rankingScope = seasonTeams.length
      ? 'dans le classement ESPN'
      : 'dans le flux de résultats';
    const leaders = (field, order) =>
      rankedTeams
        .filter((row) => row.count >= 2)
        .sort((a, b) => order * (a[field] / a.count - b[field] / b.count))
        .slice(0, 5)
        .map(
          (row) =>
            `${teamLink(row.name, row.id)} · ${decimal(row[field] / row.count)} par match (${row.count} matchs)`
        );
    const attack = leaders('scored', -1),
      defense = leaders('conceded', 1);
    const standingHtml = standing
      ? `<p>Classement ESPN relevé le ${time(standing.capturedAt)}.</p>` +
        standing.groups
          .map(
            (group) =>
              (standing.groups.length > 1 && group.name ? `<h3>${e(group.name)}</h3>` : '') +
              table(
                ['Équipe', 'Rang', 'Matchs', 'Points'],
                group.rows.map((r) => [
                  teamLink(r.name, r.id),
                  e(r.rank),
                  e(r.played ?? 'Indisponible'),
                  e(r.points ?? 'Indisponible')
                ]),
                group.name || `Classement ${name}`
              )
          )
          .join('')
      : paragraph('Classement ESPN récent indisponible dans le flux publié.');
    add(
      `/competitions/${key}/`,
      `${name} : calendrier, résultats et classement`,
      `${intro} Retrouvez les résultats et le calendrier de ${name} suivis par PronoSafe.`,
      sourceDate +
        section('Matchs à venir', matchRows(scheduled)) +
        section('Résultats récents', matchRows(played)) +
        section(
          'Classement officiel',
          standingHtml + links([['/#classements', 'Ouvrir les classements interactifs']])
        ) +
        section(
          `Attaques les plus productives ${rankingScope}`,
          attack.length ? list(attack) : unavailable
        ) +
        section(
          `Défenses les moins perméables ${rankingScope}`,
          defense.length ? list(defense) : unavailable
        ) +
        section(
          'Équipes suivies',
          teams.length ? links(teams.map((team) => [team.path, team.name])) : unavailable
        ) +
        sectionIf('Analyses disponibles', analyses.length ? matchRows(analyses) : '') +
        sectionLinks([
          ['/conseils/statistiques-equipe/', 'Comparer la forme des équipes'],
          ['/analyses/', 'Consulter les prévisions archivées']
        ]),
      {
        heading: name,
        parent: ['/competitions/', 'Compétitions'],
        index: Boolean(played.length || scheduled.length || standing)
      }
    );
  }

  const directoryLinks = (rows) =>
    rows.length ? links(rows.map(({ path, name }) => [path, name])) : '';
  add(
    '/competitions/',
    'Compétitions de football',
    'Explorez les calendriers, scores et équipes suivis pour les championnats et coupes de football.',
    sourceDate +
      paragraph(
        'Ouvrez une compétition pour retrouver les équipes et les rencontres disponibles. Les scores concernent les matchs terminés. Le classement est daté séparément et peut intégrer des journées antérieures au calendrier affiché.'
      ) +
      sectionIf(
        'Compétitions avec résultats et suivi actif',
        directoryLinks(competitionDirectory.filter((competition) => competition.detailed))
      ) +
      sectionIf(
        'Autres compétitions suivies',
        directoryLinks(competitionDirectory.filter((competition) => !competition.detailed))
      ) +
      sectionLinks([
        ['/matchs/', 'Calendrier commun'],
        ['/#classements', 'Classements sportifs ESPN']
      ])
  );

  const teamDirectory = [];
  for (const team of teamPages.values()) {
    const includes = (m) => sides.some((side) => String(m[side + 'Id']) === team.id);
    const played = results.filter(includes);
    const scheduled = upcoming.filter(includes);
    const analyses = documented.filter(includes);
    const mine = (side) =>
      played.filter((m) => !m.neutralSite && String(m[side + 'Id']) === team.id);
    const teamLeagues = [...team.leagues];
    const ranks = teamLeagues.flatMap((name) => {
      const standing = standings.get(name);
      return (standing?.groups ?? []).flatMap((group) =>
        group.rows
          .filter((row) => row.id === team.id)
          .map((row) =>
            [
              link(leaguePaths.get(name), name),
              `${e(row.rank)}e`,
              standing.groups.length > 1 ? e(group.name) : '',
              Number.isInteger(row.played) ? `${e(row.played)} matchs joués` : '',
              Number.isInteger(row.points) ? `${e(row.points)} points` : '',
              time(standing.capturedAt)
            ]
              .filter(Boolean)
              .join(' · ')
          )
      );
    });
    const overall = played.map((m) =>
      String(m.homeId) === team.id
        ? m
        : {
            homeScore: m.awayScore,
            awayScore: m.homeScore
          }
    );
    const split = sides.flatMap((side) => {
      const matches = mine(side);
      return matches.length >= 2
        ? [[e(side === 'home' ? 'Domicile' : 'Extérieur'), ...goals(matches, side)]]
        : [];
    });
    teamDirectory.push({
      path: team.path,
      name: team.name,
      detailed: played.length >= 3 && Boolean(ranks.length || scheduled.length || analyses.length)
    });
    const opponents = new Map();
    for (const match of [...scheduled, ...played]) {
      const id = String(match.homeId) === team.id ? match.awayId : match.homeId;
      const opponent = teamPages.get(String(id));
      if (opponent && opponent.path !== team.path) opponents.set(opponent.path, opponent.name);
    }
    const coverage = [
      ...(played.length ? ['résultats récents'] : []),
      ...(scheduled.length ? ['prochains matchs'] : []),
      ...(ranks.length ? ['classement ESPN'] : []),
      ...(analyses.length ? ['analyses de matchs'] : [])
    ];
    add(
      team.path,
      `Statistiques et matchs de ${team.name}`,
      coverage.length
        ? `${team.name} dans le suivi PronoSafe : ${coverage.join(', ')}.`
        : `${team.name} : consultez les compétitions suivies par PronoSafe.`,
      sourceDate +
        section(
          'Compétitions suivies',
          links(teamLeagues.map((name) => [leaguePaths.get(name), name]))
        ) +
        sectionIf('Classements ESPN', ranks.length ? list(ranks) : '') +
        sectionIf('Derniers résultats', played.length ? matchRows(played) : '') +
        sectionIf('Prochains matchs', scheduled.length ? matchRows(scheduled) : '') +
        sectionIf(
          'Buts dans les rencontres disponibles',
          overall.length >= 2
            ? table(
                ['Lieu', 'Matchs', 'Marqués par match', 'Encaissés par match'],
                [['Tous lieux', ...goals(overall, 'home')], ...split],
                'Moyennes par lieu'
              ) +
                paragraph(
                  'Les moyennes portent sur les résultats disponibles dans le flux. Chaque ligne par lieu couvre au moins deux matchs et exclut les terrains neutres.'
                )
            : paragraph(
                'Il faut au moins deux scores dans le flux publié pour afficher des moyennes de buts.'
              )
        ) +
        sectionIf('Analyses de l’équipe', analyses.length ? matchRows(analyses) : '') +
        sectionIf(
          'Comparer avec les adversaires',
          opponents.size ? links([...opponents].slice(0, 6)) : ''
        ) +
        (!played.length
          ? paragraph(
              'Aucun score final pour cette équipe dans la période publiée. Le classement peut couvrir une période plus longue que ce calendrier.'
            )
          : '') +
        sectionLinks([
          ['/#classements', 'Classements sportifs ESPN'],
          ['/statistiques-football/', 'Lire les moyennes de buts']
        ]),
      {
        heading: team.name,
        parent: ['/equipes/', 'Équipes'],
        index: played.length >= 2 || ranks.length > 0,
        data: { '@type': 'SportsTeam', name: team.name, sport: 'Football', url: origin + team.path }
      }
    );
  }

  teamDirectory.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  add(
    '/equipes/',
    'Équipes de football et statistiques',
    'Consultez les résultats, les prochains matchs et les classements disponibles pour les équipes suivies.',
    sourceDate +
      sectionIf(
        'Équipes avec au moins trois résultats récents',
        directoryLinks(teamDirectory.filter((team) => team.detailed))
      ) +
      sectionIf(
        'Autres équipes suivies',
        directoryLinks(teamDirectory.filter((team) => !team.detailed))
      ) +
      sectionLinks([
        ['/conseils/statistiques-equipe/', 'Interpréter les statistiques d’une équipe']
      ]),
    { index: teamPages.size > 0 }
  );

  const report = predictionReport(history, {}, now);
  const counts = (r) =>
    [
      r.items.length,
      r.won.length,
      r.items.length - r.won.length,
      r.items.length ? rate(r.won.length / r.items.length) : 'Indisponible',
      r.roi == null
        ? 'Indisponible'
        : r.items.length < 30
          ? 'Échantillon inférieur à 30'
          : `${decimal(r.roi)} %`
    ].map(e);
  const headers = [
    'Périmètre',
    'Pronostics réglés',
    'Gagnants',
    'Perdants',
    'Réussite',
    'ROI simulé'
  ];
  const groups = (filter, names) =>
    names.map(([key, name]) => [
      e(name),
      ...counts(predictionReport(history, { [filter]: key }, now))
    ]);
  const markets = [...new Set(report.items.map((row) => row.key))].map((key) => [
    key,
    marketSpec(key)?.label ?? key
  ]);
  add(
    '/etudes/',
    'Fiabilité des prévisions de football de PronoSafe',
    'Comparez les probabilités publiées aux résultats réels, par compétition et par niveau de confiance. Retrouvez aussi les erreurs du modèle.',
    studies(publicRows, forecasts)
  );
  const datedSelections = publicRows.filter(
    (row) => Date.parse(row.capturedAt) < Date.parse(row.kickoff)
  );
  const calibration = calibrationReport(datedSelections);
  const calibrationSection = section(
    'Fiabilité des probabilités archivées',
    paragraph(
      `Sur ${publicRows.length} sélections publiques, ${datedSelections.length} ont une capture vérifiable avant le coup d’envoi. Le calcul retient ${calibration.count} sélections gagnantes ou perdantes avec une probabilité valide, toutes origines de cotes confondues. Il couvre les sélections proposées par PronoSafe et mélange plusieurs marchés. Le taux de réussite et le ROI figurent dans les tableaux précédents.`
    ) +
      (calibration.count
        ? paragraph(
            `Le score de Brier binaire est de ${calibration.brier.toLocaleString('fr-FR', { maximumFractionDigits: 4 })}. C’est l’écart quadratique moyen entre la probabilité et le résultat, codé 1 en cas de gain et 0 en cas de perte. Un score de 0 serait parfait. Les petites tranches restent sensibles à quelques résultats. Cette mesure descriptive ne permet pas de classer le modèle face à une référence.`
          ) +
          table(
            ['Probabilité annoncée', 'Sélections', 'Probabilité moyenne', 'Fréquence observée'],
            calibration.bins
              .filter((bin) => bin.count)
              .map((bin) =>
                [
                  `${rate(bin.lower)} à ${bin.upper === 1 ? '100 % inclus' : 'moins de ' + rate(bin.upper)}`,
                  bin.count,
                  rate(bin.announced),
                  rate(bin.observed)
                ].map(e)
              ),
            'Calibration des sélections capturées avant le coup d’envoi'
          )
        : unavailable) +
      `<p>${link('/conseils/fiabilite-modele-statistique/', 'Comprendre le score de Brier et la calibration')} · ${link('/data/predictions-history.json', 'Consulter le registre source (JSON)')}</p>`
  );
  add(
    '/performances/',
    'Performances des pronostics football',
    'Consultez le bilan historique des pronostics, le taux de réussite et le ROI de la simulation.',
    '<p><a href="/etudes/">Étudier les écarts entre prévisions et résultats</a></p>' +
      paragraph(
        `${publicRows.length} pronostics dans le registre public depuis le 1er novembre 2026, toutes origines de cotes confondues. Les tableaux retiennent par défaut les cotes bookmaker d’origine vérifiée. Le résultat sportif provient du registre ; les mises et le rendement sont simulés.`
      ) +
      section(
        'Bilan et périodes',
        table(
          headers,
          [
            [e('Historique'), ...counts(report)],
            ...groups('period', [
              [7, '7 jours'],
              [30, '30 jours']
            ])
          ],
          'Résultats par période'
        )
      ) +
      section(
        'Résultats par compétition',
        report.items.length
          ? table(
              headers,
              groups(
                'league',
                [...new Set(report.items.map((r) => r.league))].sort().map((name) => [name, name])
              ),
              'Résultats par compétition'
            )
          : unavailable
      ) +
      section(
        'Résultats par marché',
        markets.length
          ? table(headers, groups('market', markets), 'Résultats par marché')
          : unavailable
      ) +
      section(
        'Derniers pronostics réglés',
        report.items.length
          ? list(
              report.items
                .slice(0, 15)
                .map(
                  (row) =>
                    `${e(row.date)} · ${e(row.match)} · ${e(row.label)} · ${e(row.score)} · ${row.status === 'won' ? 'Gagné' : 'Perdu'}${row.capturedAt ? ' · prévision : ' + time(row.capturedAt) : ''}`
                )
            )
          : unavailable
      ) +
      calibrationSection +
      sectionLinks([
        ['/#bilan-pronos', 'Filtrer et parcourir l’intégralité du bilan'],
        ['/bilan-des-pronostics/', 'Conventions de calcul'],
        ['/methodologie/', 'Méthodologie du modèle']
      ])
  );

  add(
    '/conseils/',
    'Conseils pour analyser le football',
    'Apprenez à lire les statistiques, les probabilités et les résultats des simulations de football.',
    section(
      'Méthodes à appliquer sur un match',
      links([
        ['/methodologie/', 'Comprendre le calcul de PronoSafe'],
        ['/conseils/analyser-match-football/', 'Vérifier la forme et les sources'],
        ['/conseils/modele-de-poisson-football/', 'Calculer une probabilité de score']
      ])
    ) +
      section(
        'Tous les conseils',
        links(articles.map(({ key, title }) => [`/conseils/${key}/`, title]))
      )
  );
  for (const { key, title, description, sections, related } of articles) {
    const path = `/conseils/${key}/`;
    add(
      path,
      title,
      description,
      sections.map(([h, p]) => section(h, paragraph(p))).join('') +
        (exampleSections[key] ?? '') +
        sectionLinks(related),
      {
        parent: ['/conseils/', 'Conseils'],
        data: {
          '@type': 'Article',
          headline: title,
          description,
          inLanguage: 'fr',
          mainEntityOfPage: origin + path,
          author: { '@type': 'Organization', name: 'PronoSafe', url: origin + '/' }
        }
      }
    );
  }
  add(
    '/404.html',
    'Page introuvable',
    'Cette adresse ne correspond à aucune page de PronoSafe.',
    links([
      ['/', 'Retour à l’accueil'],
      ['/analyses/', 'Retrouver une analyse'],
      ['/competitions/', 'Voir les compétitions']
    ]),
    { index: false }
  );
  return pages;
}
