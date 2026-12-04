// Poisson multiplicatif. Les pseudo-observations ramènent les forces vers 1.
export function opponentAdjustedGoals(match, history, asOf) {
  const games = history.filter(
    (row) =>
      row.match.league === match.league &&
      !row.match.neutralSite &&
      row.kickoff < row.resultSeenAt &&
      row.resultSeenAt < asOf &&
      asOf - row.kickoff <= 240 * 86400 &&
      row.match.homeId &&
      row.match.awayId &&
      [row.homeScore, row.awayScore].every((score) => Number.isFinite(score) && score >= 0)
  );
  if (games.length < 20) return null;
  const teams = new Map();
  const observations = games.flatMap((row) => {
    const weight = 2 ** (-(asOf - row.kickoff) / (60 * 86400));
    return [
      {
        scorer: row.match.homeId,
        opponent: row.match.awayId,
        goals: row.homeScore,
        weight,
        side: 0
      },
      {
        scorer: row.match.awayId,
        opponent: row.match.homeId,
        goals: row.awayScore,
        weight,
        side: 1
      }
    ];
  });
  const fixturesWeight = observations.reduce((total, row) => total + row.weight, 0) / 2;
  const rates = [1.45, 1.15].map(
    (prior, side) =>
      (8 * prior +
        observations.reduce(
          (sum, row) => sum + (row.side === side ? row.goals * row.weight : 0),
          0
        )) /
      (8 + fixturesWeight)
  );
  for (const row of observations) {
    if (!teams.has(row.scorer)) teams.set(row.scorer, { attack: 1, defense: 1, games: 0 });
    teams.get(row.scorer).games++;
  }
  const home = teams.get(match.homeId);
  const away = teams.get(match.awayId);
  if (!home || !away || Math.min(home.games, away.games) < 3) return null;

  for (let iteration = 0; iteration < 16; iteration++) {
    for (const [component, counterpart, identity, otherIdentity] of [
      ['attack', 'defense', 'scorer', 'opponent'],
      ['defense', 'attack', 'opponent', 'scorer']
    ]) {
      const totals = new Map([...teams.keys()].map((id) => [id, { scored: 6, expected: 6 }]));
      for (const row of observations) {
        const total = totals.get(row[identity]);
        total.scored += row.goals * row.weight;
        total.expected += rates[row.side] * row.weight * teams.get(row[otherIdentity])[counterpart];
      }
      for (const [id, total] of totals) teams.get(id)[component] = total.scored / total.expected;
    }
  }
  const venue = match.neutralSite ? [(rates[0] + rates[1]) / 2, (rates[0] + rates[1]) / 2] : rates;
  return [venue[0] * home.attack * away.defense, venue[1] * away.attack * home.defense].map(
    (value) => Math.min(3.5, Math.max(0.3, value))
  );
}
