const formatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatCents(cents: number): string {
  return formatter.format(cents / 100);
}

const exactFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Dollars and cents, for money owed: 599 → "$5.99". */
export function formatCentsExact(cents: number): string {
  return exactFormatter.format(cents / 100);
}
