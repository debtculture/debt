import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MINT } from "@/lib/format";

export type TokenPulse = {
  source: "live" | "unavailable";
  priceUsd: number | null;
  /** DexScreener's market cap, or its FDV when no market cap is published. */
  marketCap: number | null;
  /** Which figure `marketCap` holds, so the page can label it honestly. */
  capLabel: "Market cap" | "FDV";
  volume24h: number | null;
  liquidityUsd: number | null;
  change24h: number | null;
  /** Pool reserves, for the sell-side reality check. */
  poolTokens: number | null;
  poolQuote: number | null;
  quoteSymbol: string | null;
  /** USD price of the quote token (SOL), implied by the pair. */
  quoteUsd: number | null;
  dexId: string | null;
  pairUrl: string | null;
  fetchedAt: string | null;
  note: string;
};

export const EMPTY_PULSE: TokenPulse = {
  source: "unavailable",
  priceUsd: null,
  marketCap: null,
  capLabel: "Market cap",
  volume24h: null,
  liquidityUsd: null,
  change24h: null,
  poolTokens: null,
  poolQuote: null,
  quoteSymbol: null,
  quoteUsd: null,
  dexId: null,
  pairUrl: null,
  fetchedAt: null,
  note: "Live market feed did not answer. Figures stay blank rather than guessed.",
};

let cache: { at: number; pulse: TokenPulse } | null = null;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export const getTokenPulse = createServerFn({ method: "GET" }).handler(async () => {
  if (cache && Date.now() - cache.at < 60_000) return cache.pulse;
  try {
    const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${MINT}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return cache?.pulse ?? EMPTY_PULSE;
    const json = (await res.json()) as {
      pairs?: Array<{
        chainId?: string;
        dexId?: string;
        url?: string;
        priceUsd?: string;
        priceNative?: string;
        marketCap?: number;
        fdv?: number;
        volume?: { h24?: number };
        liquidity?: { usd?: number; base?: number; quote?: number };
        priceChange?: { h24?: number };
        baseToken?: { address?: string };
        quoteToken?: { symbol?: string };
      }>;
    };
    const pairs = (json.pairs ?? []).filter(
      (p) => p.chainId === "solana" && p.baseToken?.address === MINT,
    );
    const pair = pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
    if (!pair) return cache?.pulse ?? EMPTY_PULSE;
    const price = pair.priceUsd ? Number(pair.priceUsd) : NaN;
    const priceNative = pair.priceNative ? Number(pair.priceNative) : NaN;
    const hasCap = num(pair.marketCap) != null;
    const pulse: TokenPulse = {
      source: "live",
      priceUsd: Number.isFinite(price) ? price : null,
      marketCap: hasCap ? num(pair.marketCap) : num(pair.fdv),
      capLabel: hasCap ? "Market cap" : "FDV",
      volume24h: num(pair.volume?.h24),
      liquidityUsd: num(pair.liquidity?.usd),
      change24h: num(pair.priceChange?.h24),
      poolTokens: num(pair.liquidity?.base),
      poolQuote: num(pair.liquidity?.quote),
      quoteSymbol: pair.quoteToken?.symbol ?? null,
      quoteUsd:
        Number.isFinite(price) && Number.isFinite(priceNative) && priceNative > 0
          ? price / priceNative
          : null,
      dexId: pair.dexId ?? null,
      pairUrl: pair.url ?? null,
      fetchedAt: new Date().toISOString(),
      note: "Live market data from DexScreener. Not a forecast.",
    };
    cache = { at: Date.now(), pulse };
    return pulse;
  } catch {
    return cache?.pulse ?? EMPTY_PULSE;
  }
});

const AddressInput = z.object({
  address: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/),
});

type TokenAccountsResponse = {
  result?: {
    value?: Array<{
      account?: {
        data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number | null } } } };
      };
    }>;
  };
  error?: unknown;
};

async function balanceFrom(rpcUrl: string, address: string): Promise<number | null> {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTokenAccountsByOwner",
      params: [address, { mint: MINT }, { encoding: "jsonParsed" }],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as TokenAccountsResponse;
  if (json.error || !json.result) return null;
  return (json.result.value ?? []).reduce((sum, row) => {
    const n = row.account?.data?.parsed?.info?.tokenAmount?.uiAmount;
    return sum + (typeof n === "number" ? n : 0);
  }, 0);
}

/**
 * Reads one wallet's $DEBT balance. Public Solana RPC first; if that refuses
 * (it rate-limits cloud hosts), falls back to Helius when HELIUS_API_KEY is
 * set on the server. The key never reaches the browser.
 */
export const readDebtBalance = createServerFn({ method: "POST" })
  .validator(AddressInput)
  .handler(async ({ data }) => {
    const endpoints = ["https://api.mainnet-beta.solana.com"];
    const key = process.env.HELIUS_API_KEY;
    if (key) endpoints.push(`https://mainnet.helius-rpc.com/?api-key=${key}`);
    for (const url of endpoints) {
      try {
        const balance = await balanceFrom(url, data.address);
        if (balance != null) return { ok: true as const, balance, reason: null };
      } catch {
        /* try the next endpoint */
      }
    }
    return { ok: false as const, balance: null, reason: "rpc" };
  });
