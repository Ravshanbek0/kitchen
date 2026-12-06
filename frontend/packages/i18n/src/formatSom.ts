/**
 * Format an integer amount of so'm for display.
 *
 * Money in Qozon is whole so'm (no decimals); thousands are grouped with a
 * space: `formatSom(93000) === "93 000 so'm"`, `formatSom(0) === "0 so'm"`.
 */
export function formatSom(amount: number): string {
  const rounded = Math.round(amount);
  const grouped = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const sign = rounded < 0 ? "-" : "";
  return `${sign}${grouped} so'm`;
}
