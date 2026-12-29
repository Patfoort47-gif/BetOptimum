import { sourceFreshness } from './data-freshness.js';

export function calendarStatus(feed, status, now = Date.now()) {
  if (!feed)
    return status === 'error'
      ? 'Données temporairement indisponibles.'
      : 'Chargement du calendrier…';
  const date = sourceFreshness(feed.calendar, 'calendar', now);
  const warnings = [];
  if (status === 'error') warnings.push('Actualisation impossible. Dernières données disponibles.');
  if (date.status === 'stale')
    warnings.push('Calendrier périmé. Les rencontres peuvent avoir changé.');
  if (date.status === 'unknown') warnings.push('Date du calendrier non vérifiable.');
  if (
    feed.calendarFailures ||
    feed.providerStatus === 'error' ||
    (feed.providerStatus === 'partial' && feed.calendarFailures == null && !feed.hasMatches)
  )
    warnings.push('Erreur du fournisseur ESPN. Calendrier potentiellement incomplet.');
  return warnings.join(' ');
}

export function validateFeed(data, previous, now = Date.now()) {
  if (
    !Array.isArray(data?.matches) ||
    data.matches.some((m) => !m?.id || !m.date || !m.home || !m.away)
  )
    throw new Error('Calendrier invalide');
  if (new Set(data.matches.map((match) => String(match.id))).size !== data.matches.length)
    throw new Error('Identifiant de rencontre dupliqué');
  const date = Date.parse(data.generatedAt);
  if (
    date > now ||
    (Number.isFinite(Date.parse(previous)) &&
      (!Number.isFinite(date) || date < Date.parse(previous)))
  )
    throw new Error('Version du calendrier incohérente');
  if (data.providerStatus === 'error' && !data.matches.length)
    throw new Error('Fournisseur indisponible');
}
