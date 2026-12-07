import { competitions } from './content.mjs';

export function normalizeStandings(payload) {
  return (payload.children ?? [payload]).flatMap((group) => {
    const rows = (group.standings?.entries ?? []).flatMap(({ team, stats }) => {
      const id = String(team?.id);
      const name = team?.displayName;
      if (!/^\d+$/.test(id) || typeof name !== 'string' || !name) return [];
      const stat = (key) => stats?.find((item) => item.name === key)?.value;
      const rank = stat('rank');
      if (!Number.isInteger(rank) || rank < 1) return [];
      const fields = [
        ['played', 'gamesPlayed'],
        ['points', 'points'],
        ['scored', 'pointsFor'],
        ['conceded', 'pointsAgainst']
      ];
      return [
        {
          id,
          name,
          rank,
          ...Object.fromEntries(
            fields.flatMap(([field, key]) => {
              const value = stat(key);
              return Number.isInteger(value) ? [[field, value]] : [];
            })
          )
        }
      ];
    });
    return rows.length
      ? [{ name: group.name ?? '', rows: rows.sort((a, b) => a.rank - b.rank) }]
      : [];
  });
}

export async function collectSeoStandings(previous = {}, now = Date.now(), fetcher = fetch) {
  const entries = await Promise.all(
    competitions.map(async ([name, , code]) => {
      const saved = previous[name];
      if (now - Date.parse(saved?.capturedAt) < 12 * 3600000) return [name, saved];
      try {
        const response = await fetcher(
          `https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`,
          {
            signal: AbortSignal.timeout(6000)
          }
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const groups = normalizeStandings(await response.json());
        if (groups.length) return [name, { capturedAt: new Date(now).toISOString(), groups }];
      } catch (error) {
        console.warn(`Classement SEO ESPN (${name}) : ${error.message}`);
      }
      return [name, saved];
    })
  );
  return Object.fromEntries(entries.filter(([, entry]) => entry));
}
