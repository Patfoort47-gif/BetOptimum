import { rankRecommendedMarkets } from '../model/model.js';
import { quoteAvailable } from '../model/quote-policy.js';
import { dailyPicks } from '../club/daily-picks.js';

export function predictionOrder(matches, timezone, now) {
  const daily = dailyPicks(matches, timezone, now);
  const leaders = new Map(daily.map(({ match, pick }) => [match.id, pick]));
  return {
    leaders,
    ordered: [...daily.map(({ match }) => match), ...matches.filter((m) => !leaders.has(m.id))]
  };
}

export function cardMarkets(match, markets, dailyPick) {
  if (
    match.predictionScheduleStatus === 'postponed' ||
    (match.predictionManaged && !match.suggestedPick && !dailyPick)
  )
    return [];
  const ranked = rankRecommendedMarkets(markets).filter(
    (p) => quoteAvailable(match, p.key) && Number(match.odds[p.key]) === p.odd
  );
  const lead = ranked.find((p) => p.key === dailyPick?.key);
  return (lead ? [lead, ...ranked.filter((p) => p !== lead)] : ranked).slice(0, 3);
}
