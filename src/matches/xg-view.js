import { createJsonLoader } from '../core/data-loader.js';
import { escapeHtml as esc } from '../core/html.js';
import { decimal } from '../core/number-format.js';
import { recentXg } from './match-insights.js';

const loadJson = createJsonLoader();
let xgFeedCache;
export async function loadXgFeed() {
  if (xgFeedCache && Date.now() - xgFeedCache.at < 300000) return xgFeedCache.data;
  try {
    const data = await loadJson(new URL('../../data/match-xg.json', import.meta.url).href);
    xgFeedCache = { at: Date.now(), data };
    return data;
  } catch {
    return null;
  }
}

export function goalValues(match, pair, listClass = 'info-list') {
  return `<dl class="${listClass}"><div><dt>${esc(match.home)}</dt><dd>${decimal(pair.home)}</dd></div><div><dt>${esc(match.away)}</dt><dd>${decimal(pair.away)}</dd></div></dl>`;
}

export function matchGoalStats(match, feed, insights, kickoff, matches, listClass = 'info-list') {
  const started = match.completed || Date.now() >= kickoff;
  if (!started) {
    const averages = recentXg(match, matches, feed, Math.min(Date.now(), kickoff));
    if (!averages.home && !averages.away) return '';
    return (
      `<h4>xG récents des équipes</h4><p class="sheet-note">Les xG mesurent la qualité des occasions de but. Sources selon la rencontre : PitchAPI ou Sportmonks.</p><dl class="${listClass}">` +
      ['home', 'away']
        .map((side) => {
          const row = averages[side];
          if (!row) return `<div><dt>${esc(match[side])}</dt><dd>Indisponible</dd></div>`;
          return `<div><dt>${esc(match[side])}</dt><dd>${decimal(row.for)} créés · ${decimal(row.against)} concédés · ${row.count} match${row.count === 1 ? '' : 's'}</dd></div>`;
        })
        .join('') +
      '</dl><p class="sheet-note">Moyennes des cinq derniers matchs au maximum parmi les rencontres couvertes.</p>'
    );
  }
  const finished = match.completed || insights.finished;
  const published = finished && !match.voided ? feed?.[match.id] : null;
  const publishedValid =
    ['PitchAPI', 'Sportmonks'].includes(published?.source) &&
    ['home', 'away'].every((side) => Number.isFinite(published[side]) && published[side] >= 0);
  const xg = publishedValid ? published : match.voided ? null : insights.xg;
  const source = publishedValid ? published.source : 'ESPN';
  const label = finished ? 'xG observés en fin de match' : 'xG observés en direct';
  if (!xg) return '';
  return (
    `<h4>${label}</h4><p class="analysis-kind analysis-observed">Données fournisseur · estimation de la qualité des tirs</p>` +
    goalValues(match, xg, listClass) +
    `<p class="sheet-note">Source : ${source}.</p>`
  );
}
