/**
 * Coins the way the game writes them: 950, 1k, 1,5k, 12,3k, 1jt. It rounds down, so that nobody reads more than there is.
 * up: rounds up instead, for coins that are still missing.
 */
export function coinText(coins: number, up = false): string {
  if (coins < 1000) return String(coins);
  const [size, unit] = coins < 1_000_000 ? [1000, 'k'] : [1_000_000, 'jt'];
  const tenths = coins / (size / 10);
  return `${((up ? Math.ceil(tenths) : Math.floor(tenths)) / 10).toLocaleString('id-ID')}${unit}`;
}
