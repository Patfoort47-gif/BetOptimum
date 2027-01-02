import { isCurrentPrice } from '../model/markets.js';
import { ODDS_REFRESH_HOURS } from '../model/odds-cache.js';
const parisDate = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  dateStyle: 'medium',
  timeStyle: 'short'
});
// Horodatage de la source, jamais celui du téléchargement navigateur.
export function freshness(timestamp, now = Date.now(), limitMinutes = 780) {
  const time = typeof timestamp === 'string' ? Date.parse(timestamp) : NaN,
    age = (Number(now) - time) / 60000;
  if (!Number.isFinite(age) || age < 0) return { status: 'unknown', label: 'date inconnue' };
  const date = parisDate.format(time);
  return {
    status: age > limitMinutes ? 'stale' : 'fresh',
    label: `${date} (Paris) · ${Math.floor(age / 60)} h ${Math.floor(age % 60)} min`
  };
}

export function sourceFreshness(timestamp, kind = 'calendar', now = Date.now()) {
  const info = freshness(timestamp, now, kind === 'live' ? 1 : kind === 'scores' ? 90 : 26 * 60);
  if (info.status === 'unknown' || kind !== 'odds') return info;
  return { ...info, status: isCurrentPrice(timestamp, now) ? 'fresh' : 'stale' };
}

// Le retard de collecte déclenche le rattrapage, sans invalider les prix.
export function collectionDue(timestamp, now = Date.now()) {
  const time = Date.parse(timestamp);
  return !Number.isFinite(time) || time > now || time < latestCollectionSlot(now);
}
let lastSlot, cutoff;
function latestCollectionSlot(now = Date.now()) {
  const slot = Math.floor((Number(now) - 45 * 60000) / 3600000);
  if (slot === lastSlot) return cutoff;
  lastSlot = slot;
  let due = null;
  const hour = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    hour: 'numeric',
    hourCycle: 'h23'
  });
  for (
    let t = Math.floor((Number(now) - 45 * 60000) / 3600000) * 3600000;
    t > Number(now) - 36 * 3600000;
    t -= 3600000
  ) {
    if (
      ODDS_REFRESH_HOURS.includes(
        Number(hour.formatToParts(t).find((p) => p.type === 'hour').value)
      )
    ) {
      due = t;
      break;
    }
  }
  cutoff = due;
  return due;
}

export function oldestOffer(offers, market) {
  const selected = (offers ?? []).filter((o) => Number(o[market]) > 1);
  const dates = selected.map((o) =>
    typeof o[market + 'UpdatedAt'] === 'string' ? Date.parse(o[market + 'UpdatedAt']) : NaN
  );
  return dates.length && dates.every(Number.isFinite)
    ? new Date(Math.min(...dates)).toISOString()
    : null;
}
export function offerFreshness(offers, market, now = Date.now()) {
  const date = oldestOffer(offers, market);
  return date
    ? sourceFreshness(date, 'odds', now)
    : { status: 'unknown', label: 'date de cette offre inconnue' };
}
export function selectionFreshness(match, key, now = Date.now()) {
  return match.oddsUpdatedByMarket
    ? sourceFreshness(match.oddsUpdatedByMarket[key], 'odds', now)
    : offerFreshness(match.bookmakerOffers, key, now);
}

// Ne jamais intégrer une ancienne ligne de cache à une nouvelle moyenne.
export function currentOffersOnly(offers, keys, now = Date.now()) {
  return offers
    .map((offer) => {
      const row = { ...offer };
      for (const key of keys) {
        if (!(Number(row[key]) > 1)) continue;
        if (isCurrentPrice(row[key + 'UpdatedAt'], now)) continue;
        for (const suffix of ['', 'UpdatedAt', 'Source', 'Cached']) delete row[key + suffix];
      }
      return row;
    })
    .filter((row) => keys.some((key) => Number(row[key]) > 1));
}

export function previewFreshness(calendar, scores, now = Date.now()) {
  const format = (timestamp, kind) => {
    const { status, label } = sourceFreshness(timestamp, kind, now);
    return status === 'stale' ? 'mise à jour en retard · ' + label : label;
  };
  return `Calendrier · ${format(calendar, 'calendar')} · Scores · ${format(scores, 'scores')}`;
}

export function scoreUpdateLabel(timestamp, now = Date.now()) {
  const { status, label } = sourceFreshness(timestamp, 'scores', now);
  if (status === 'unknown') return 'Scores · date de mise à jour inconnue';
  const delay = status === 'stale' ? ' · actualisation en retard' : '';
  return `Scores mis à jour le ${label}${delay}`;
}
