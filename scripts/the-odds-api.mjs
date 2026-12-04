import { isInSecondaryOddsWindow } from '../src/model/odds-cache.js';
import { matchPropLineEvent, propLineOffers } from './propline-odds.mjs';

export const THE_ODDS_API = 'The Odds API';
const ligue2 = 'soccer_france_ligue_two';

export async function collectLigue2Odds(
  matches,
  { apiKey = process.env.THE_ODDS_API_KEY, fetchOdds = fetch, now = Date.now(), stage = 0 } = {}
) {
  const offersByMatch = new Map();
  const upcoming = matches.filter(
    (match) => match.league === 'Ligue 2' && !match.voided && isInSecondaryOddsWindow(match, now)
  );
  if (!apiKey || !upcoming.length) return { offersByMatch, requested: 0, failures: [] };

  const params = new URLSearchParams({
    apiKey,
    regions: 'eu',
    markets: 'h2h,totals',
    oddsFormat: 'decimal'
  });
  const url = new URL(`https://api.the-odds-api.com/v4/sports/${ligue2}/odds`);
  url.search = params.toString();
  try {
    const response = await fetchOdds(url, {
      signal: AbortSignal.timeout(15000),
      redirect: 'error'
    });
    if (!response.ok)
      return {
        offersByMatch,
        requested: 1,
        failures: [`${THE_ODDS_API} : HTTP ${response.status}`]
      };
    const events = (await response.json())
      .filter((event) => event.sport_key === ligue2 && Date.parse(event.commence_time) > now)
      .map((event) => ({
        ...event,
        bookmakers: (event.bookmakers ?? []).map((book) => ({
          ...book,
          markets: (book.markets ?? [])
            .filter((market) => ['h2h', 'totals'].includes(market.key))
            .map((market) => ({
              ...market,
              last_update: market.last_update ?? book.last_update,
              outcomes: (market.outcomes ?? []).map(({ price, ...outcome }) => ({
                ...outcome,
                price_decimal: price
              }))
            }))
        }))
      }));
    for (const match of upcoming) {
      const offers = propLineOffers(
        matchPropLineEvent(match, events),
        now,
        stage,
        false,
        THE_ODDS_API
      );
      if (offers.length) offersByMatch.set(match.id, offers);
    }
    return { offersByMatch, requested: 1, failures: [] };
  } catch {
    return { offersByMatch, requested: 1, failures: [`${THE_ODDS_API} : réponse indisponible`] };
  }
}
