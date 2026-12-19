import { formatUnits } from "viem";

const MAX_UINT256 = 2n ** 256n - 1n;
const MAX_UINT160 = 2n ** 160n - 1n;

/** Allowances this large are "unlimited" in every wallet UI: the spender can take any balance. */
export function isUnlimited(raw: bigint, decimals = 18): boolean {
  if (raw >= MAX_UINT256 / 2n || raw === MAX_UINT160) return true;
  // More than a trillion whole tokens is unlimited for practical purposes.
  return raw >= 10n ** BigInt(decimals + 12);
}

/** 1234567.891 → "1,234,567.89"; tiny amounts keep significant digits. */
export function fmtNumber(value: number, maxFraction = 2): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs !== 0 && abs < 0.01) {
    return value.toLocaleString("en-US", { maximumSignificantDigits: 3 });
  }
  if (abs >= 1e9) return `${(value / 1e9).toLocaleString("en-US", { maximumFractionDigits: 2 })}B`;
  if (abs >= 1e6) return `${(value / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 })}M`;
  return value.toLocaleString("en-US", { maximumFractionDigits: abs >= 1000 ? 0 : maxFraction });
}

export function fmtToken(raw: bigint, decimals: number, symbol?: string): string {
  const n = Number(formatUnits(raw, decimals));
  return symbol ? `${fmtNumber(n, 4)} ${symbol}` : fmtNumber(n, 4);
}

export function toNumber(raw: bigint, decimals: number): number {
  return Number(formatUnits(raw, decimals));
}

export function fmtUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (value === 0) return "$0";
  if (Math.abs(value) < 0.01) return "<$0.01";
  if (Math.abs(value) >= 1e6) return `$${fmtNumber(value)}`;
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 2 })}`;
}

export function shortAddr(address: string | undefined | null): string {
  if (!address) return "—";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function fmtDate(unixSeconds: number | null | undefined): string {
  if (!unixSeconds) return "—";
  return new Date(unixSeconds * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** "in 3 days", "11 months ago", "never" (for 0 or absurd expiries). */
export function fmtRelative(unixSeconds: number | null | undefined, now = Date.now() / 1000): string {
  if (!unixSeconds) return "never";
  const diff = unixSeconds - now;
  if (diff > 60 * 60 * 24 * 365 * 50) return "never";
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, "year"],
    [60 * 60 * 24 * 30, "month"],
    [60 * 60 * 24, "day"],
    [60 * 60, "hour"],
    [60, "minute"],
  ];
  for (const [size, name] of units) {
    if (abs >= size) {
      const n = Math.floor(abs / size);
      const label = `${n} ${name}${n === 1 ? "" : "s"}`;
      return diff > 0 ? `in ${label}` : `${label} ago`;
    }
  }
  return diff > 0 ? "in under a minute" : "just now";
}
