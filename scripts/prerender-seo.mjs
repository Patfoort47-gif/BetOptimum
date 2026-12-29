import { sourceFreshness } from '../src/core/data-freshness.js';
// BET-276 : HTML public généré au déploiement, sans appel réseau ni serveur permanent.
import { analyseMatch } from '../src/model/model.js';
import { calendarDate } from '../src/model/calendar-model.js';
import { predictionReport } from '../src/history/prediction-report.js';
const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
export function prerenderMatches(data, now = Date.now()) {
  if (!Array.isArray(data.matches)) throw new Error('Calendrier public manquant');
  if (sourceFreshness(data.generatedAt, 'calendar', now).status !== 'fresh')
    return '<p>Calendrier périmé ou non daté. Actualisation nécessaire.</p>';
  const day = calendarDate(0, now),
    end = calendarDate(6, now);
  const matches = data.matches
    .filter((m) => !m.voided && m.date >= day && m.date <= end)
    .sort(
      (a, b) =>
        String(a.kickoff).localeCompare(String(b.kickoff)) ||
        String(a.id).localeCompare(String(b.id))
    )
    .slice(0, 60);
  const updated = Number.isFinite(Date.parse(data.generatedAt))
    ? `<p class="analysis-note">Calendrier public actualisé le <time datetime="${escape(data.generatedAt)}">${escape(new Date(data.generatedAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }))} (Paris)</time>. Les scores et analyses sont actualisés à l’ouverture du site.</p>`
    : '';
  return `<!-- BET-276 : aperçu HTML remplacé par le calendrier interactif -->${updated}${
    matches
      .map((m) => {
        const valid =
            !m.completed &&
            now < Date.parse(m.kickoff) &&
            m.analysisStatus !== 'unavailable' &&
            [m.homeGoals, m.awayGoals].every((n) => Number.isFinite(n) && n > 0 && n <= 10),
          p = valid ? analyseMatch(m).probs : {},
          probs = [p.home, p.draw, p.away].every(Number.isFinite)
            ? `<p>Probabilités du modèle : ${escape(m.home)} ${Math.round(p.home * 100)} % · Nul ${Math.round(p.draw * 100)} % · ${escape(m.away)} ${Math.round(p.away * 100)} %.</p>`
            : '<p>Probabilités d’avant-match indisponibles.</p>';
        return `<article class="match-preview-card card"><h3>${escape(m.home)} - ${escape(m.away)}</h3><p>${escape(m.league)} · ${escape(m.date)} · ${escape(m.time)} (Paris)</p>${m.completed ? `<p>Score final : ${escape(m.homeScore)} - ${escape(m.awayScore)}</p>` : probs}<p>Analyse football et paris virtuels · 18+ · Estimations sans garantie.</p></article>`;
      })
      .join('') ||
    '<p>Aucune rencontre publiée pour cette période. Consultez prochainement le calendrier.</p>'
  }`;
}
export function prerenderSeo(html, data, now = Date.now()) {
  const container = '<div id="match-list" class="match-list" aria-live="polite"></div>';
  if (!html.includes(container))
    throw new Error('Conteneur du calendrier introuvable pour le pré-rendu SEO');
  return html.replace(
    container,
    `<div id="match-list" class="match-list pc-feed" aria-live="polite">${prerenderMatches(data, now)}</div>`
  );
}

export function prerenderModelOverview(history, now = Date.now()) {
  if (!Array.isArray(history)) return '';
  const report = predictionReport(history, {}, now);
  if (!report.items.length || report.roi == null) return '';
  const count = new Intl.NumberFormat('fr-FR');
  const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' });
  return `<dl class="model-overview"><div><dt>Pronostics réglés</dt><dd>${count.format(report.items.length)}</dd></div><div><dt>Taux de réussite</dt><dd>${percent.format(report.won.length / report.items.length)}</dd></div><div><dt>ROI simulé</dt><dd>${percent.format(report.roi / 100)}</dd></div></dl><p class="archive-note">Cotes réelles vérifiées · Période du ${date.format(new Date(report.first))} au ${date.format(new Date(report.last))}.</p>`;
}
