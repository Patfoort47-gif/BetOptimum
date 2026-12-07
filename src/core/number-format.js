// Affichage français uniquement : ne pas utiliser pour les champs numériques ou les données.
const formats = new Map();
export function decimal(value, digits = 2) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '-';
  if (!formats.has(digits))
    formats.set(
      digits,
      new Intl.NumberFormat('fr-FR', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: false
      })
    );
  return formats.get(digits).format(Number(value));
}

export function probabilityPercent(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1 ? Math.round(value * 100) : null;
}

export function outcomePercentages(probs) {
  const values = [probs.home, probs.draw, probs.away];
  if (values.some((value) => probabilityPercent(value) === null)) return null;
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return null;
  const shares = values.map((value) => (value / total) * 100);
  const rounded = shares.map(Math.floor);
  // Répartir les points restants selon les plus forts restes, dans l'ordre 1N2 en cas d'égalité.
  const order = [0, 1, 2].sort((a, b) => shares[b] - rounded[b] - (shares[a] - rounded[a]));
  const remaining = 100 - rounded.reduce((sum, value) => sum + value, 0);
  for (const index of order.slice(0, remaining)) rounded[index]++;
  return { home: rounded[0], draw: rounded[1], away: rounded[2] };
}
