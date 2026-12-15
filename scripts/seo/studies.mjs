import { escapeHtml as e } from '../../src/core/html.js';
import { calibrationReport } from '../../src/history/prediction-calibration.js';
import { predictionOddsSource } from '../../src/history/prediction-provenance.js';
import { hasScore } from './snapshots.mjs';
import { section, paragraph, table, link } from './render.mjs';

const percent = (n) => n.toLocaleString('fr-FR', { style: 'percent', maximumFractionDigits: 1 });
const valid = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
const before = (row) => Date.parse(row.capturedAt) < Date.parse(row.kickoff);
const outcomes = (m) =>
  [
    ['home', m.home],
    ['draw', 'le nul'],
    ['away', m.away]
  ]
    .map(([key, name]) => ({ key, name, p: m.probabilities?.[key] }))
    .sort((a, b) => b.p - a.p);
const result = (m) =>
  m.homeScore === m.awayScore ? 'draw' : m.homeScore > m.awayScore ? 'home' : 'away';

export function matchReading(m, row) {
  if (!before(m) || m.voided || !m.probabilities) return '';
  const all = outcomes(m);
  if (!all.every((o) => valid(o.p))) return '';
  const [first, second] = all;
  const gap = first.p - second.p;
  let body = paragraph(
    `Les deux premières issues sont ${first.name} (${percent(first.p)}) et ${second.name} (${percent(second.p)}). Les deux alternatives à la première totalisent ${percent(1 - first.p)}. ${first.p < 0.5 ? 'Même en tête, cette issue reste moins probable que les deux autres réunies.' : ''}`
  );
  const a = m.homeStats,
    b = m.awayStats;
  if ([a?.avgScored, a?.avgConceded, b?.avgScored, b?.avgConceded].every(Number.isFinite)) {
    const contrast = (field, verb) => {
      const diff = a[field] - b[field];
      return diff === 0
        ? `Les deux équipes ont la même moyenne de buts ${verb}.`
        : `${diff > 0 ? m.home : m.away} affiche une moyenne de buts ${verb} supérieure de ${Math.abs(diff).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} par match.`;
    };
    body += paragraph(
      contrast('avgScored', 'marqués') +
        ' ' +
        contrast('avgConceded', 'encaissés') +
        ' Ces moyennes dépendent des adversaires rencontrés et ne tiennent pas compte des changements de composition.'
    );
  }
  if (
    row &&
    before(row) &&
    Date.parse(row.capturedAt) < Date.parse(m.scheduledKickoff ?? m.kickoff) &&
    predictionOddsSource(row) === 'bookmaker' &&
    Number.isFinite(row.odd) &&
    row.odd > 1 &&
    valid(row.probability)
  ) {
    body += paragraph(
      `Dans le registre des sélections du ${row.date}, « ${row.label} » est estimé à ${percent(row.probability)}. Sa cote réelle de ${row.odd.toLocaleString('fr-FR')} correspond à un seuil de ${percent(1 / row.odd)} (1 divisé par la cote, sans retrait de la marge). Cette comparaison concerne uniquement cette sélection et sa propre heure de capture. Elle ne garantit aucun gain.`
    );
  }
  if (hasScore(m)) {
    const actual = all.find((o) => o.key === result(m));
    body += paragraph(
      `Après le match, l’issue observée (${actual.name}) avait reçu ${percent(actual.p)}. ${actual.p === first.p ? 'Elle figurait en tête des estimations.' : `Elle se situait derrière la première estimation de ${((first.p - actual.p) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} points de pourcentage.`} Le score seul ne permet pas d’attribuer cet écart à une cause précise.`
    );
  }
  return section(
    gap < 0.05 ? 'Deux issues à moins de cinq points' : 'Comment lire l’écart entre les issues',
    body
  );
}

export function studies(rows, forecasts) {
  const sample = rows
    .filter((r) => before(r) && valid(r.probability) && ['won', 'lost'].includes(r.status))
    .sort(
      (a, b) =>
        Date.parse(b.kickoff) - Date.parse(a.kickoff) || String(a.id).localeCompare(String(b.id))
    );
  if (!sample.length)
    return paragraph(
      'Aucune sélection réglée avec une probabilité vérifiable avant le coup d’envoi.'
    );
  const last = sample.slice(0, 100);
  const summary = calibrationReport(last);
  const line = (name, group) => {
    const c = calibrationReport(group);
    return [
      e(name),
      String(c.count),
      percent(c.announced),
      percent(c.observed),
      c.brier.toLocaleString('fr-FR', { maximumFractionDigits: 3 })
    ];
  };
  const leagues = [...new Set(sample.map((r) => r.league).filter(Boolean))].sort().map((l) =>
    line(
      l,
      sample.filter((r) => r.league === l)
    )
  );
  const bin = calibrationReport(sample).bins[7];
  const missed = last
    .filter((r) => r.status === 'lost')
    .sort((a, b) => b.probability - a.probability)[0];
  const favorites = forecasts
    .filter(
      (m) =>
        before(m) &&
        hasScore({ ...m, ...m.result }) &&
        valid(m.probabilities?.home) &&
        valid(m.probabilities?.away) &&
        m.probabilities.home !== m.probabilities.away
    )
    .map((m) => {
      const key = m.probabilities.home > m.probabilities.away ? 'home' : 'away';
      return {
        probability: m.probabilities[key],
        status: result({ ...m, ...m.result }) === key ? 'won' : 'lost'
      };
    });
  const f = calibrationReport(favorites);
  return (
    section(
      `Les ${last.length} dernières sélections réglées`,
      paragraph(
        `Du ${last.at(-1).date} au ${last[0].date}, le modèle annonçait en moyenne ${percent(summary.announced)} de réussite. Sur cette période, ${last.filter((r) => r.status === 'won').length} sélections sur ${last.length} ont réussi (${percent(summary.observed)}). Ce taux ne mesure pas le rendement, qui dépend aussi des cotes et des mises.`
      ) +
        table(
          ['Série', 'Nombre', 'Prévu', 'Observé', 'Brier'],
          [line('Série récente', last), line('Archive complète', sample), ...leagues],
          'Série récente et archive par compétition'
        ) +
        paragraph(
          'Les lignes par compétition couvrent toute l’archive admissible. Le score de Brier est la moyenne des carrés des écarts entre probabilité et résultat (1 ou 0). Plus il est proche de zéro, plus les prévisions sont précises sur ces cas. Des marchés différents et de petits effectifs empêchent de classer les championnats par difficulté.'
        )
    ) +
    (missed
      ? section(
          'L’échec le plus inattendu de cette série',
          paragraph(
            `${missed.match}, le ${missed.date}. La sélection « ${missed.label} » a échoué${missed.score ? ' (score ' + missed.score + ')' : ''}. Avec ${percent(missed.probability)} de réussite estimée, le modèle laissait ${percent(1 - missed.probability)} de risque d’échec. Nous avons choisi la probabilité la plus élevée parmi les échecs de la série. Ce cas extrême ne représente donc pas une prévision moyenne.`
          )
        )
      : '') +
    (bin.count
      ? section(
          'Que valent les estimations de 70 à moins de 80 % ?',
          paragraph(
            `Sur les ${bin.count} sélections de cette tranche, la prévision moyenne atteint ${percent(bin.announced)} et la fréquence observée ${percent(bin.observed)}. L’intervalle de Wilson à 95 % va de ${percent(bin.interval[0])} à ${percent(bin.interval[1])}. Ce repère suppose des observations indépendantes, une hypothèse fragile lorsque les mêmes équipes reviennent.`
          ) +
            ['Estimation moyenne', 'Fréquence observée']
              .map((name, i) => {
                const n = i ? bin.observed : bin.announced;
                return `<p><label>${name} <meter min="0" max="1" value="${n}"></meter> ${percent(n)}</label></p>`;
              })
              .join('')
        )
      : '') +
    section(
      'Les favoris gagnent-ils aussi souvent que prévu ?',
      paragraph(
        f.count
          ? `Parmi ${f.count} analyses terminées avec prévision 1N2 archivée, le club ayant la plus forte probabilité de victoire a gagné dans ${percent(f.observed)} des cas, pour ${percent(f.announced)} attendus. Le nul compte comme un échec et les égalités de probabilités entre clubs sont exclues. Ces affiches sélectionnées ne représentent pas tout le calendrier.`
          : 'Aucune analyse terminée avec un favori identifiable avant le coup d’envoi.'
      )
    ) +
    section(
      'Reproduire ces calculs',
      paragraph(
        `Les trois premières études utilisent ${sample.length} sélections publiques depuis le 1er novembre 2026, tous marchés et toutes origines de cotes confondus. Seuls les succès et échecs avec une probabilité valide enregistrée avant le coup d’envoi sont retenus. La série récente prend au maximum 100 lignes par coup d’envoi décroissant, puis par identifiant croissant. Les chiffres sont recalculés à chaque publication. L’étude des favoris utilise séparément les analyses de matchs.`
      ) +
        `<p>${link('/data/predictions-history.json', 'Télécharger le registre JSON')} · ${link('/analyses/', 'Vérifier les analyses')} · ${link('/performances/', 'Examiner le rendement simulé')}</p>`
    )
  );
}
