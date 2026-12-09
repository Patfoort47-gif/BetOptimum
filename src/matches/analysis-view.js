import { escapeHtml as html } from '../core/html.js';
import { capturedAtMarkup, prematchGoalDisplay } from './analysis-display.js';
import { decimal, outcomePercentages } from '../core/number-format.js';

function values(rows) {
  return `<dl class="analysis-values">${rows.map(([label, value]) => `<div><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl>`;
}

export function observedStats(match) {
  const average = (value) => (Number.isFinite(value) ? decimal(value, 1) : 'Indisponible');
  const results = { V: 'Victoire', N: 'Nul', D: 'Défaite' };
  return `${match.completed && !match.voided ? `<p>Score officiel · ${html(match.home)} ${html(match.homeScore)} : ${html(match.awayScore)} ${html(match.away)}</p>` : ''}${match.statsSource ? `<p>Source ${html(match.statsSource)}.</p>` : ''}<div class="analysis-teams">${[
    'home',
    'away'
  ]
    .map((side) => {
      const stats = match[`${side}Stats`];
      const form = (stats?.form ?? '')
        .slice(0, 5)
        .split('')
        .reverse()
        .map((result) => results[result])
        .filter(Boolean);
      return `<div><h4>${html(match[side])}</h4><p>${form.length ? `Forme récente, du plus ancien au plus récent · ${form.join(', ')}` : 'Forme récente indisponible.'}</p>${
        stats?.sample > 0
          ? `<p>${stats.sample} match${stats.sample === 1 ? '' : 's'} dans les compétitions suivies</p>${values(
              [
                ['Buts marqués par match', average(stats.avgScored)],
                ['Buts encaissés par match', average(stats.avgConceded)]
              ]
            )}`
          : '<p>Moyennes de buts indisponibles pour cette équipe.</p>'
      }</div>`;
    })
    .join('')}</div>`;
}

export function estimatedMarkets(match, analysis, prematch, kickoff) {
  if (match.voided) return '<p>Match annulé.</p>';
  const goals = prematchGoalDisplay(match, kickoff);
  const goalRows = () =>
    values(['home', 'away'].map((side) => [match[side], decimal(goals[side], 1)]));
  if (!prematch) {
    return goals
      ? `<p>Buts attendus avant le match, en moyenne selon le modèle.</p>${goalRows()}${capturedAtMarkup(goals.capturedAt)}`
      : '<p>Buts attendus d’avant-match indisponibles dans les archives.</p>';
  }
  if (!analysis.available || !goals) return '<p>Estimations indisponibles pour ce match.</p>';
  const outcomes = outcomePercentages(analysis.probs);
  const prob = (key, complement) => {
    const value = analysis.probs[key] ?? 1 - analysis.probs[complement];
    if (outcomes && Object.hasOwn(outcomes, key)) return `${outcomes[key]} %`;
    return Number.isFinite(value) ? `${Math.round(value * 100)} %` : 'Indisponible';
  };
  return `<p>Buts attendus, en moyenne selon le modèle.</p>${goalRows()}
    <h4>Probabilités du modèle</h4>
    <p>Pour une issue estimée à 70 %, le modèle prévoit environ 70 occurrences sur 100 situations comparables. L’issue reste incertaine pour ce match.</p>
    ${values([
      ['1 · Victoire à domicile', prob('home')],
      ['N · Match nul', prob('draw')],
      ['2 · Victoire à l’extérieur', prob('away')],
      ['Plus de 2,5 buts (Over) · 3 buts ou plus', prob('over')],
      ['Moins de 2,5 buts (Under) · 0 à 2 buts', prob('under', 'over')],
      ['Les deux équipes marquent (BTTS) · Oui', prob('btts')],
      ['Les deux équipes marquent (BTTS) · Non', prob('bttsNo', 'btts')]
    ])}`;
}

export function analysisLimits(match, modelUnavailable) {
  const coverage = ['home', 'away']
    .map((side) => {
      const sample = match[`${side}Stats`]?.sample;
      if (!sample) return `<li>Historique de buts indisponible pour ${html(match[side])}.</li>`;
      return sample < 5
        ? `<li>Historique limité pour ${html(match[side])} : ${sample} match${sample === 1 ? '' : 's'}.</li>`
        : '';
    })
    .join('');
  return `<ul class="analysis-limits">${coverage}
    ${modelUnavailable ? '<li>Les données disponibles ne permettent pas de produire une prévision.</li>' : ''}
    <li>Les xG mesurent la qualité des occasions de but. Ces données ne sont pas intégrées au modèle actuel.</li>
    <li>La couverture décrit les données disponibles. Les probabilités décrivent les issues estimées, sans garantie de résultat.</li>
  </ul>`;
}
