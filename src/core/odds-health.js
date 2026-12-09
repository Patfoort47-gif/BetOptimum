import { sourceFreshness } from './data-freshness.js';
import { matchHasAvailableQuote } from '../model/quote-policy.js';
export function oddsHealth(
  matches,
  {
    requested = 0,
    succeeded = 0,
    received = 0,
    failures = [],
    reserved = false,
    refreshedAt = null,
    now = Date.now()
  } = {}
) {
  const parisDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const today = parisDay.format(now);
  const upcoming = matches.filter((m) => !m.completed && !m.voided && Date.parse(m.kickoff) > now);
  const dateInParis = (kickoff) => parisDay.format(Date.parse(kickoff));
  const daily = upcoming.filter((m) => dateInParis(m.kickoff) === today);
  const available = (list) => list.filter(matchHasAvailableQuote).length;
  const stale = sourceFreshness(refreshedAt, 'odds', now).status !== 'fresh';
  return {
    status:
      daily.length && !available(daily)
        ? 'unavailable'
        : failures.length
          ? 'partial'
          : stale
            ? 'delayed'
            : received
              ? 'fresh'
              : 'cache',
    reason: !reserved
      ? 'quota-cache'
      : failures.length
        ? succeeded
          ? 'partial-provider-error'
          : 'provider-unavailable'
        : received
          ? 'collected'
          : requested
            ? 'no-data'
            : 'no-requests',
    checkedAt: new Date(now).toISOString(),
    upcomingMatches: upcoming.length,
    availableMatches: available(upcoming),
    todayMatches: daily.length,
    todayAvailable: available(daily)
  };
}
export function oddsHealthLabel(health) {
  if (!health) return '';
  const coverage = `${health.todayAvailable}/${health.todayMatches} matchs du jour avec cotes admissibles`;
  if (health.reason === 'provider-unavailable')
    return `${coverage} · Collecte fournisseur en échec`;
  if (health.reason === 'partial-provider-error')
    return `${coverage} · Collecte fournisseur partielle`;
  if (health.reason === 'no-data') return `${coverage} · Collecte sans offre exploitable`;
  return `${coverage}${health.status === 'unavailable' ? ' · Cotes réelles indisponibles pour les matchs du jour' : health.status === 'delayed' ? ' · Actualisation des cotes en retard, dernières offres conservées' : health.status === 'partial' ? ' · Collecte des cotes partielle' : health.status === 'cache' ? ' · Dernières offres conservées' : ''}`;
}
