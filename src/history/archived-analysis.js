import { escapeHtml as html } from '../core/html.js';
import { decimal } from '../core/number-format.js';
import { predictionOddsSource } from './prediction-provenance.js';

export const analysisHash = (id) => (/^espn-[0-9]+$/.test(id) ? `#analyse-${id}` : '');
export const archiveScopeHash = (kind, name) => `#analyses-${kind}=${encodeURIComponent(name)}`;

export function archiveRoute(hash) {
  const match = /^#analyse-(espn-[0-9]+)$/.exec(hash);
  if (match) return { kind: 'match', value: match[1] };
  const scope = /^#analyses-(equipe|competition)=(.+)$/.exec(hash);
  if (!scope) return null;
  try {
    return { kind: scope[1], value: decodeURIComponent(scope[2]) };
  } catch {
    return null;
  }
}

const teams = (row) => row.match?.split(/\s+–\s+/) ?? [];
const dateLabel = (date) => {
  const value = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(+value)
    ? 'Date indisponible'
    : value.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
};
const outcomes = {
  pending: 'En attente du règlement',
  won: 'Pronostic gagné',
  lost: 'Pronostic perdu',
  provisional: 'Score provisoire',
  postponed: 'Match reporté',
  cancelled: 'Match annulé · mise remboursée',
  refunded: 'Pronostic remboursé',
  void: 'Pronostic remboursé',
  voided: 'Pronostic remboursé'
};
const oddsLabels = {
  bookmaker: 'Cote réelle',
  model: 'Cote synthétique',
  unknown: 'Cote d’origine inconnue'
};
const isProbability = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
const percent = (value) => `${decimal(value * 100, 1)} %`;

export function renderArchivedAnalysis(route, rows, status) {
  const back = '<p><a href="#bilan-pronos">Retour au bilan des pronostics</a></p>';
  if (status === 'loading') return `${back}<p role="status">Chargement de l’archive publique…</p>`;
  if (status === 'error')
    return `${back}<p role="status">Archive indisponible. Utilisez « Actualiser le bilan » pour réessayer.</p>`;
  if (route.kind !== 'match') {
    const matches = rows.filter(
      (row) =>
        analysisHash(row.id) &&
        (route.kind === 'equipe' ? teams(row).includes(route.value) : row.league === route.value)
    );
    return `${back}<h3>${html(route.value)}</h3>${
      matches.length
        ? `<ul>${matches.map((row) => `<li><a href="${analysisHash(row.id)}">${html(row.match)}</a> · ${html(dateLabel(row.date))}</li>`).join('')}</ul>`
        : '<p>Aucun pronostic public archivé pour cette sélection.</p>'
    }`;
  }
  const row = rows.find((item) => item.id === route.value);
  if (!row)
    return `${back}<p>Aucun pronostic public archivé pour ce match. Les pronostics deviennent partageables dès leur publication dans l’archive.</p>`;

  const probability = isProbability(row.probability) ? percent(row.probability) : 'Non consignée';
  const { home, draw, away } = row.matchProbabilities ?? {};
  const matchProbabilities = [home, draw, away].every(isProbability)
    ? `<dt>Probabilités du match (1N2)</dt><dd>Domicile ${percent(home)} · Nul ${percent(draw)} · Extérieur ${percent(away)}</dd>`
    : '';
  const method =
    row.modelVersion === 'poisson-confidence-v4'
      ? 'Modèle de Poisson. La sélection recommandée est la plus probable parmi les marchés avec une cote réelle supérieure à 1,15 et proposée par au moins dix bookmakers.'
      : row.modelVersion
        ? 'Description indisponible pour cette version.'
        : 'Version du modèle non consignée.';
  const scopeLink = (kind, name) =>
    `<a href="${html(archiveScopeHash(kind, name))}">${html(name)}</a>`;
  return `${back}
    <h3>${html(row.match)}</h3>
    <p>${html(dateLabel(row.date))}${row.league ? ` · ${scopeLink('competition', row.league)}` : ''}</p>
    <dl>
      <dt>Sélection archivée</dt><dd>${html(row.label || 'Non consignée')}</dd>
      <dt>Probabilité estimée de la sélection</dt><dd>${probability}</dd>
      ${matchProbabilities}
      <dt>${oddsLabels[predictionOddsSource(row)]}</dt><dd>${decimal(row.odd)}</dd>
      <dt>Résultat</dt><dd>${outcomes[row.status] || 'Non consigné'}${row.score ? ` · Score ${html(row.score)}` : ''}</dd>
    </dl>
    <h4>Méthodologie</h4>
    <p>${method}${row.modelVersion ? ` <small>Version archivée <code>${html(row.modelVersion)}</code>.</small>` : ''}</p>
    <p><a href="./methodologie/">Méthodologie du modèle</a> · <a href="./lexique-des-paris/#probabilites">Comprendre les probabilités et les cotes</a></p>
    ${
      teams(row).length === 2
        ? `<p>Autres analyses par équipe · ${teams(row)
            .map((team) => scopeLink('equipe', team))
            .join(' · ')}</p>`
        : ''
    }
    <button type="button" class="button secondary match-share-action" data-share-analysis="${row.id}">Partager l’analyse</button>`;
}
