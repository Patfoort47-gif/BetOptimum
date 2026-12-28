import { createJsonLoader } from '../core/data-loader.js';
import { regulationScore } from '../model/regulation-score.js';
const loadJson = createJsonLoader();
export const loadEspnJson = (path) => loadJson(`https://site.api.espn.com/apis/${path}`);

// Lecture pure des réponses ESPN pour rendre le direct testable sans navigateur ni appel réseau.
const numberScore = (value) =>
  /^\d+$/.test(String(value?.value ?? value)) ? Number(value?.value ?? value) : null;
export function parseLiveEvent(event, updatedAt = Date.now()) {
  const competition = event?.competitions?.[0] ?? {},
    type = event?.status?.type ?? competition.status?.type ?? {},
    competitors = competition.competitors ?? [],
    home = competitors.find((team) => team.homeAway === 'home'),
    away = competitors.find((team) => team.homeAway === 'away');
  if (!event?.id || !home || !away) return null;
  if (numberScore(home.score) == null || numberScore(away.score) == null) return null;
  const completed = type.completed === true || type.state === 'post',
    state = completed ? 'post' : (type.state ?? 'pre'),
    clock =
      type.name === 'STATUS_HALFTIME' || /half\s*time/i.test(type.detail ?? type.shortDetail ?? '')
        ? 'Mi-temps'
        : (event.status?.displayClock ??
          competition.status?.displayClock ??
          type.shortDetail ??
          type.detail ??
          '');
  return {
    id: `espn-${event.id}`,
    state,
    clock,
    home: numberScore(home.score),
    away: numberScore(away.score),
    completed,
    updatedAt,
    regulation: regulationScore(event)
  };
}
export function liveEntryFromPayload(payload, matchId, updatedAt = Date.now()) {
  const rawId = String(matchId ?? '').replace(/^espn-/, '');
  const events = payload?.events ?? (payload?.header ? [payload.header] : []),
    event = events.find((item) => String(item.id) === rawId);
  return event ? parseLiveEvent(event, updatedAt) : null;
}
export function previousDate(date) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}
// Dates converties en nombres avant addition : Date + durée concaténerait une chaîne.
export function inLiveWindow(kickoff, now = Date.now()) {
  const time = new Date(kickoff).getTime();
  return Number.isFinite(time) && now >= time - 10 * 60e3 && now < time + 240 * 60e3;
}
export function applyLiveSnapshot(state, match, entry) {
  const unchanged = { changed: false, finished: 0, goal: false };
  if (!entry || entry.id !== match.id) return unchanged;
  const before = state.live[match.id];
  if (before?.updatedAt > entry.updatedAt || (match.completed && !entry.completed))
    return unchanged;
  const changed =
      !before ||
      ['state', 'clock', 'home', 'away', 'completed'].some((key) => before[key] !== entry[key]) ||
      Boolean(state.liveErrors[match.id]),
    goal =
      before?.state === 'in' &&
      entry.state === 'in' &&
      entry.home + entry.away > before.home + before.away;
  state.live[match.id] = entry;
  delete state.liveErrors[match.id];
  let finished = 0;
  if (entry.completed && !match.completed) {
    Object.assign(match, {
      completed: true,
      status: 'Terminé',
      homeScore: entry.home,
      awayScore: entry.away,
      regulation: entry.regulation
    });
    state.results.push({
      id: match.id,
      date: match.date,
      home: match.home,
      away: match.away,
      homeScore: entry.home,
      awayScore: entry.away,
      regulation: entry.regulation,
      completed: true
    });
    finished = 1;
  }
  return { changed, finished, goal: Boolean(goal) };
}
