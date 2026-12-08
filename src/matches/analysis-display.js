import { freshness } from '../core/data-freshness.js';
import { escapeHtml } from '../core/html.js';
import { METRIC_HELP } from './metric-help.js';

const terms = {
  probability: [
    'Probabilité',
    'Une probabilité de 60 % représente une estimation statistique du modèle. L’événement peut quand même ne pas se produire.'
  ],
  implicit: [
    'Cote implicite',
    'La probabilité implicite se lit à partir de la cote décimale. Une cote de 2,00 correspond à 1 ÷ 2, soit 50 % avant correction de la marge.'
  ],
  margin: [
    'Marge bookmaker',
    'Pour un même bookmaker, la somme des probabilités implicites des trois issues 1N2 dépasse généralement 100 %. Cet excédent représente la marge théorique sur ce marché.'
  ],
  xg: [
    'Expected goals (xG)',
    'Les xG mesurent la qualité des occasions à partir des tirs. Un tir coté à 0,20 xG aurait environ 20 % de chances d’être marqué selon le modèle du fournisseur. Les xG du match additionnent ces estimations.'
  ],
  poisson: [
    'Loi de Poisson',
    'À partir du nombre moyen de buts estimé pour chaque équipe, la loi de Poisson donne la probabilité d’en marquer 0, 1, 2 ou davantage. Le modèle regroupe ensuite les scores possibles en victoire à domicile, nul ou victoire à l’extérieur.'
  ],
  value: [
    'Value bet',
    'Pari dont le rendement attendu (EV) est positif selon la probabilité estimée et la cote proposée. Un tel pari peut être perdant.'
  ],
  roi: [METRIC_HELP.roi.label, METRIC_HELP.roi.text]
};

export function analysisGlossary(keys = Object.keys(terms)) {
  return `<details class="analysis-glossary"><summary>Comprendre les termes</summary><dl>${keys
    .map((key) => {
      const [term, definition] = terms[key];
      return `<div><dt>${term}</dt><dd>${definition}</dd></div>`;
    })
    .join('')}</dl></details>`;
}

export function prematchGoalDisplay(match, kickoff, now = Date.now()) {
  if (match.voided) return null;
  const started = match.completed || now >= kickoff;
  const values = started
    ? match.prematchGoals
    : match.analysisStatus === 'unavailable'
      ? null
      : { home: match.homeGoals, away: match.awayGoals };
  const valid =
    ['home', 'away'].every(
      (side) => Number.isFinite(values?.[side]) && values[side] > 0 && values[side] <= 10
    ) &&
    (!started || Date.parse(values.capturedAt) < kickoff);
  return valid ? values : null;
}

export function capturedAtMarkup(timestamp) {
  const date = freshness(timestamp);
  return date.status === 'unknown'
    ? ''
    : `<p class="analysis-source">Prévision enregistrée le <time datetime="${escapeHtml(timestamp)}">${escapeHtml(date.label.split(' · ')[0])}</time>.</p>`;
}
