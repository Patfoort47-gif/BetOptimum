import { escapeHtml } from '../src/core/html.js';
import { predictionReport } from '../src/history/prediction-report.js';

const decimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const odds = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const amount = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' });
const dateLabel = (day) => date.format(new Date(day + 'T00:00:00Z'));

export function renderPublicPredictionResults(history) {
  const report = predictionReport(history);
  const items = report.items.sort((a, b) => b.date.localeCompare(a.date));
  if (!items.length) return '<p>Aucun pronostic réglé sur cote vérifiée dans cette période.</p>';

  const rows = items.slice(0, 12).map((item) => {
    const cells = [
      dateLabel(item.date),
      item.match,
      item.label,
      odds.format(item.odd),
      item.score || 'Non renseigné',
      item.status === 'won' ? 'Gagné' : 'Perdu'
    ];
    return '<tr>' + cells.map((cell) => '<td>' + escapeHtml(cell) + '</td>').join('') + '</tr>';
  });
  const loss = items.find(
    (item) =>
      item.status === 'lost' &&
      item.score &&
      Number.isFinite(item.probability) &&
      item.probability > 0 &&
      item.probability < 1
  );
  const example = loss
    ? `<h2>Un exemple où le modèle s’est trompé</h2>
      <p>Le ${dateLabel(loss.date)}, pour ${escapeHtml(loss.match)}, PronoSafe estimait à ${decimal.format(loss.probability * 100)} % la probabilité de la sélection « ${escapeHtml(loss.label)} ». La cote archivée de ${odds.format(loss.odd)} correspond à une probabilité implicite brute de ${decimal.format(100 / loss.odd)} %.</p>
      <p>Score final : ${escapeHtml(loss.score)}. La sélection a perdu et le résultat simulé a été de ${amount.format(loss.profit)}. Une probabilité estimée laisse toujours une place à l’échec. La justesse des probabilités s’évalue sur une série de matchs.</p>`
    : '';
  return `<p>Du ${dateLabel(report.first)} au ${dateLabel(items[0].date)}, le bilan compte ${items.length} pronostics réglés sur cotes vérifiées, dont ${report.won.length} gagnés et ${items.length - report.won.length} perdus.</p>
    <dl>
      <dt>Taux de réussite</dt><dd>${decimal.format((report.won.length / items.length) * 100)} %</dd>
      <dt>Profit simulé</dt><dd>${amount.format(report.profit)}</dd>
      <dt>ROI simulé</dt><dd>${decimal.format(report.roi)} % sur ${amount.format(report.stake)} de mises fictives</dd>
    </dl>
    <div class="model-data-scroll" role="region" aria-label="Pronostics récents" tabindex="0">
      <table>
        <caption>${rows.length} pronostics réglés les plus récents sur cotes vérifiées</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Match</th><th scope="col">Pronostic</th><th scope="col">Cote</th><th scope="col">Score</th><th scope="col">Résultat</th></tr></thead>
        <tbody>${rows.join('\n')}</tbody>
      </table>
    </div>
    ${example}`;
}
