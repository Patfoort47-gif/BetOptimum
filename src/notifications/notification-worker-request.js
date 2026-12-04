// Contrat minimal du worker : ne pas transférer les statistiques détaillées du site.
import { marketKeys } from '../model/markets.js';
import { MIN_BOOKMAKERS, quoteAvailable } from '../model/quote-policy.js';
import { encodeWorkerMatch } from './notification-worker-codec.js';
export const WORKER_MAX_BYTES = 2_000_000;
const fields = [
  'id',
  'date',
  'home',
  'away',
  'league',
  'kickoff',
  'completed',
  'voided',
  'analysisStatus',
  'statsSource',
  'suggestedPick',
  'homeGoals',
  'awayGoals',
  'odds',
  'realOddsMarkets',
  'oddsMovement',
  'marketValidUntil'
];
// Garder les preuves de couverture et les prix les plus récents pour les briefings.
function compactOffers(match, now) {
  if (match.completed || Date.parse(match.kickoff) <= now) return [];
  const offers = match.bookmakerOffers ?? [];
  const retained = new Map();
  for (const key of marketKeys(match.odds).filter((key) => quoteAvailable(match, key, now))) {
    const timestamp = (offer) => {
      const updated = Date.parse(offer[key + 'UpdatedAt'] ?? offer.updatedAt);
      return updated <= now ? updated : -Infinity;
    };
    const seen = new Set();
    const available = offers
      .filter((offer) => Number.isFinite(Number(offer[key])) && Number(offer[key]) > 1)
      .sort((a, b) => timestamp(b) - timestamp(a));
    for (const offer of available) {
      const identity = String(offer.key ?? offer.name ?? '')
        .trim()
        .toLowerCase();
      if (!identity || seen.has(identity)) continue;
      seen.add(identity);
      const target = retained.get(identity) ?? { key: identity, name: offer.name };
      target[key] = offer[key];
      const updated = offer[key + 'UpdatedAt'] ?? offer.updatedAt;
      if (updated != null) target[key + 'UpdatedAt'] = updated;
      if (offer[key + 'Cached']) target[key + 'Cached'] = true;
      retained.set(identity, target);
      if (seen.size >= MIN_BOOKMAKERS) break;
    }
  }
  return [...retained.values()];
}

function encodePayload(data, compact, now) {
  const matches = (data.matches ?? [])
    .filter((match) => !match.voided && Number.isFinite(Date.parse(match.kickoff)))
    .map((match) => {
      const row = Object.fromEntries(
        fields.filter((key) => match[key] !== undefined).map((key) => [key, match[key]])
      );
      const keys = marketKeys(match.odds);
      row.bookmakerOffers = compact
        ? compactOffers(match, now)
        : (match.bookmakerOffers ?? []).map((offer) =>
            Object.fromEntries(
              [
                'key',
                'name',
                'updatedAt',
                ...keys,
                ...keys.map((key) => `${key}Cached`),
                ...keys.map((key) => `${key}UpdatedAt`)
              ]
                .filter((key) => offer[key] !== undefined)
                .map((key) => [key, offer[key]])
            )
          );
      return row;
    });
  const offerFields = [
    ...new Set(
      matches.flatMap((match) => match.bookmakerOffers.flatMap((offer) => Object.keys(offer)))
    )
  ];
  const body = JSON.stringify({
    action: 'worker',
    format: 2,
    offerFields,
    matches: matches.map((match) => encodeWorkerMatch(match, offerFields)),
    generatedAt: data.generatedAt,
    briefingReady: data.briefingReady === true,
    modelHistory: data.modelHistory ?? []
  });
  const bytes = new TextEncoder().encode(body).byteLength;
  return { body, bytes, matches: matches.length };
}

export function workerPayload(data, now = Date.now()) {
  const full = encodePayload(data, false, now);
  if (full.bytes <= WORKER_MAX_BYTES) return full;
  const reduced = encodePayload(data, true, now);
  if (reduced.bytes > WORKER_MAX_BYTES)
    throw new Error(
      `Requête d’alertes trop volumineuse : ${reduced.bytes} octets, limite ${WORKER_MAX_BYTES}. Aucun appel effectué.`
    );
  return reduced;
}
export async function callNotificationWorker(url, secret, data, fetcher = fetch, timeout = 110000) {
  const payload = workerPayload(data),
    started = Date.now();
  let response;
  try {
    response = await fetcher(`${url}/functions/v1/notifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-worker-secret': secret },
      body: payload.body,
      signal: AbortSignal.timeout(timeout)
    });
    if (!response.ok) {
      const { workerFailureMessage } = await import('./notification-diagnostics.js');
      throw new Error(await workerFailureMessage(response));
    }
    return await response.json();
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError')
      throw new Error(
        `Worker d’alertes : délai dépassé après ${Date.now() - started} ms (${payload.bytes} octets, ${payload.matches} matchs). Livraison potentiellement partielle : vérifier la file et les journaux Supabase avant toute reprise. Aucun rejeu automatique.`
      );
    if (error instanceof TypeError)
      throw new Error(
        `Worker d’alertes : erreur réseau après ${Date.now() - started} ms. Résultat incertain : vérifier la file Supabase. Aucun rejeu automatique.`
      );
    throw error;
  }
}
