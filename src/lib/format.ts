export function formatUsd(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `$${Math.round(value).toLocaleString("en-US")}`;
  if (abs >= 1) {
    return value.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: digits,
    });
  }
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumSignificantDigits: 4,
  });
}

/**
 * Tiny prices in the short form trading sites use: 0.00003061 becomes
 * "$0.0" + a small 4 (the number of zeros) + "3061". Null when not needed.
 */
export function priceParts(value: number, sig = 4): { zeros: number; digits: string } | null {
  if (!Number.isFinite(value) || value <= 0 || value >= 0.001) return null;
  let zeros = Math.ceil(-Math.log10(value)) - 1;
  let digits = Math.round(value * 10 ** (zeros + sig));
  if (digits >= 10 ** sig) {
    zeros -= 1;
    digits = Math.round(digits / 10);
  }
  return { zeros, digits: String(digits).replace(/0+$/, "") || "0" };
}

export function formatTokens(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function formatCompact(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export const MINT = "9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump";

/** On-chain supply after the November 2024 burn. */
export const TOTAL_SUPPLY = 933_450_168;

export const LAUNCH_ISO = "2024-07-21T16:00:00Z";

export function tokenAge(from = new Date()): string {
  const start = new Date(LAUNCH_ISO).getTime();
  const days = Math.max(0, Math.floor((from.getTime() - start) / 86_400_000));
  const years = Math.floor(days / 365);
  const rem = days % 365;
  if (years <= 0) return `${days} days`;
  return `${years}y ${rem}d`;
}

export function shortMint(mint = MINT): string {
  return `${mint.slice(0, 4)}…${mint.slice(-4)}`;
}
