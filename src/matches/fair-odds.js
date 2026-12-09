import { escapeHtml } from '../core/html.js';
import { decimal } from '../core/number-format.js';
// Cote d'équilibre du modèle ; DNB tient compte du remboursement sur nul.
export function fairOdd(market) {
  const p = market?.probability,
    refund = market?.refundProbability ?? 0;
  if (
    !Number.isFinite(p) ||
    p <= 0 ||
    p > 1 ||
    !Number.isFinite(refund) ||
    refund < 0 ||
    p + refund > 1 + 1e-12
  )
    return null;
  return (1 - refund) / p;
}
export function fairOddsMarkup(analysis, pick) {
  const keys = new Set(['home', 'draw', 'away', pick?.key]);
  const rows = analysis.markets.filter(
    (m) => keys.has(m.key) && m.real && m.available && fairOdd(m) != null
  );
  const implicit =
    '<h4>Probabilité implicite des bookmakers</h4><p>C’est la probabilité déduite des cotes. Par exemple, une cote de 2,00 correspond à 50 % avant retrait de la marge.</p>';
  if (!rows.length)
    return (
      implicit +
      '<p>Comparaison des cotes indisponible. Il faut une estimation du modèle et une cote réelle admissible pour la même sélection.</p>'
    );
  return `<div class="fair-odds">
    <h4>Lire les cotes et leurs probabilités</h4>
    <p>La cote juste est le seuil d’équilibre selon le modèle, remboursement compris lorsque le marché le prévoit. La cote réelle est la moyenne des prix relevés chez les bookmakers.</p>
    ${implicit}
    <table><caption>Prix comparés par sélection</caption><thead><tr><th scope="col">Sélection</th><th scope="col">Cote réelle</th><th scope="col">Cote juste</th></tr></thead><tbody>${rows.map((m) => `<tr><th scope="row">${escapeHtml(m.label)}</th><td>${decimal(m.odd, 2)}<span class="odds-implied">${decimal(100 / m.odd, 1)} % avant marge</span>${Number.isFinite(m.marketProbability) ? `<span class="odds-implied">${decimal(m.marketProbability * 100, 1)} % sans marge</span>` : ''}</td><td>${decimal(fairOdd(m), 2)}</td></tr>`).join('')}</tbody></table>
    ${rows.some((m) => !Number.isFinite(m.marketProbability)) ? '<p>La probabilité sans marge est affichée quand des relevés comparables couvrent toutes les issues du marché.</p>' : ''}
  </div>`;
}
