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

// Les égalités conservent l'ordre recommandé, sans modifier la liste du générateur.
export function calendarView(matches, { sort, group, status, kickoff, isLive, pick, now }) {
  const rows = [];
  for (const match of matches) {
    const phase = match.voided
      ? 'void'
      : match.completed
        ? 'done'
        : isLive(match)
          ? 'live'
          : kickoff(match) > now
            ? 'next'
            : 'started';
    if (status && phase !== status) continue;
    const metric = sort === 'low' || sort === 'high' ? 'odd' : sort;
    const selection =
      phase === 'next' && ['odd', 'probability', 'value'].includes(metric) ? pick(match) : null;
    const score =
      sort === 'time' ? kickoff(match) : selection?.available ? selection[metric] : null;
    rows.push({
      match,
      key: group ? match[group] : '',
      rank: Number.isFinite(score) ? (sort === 'low' || sort === 'time' ? score : -score) : Infinity
    });
  }
  rows.sort((a, b) => a.key.localeCompare(b.key, 'fr') || a.rank - b.rank);
  return rows.map((row) => row.match);
}

// La priorité sportive du calendrier dépend de la compétition et des clubs.
// Le résultat et la disponibilité des cotes ne changent pas l'affiche.
export function headlineMatch(matches, day) {
  return matches
    .filter((m) => m.date === day && !m.voided && m.predictionScheduleStatus !== 'postponed')
    .sort(
      (a, b) =>
        (Number(b.priority) || 0) - (Number(a.priority) || 0) ||
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        String(b.time || '').localeCompare(String(a.time || '')) ||
        String(a.id).localeCompare(String(b.id))
    )[0];
}
