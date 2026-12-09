// Estimates under independence, using the model's win and draw-refund probabilities.
// Operational cancellations and final payout rounding are outside this model.
export function combinedEstimate(items, stake) {
  if (!items.length || new Set(items.map((item) => item.matchId)).size !== items.length)
    return null;

  let allWin = 1,
    returnMultiplier = 1;
  for (const { probability, refundProbability, odd } of items) {
    if (
      !Number.isFinite(probability) ||
      probability < 0 ||
      !Number.isFinite(refundProbability) ||
      refundProbability < 0 ||
      probability + refundProbability > 1 + 1e-12 ||
      !Number.isFinite(odd) ||
      odd <= 1
    )
      return null;

    allWin *= probability;
    returnMultiplier *= probability * odd + refundProbability;
  }
  return { allWin, expectedNet: stake * (returnMultiplier - 1) };
}
