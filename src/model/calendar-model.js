import { parisDate } from './model.js';
import { matchHasAvailableQuote } from './quote-policy.js';
export function calendarDate(offset = 0, now = Date.now()) {
  const date = new Date(`${parisDate(now)}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
// Présentation du calendrier uniquement : les données de règlement restent intactes.
export function matchesWithBookmakers(matches) {
  return matches.filter(matchHasAvailableQuote);
}
export function orderCalendar(matches, { spotlight, favorite, isLive, kickoff }) {
  const group = (m) =>
    m.id === spotlight ? 0 : favorite(m) ? 1 : m.completed || m.voided ? 4 : isLive(m) ? 2 : 3;
  return [...matches].sort((a, b) => group(a) - group(b) || kickoff(a) - kickoff(b));
}
export function byConfidence(items, probability = (x) => x.probability) {
  return [...items].sort((a, b) => {
    const av = probability(a),
      bv = probability(b);
    return (Number.isFinite(bv) ? bv : -Infinity) - (Number.isFinite(av) ? av : -Infinity);
  });
}
