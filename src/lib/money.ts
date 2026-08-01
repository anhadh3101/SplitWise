export function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function parseDollarsToCents(amount: string): number {
  const dollars = Number(amount);
  if (!Number.isFinite(dollars) || dollars <= 0) {
    throw new Error("Amount must be greater than zero.");
  }

  return Math.round(dollars * 100);
}
