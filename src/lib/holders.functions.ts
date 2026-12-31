import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { MINT } from "@/lib/format";

/*
 * Holder receipt: a wallet's $DEBT balance and how long it has held without
 * selling or sending any. Everything here is public on-chain data; nothing is
 * signed and no wallet connects.
 *
 * "Holding since" = the last time the wallet's $DEBT balance went down. A wallet
 * that never sent any counts from its first $DEBT.
 *
 * The receipt never overstates. Transactions are read newest first; if one
 * can't be read (rate limit, time budget, history cap) before a sell is found,
 * that transaction's time becomes a floor: "held at least since". An unread
 * transaction might have been a sell, so the floor can't go past it.
 */

export type HolderReceipt =
  | {
      ok: true;
      address: string;
      balance: number;
      holdingSince: string | null;
      firstSeen: string | null;
      /** The date is a floor: held at least since then, maybe longer. */
      atLeast: boolean;
      /** Some transactions couldn't be read this time; trying later may give an earlier date. */
      partial: boolean;
      soldOrSent: boolean;
      checkedTxs: number;
      source: "helius" | "public";
      checkedAt: string;
    }
  | { ok: false; reason: "rpc" | "busy" };

const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";
const CACHE_MS = 10 * 60_000;
const PARTIAL_CACHE_MS = 30_000;
const FRESH_PER_MINUTE = 40;
const TIME_BUDGET_MS = 8_000;

const LIMITS = {
  helius: { maxTx: 100, chunk: 10 },
  public: { maxTx: 40, chunk: 4 },
} as const;

const cache = new Map<string, { at: number; ttl: number; receipt: HolderReceipt }>();
let windowStart = 0;
let windowCount = 0;

type RpcCall = { method: string; params: unknown[] };
type RpcRow = { ok: true; result: unknown } | { ok: false; limited: boolean };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function rpcRows(url: string, calls: RpcCall[]): Promise<RpcRow[]> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(calls.map((c, id) => ({ jsonrpc: "2.0", id, method: c.method, params: c.params }))),
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 429) return calls.map(() => ({ ok: false, limited: true }));
  if (!res.ok) throw new Error(`rpc ${res.status}`);
  const json = (await res.json()) as Array<{ id: number; result?: unknown; error?: { code?: number } }>;
  if (!Array.isArray(json)) throw new Error("rpc shape");
  const out: RpcRow[] = calls.map(() => ({ ok: false, limited: false }));
  for (const row of json) {
    out[row.id] = row.error
      ? { ok: false, limited: row.error.code === 429 }
      : { ok: true, result: row.result ?? null };
  }
  return out;
}

/** For calls that must succeed: throws so the next endpoint is tried. */
async function rpcAll(url: string, calls: RpcCall[]): Promise<unknown[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(600 * attempt);
    const rows = await rpcRows(url, calls);
    if (rows.every((r) => r.ok)) return rows.map((r) => (r.ok ? r.result : null));
    if (!rows.some((r) => !r.ok && r.limited)) break;
  }
  throw new Error("rpc failed");
}

type ParsedAccounts = {
  value?: Array<{
    pubkey: string;
    account?: { data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number | null } } } } };
  }>;
};
type Sig = { signature: string; blockTime: number | null; err: unknown };
type TokenBal = { mint?: string; owner?: string; uiTokenAmount?: { uiAmount?: number | null } };
type Tx = { blockTime?: number | null; meta?: { preTokenBalances?: TokenBal[]; postTokenBalances?: TokenBal[] } | null };

function ownedDebt(rows: TokenBal[] | undefined, owner: string) {
  return (rows ?? []).reduce(
    (sum, b) => (b.mint === MINT && b.owner === owner ? sum + (b.uiTokenAmount?.uiAmount ?? 0) : sum),
    0,
  );
}

const toIso = (t: number | null | undefined) => (t ? new Date(t * 1000).toISOString() : null);

async function buildReceipt(url: string, source: "helius" | "public", owner: string): Promise<HolderReceipt> {
  const deadline = Date.now() + TIME_BUDGET_MS;
  const { maxTx, chunk } = LIMITS[source];

  const [accounts] = (await rpcAll(url, [
    { method: "getTokenAccountsByOwner", params: [owner, { mint: MINT }, { encoding: "jsonParsed" }] },
  ])) as [ParsedAccounts];
  const rows = accounts?.value ?? [];
  const balance = rows.reduce(
    (sum, r) => sum + (r.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0),
    0,
  );
  const base = { ok: true as const, address: owner, balance, source, checkedAt: new Date().toISOString() };
  if (rows.length === 0 || balance <= 0) {
    return {
      ...base,
      holdingSince: null,
      firstSeen: null,
      atLeast: false,
      partial: false,
      soldOrSent: false,
      checkedTxs: 0,
    };
  }

  // Every signature that touched this wallet's $DEBT accounts, newest first.
  const sigLists = (await rpcAll(
    url,
    rows.slice(0, 3).map((r) => ({ method: "getSignaturesForAddress", params: [r.pubkey, { limit: 1000 }] })),
  )) as Array<Sig[] | null>;
  const seen = new Set<string>();
  const sigs: Sig[] = [];
  let historyCapped = false;
  for (const list of sigLists) {
    if (!list) continue;
    if (list.length >= 1000) historyCapped = true;
    for (const s of list) {
      if (s.err || seen.has(s.signature)) continue;
      seen.add(s.signature);
      sigs.push(s);
    }
  }
  sigs.sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0));

  // Read newest → oldest in small batches, retrying rate-limited ones, and stop
  // at the first sell or at the first transaction that can't be read.
  const window = sigs.slice(0, maxTx);
  let lastOut: number | null = null;
  let firstIn: number | null = null;
  let floor: number | null = null;
  let limited = false;
  let read = 0;
  let next = 0;

  scan: while (next < window.length) {
    const ids = window.slice(next, next + chunk).map((_, k) => next + k);
    const txs = new Map<number, Tx | null>();
    let pending = ids;
    for (let attempt = 0; attempt < 4 && pending.length && Date.now() < deadline; attempt++) {
      if (attempt) await sleep(500 * attempt);
      const res = await rpcRows(
        url,
        pending.map((i) => ({
          method: "getTransaction",
          params: [window[i].signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }],
        })),
      );
      const retry: number[] = [];
      res.forEach((row, k) => {
        if (row.ok) txs.set(pending[k], (row.result as Tx | null) ?? null);
        else {
          retry.push(pending[k]);
          if (row.limited) limited = true;
        }
      });
      pending = retry;
    }
    for (const i of ids) {
      const tx = txs.get(i);
      const when = tx?.blockTime ?? window[i].blockTime ?? null;
      if (!tx?.meta) {
        // Unread or unavailable: it could have been a sell, so it is the floor.
        floor = when;
        break scan;
      }
      read++;
      const delta = ownedDebt(tx.meta.postTokenBalances, owner) - ownedDebt(tx.meta.preTokenBalances, owner);
      if (delta < -1e-6) {
        lastOut = when;
        break scan;
      }
      if (delta > 1e-6 && when) firstIn = when;
    }
    next += chunk;
  }
  const limitedLeft = floor != null && limited;

  const sawEverything = floor == null && !historyCapped && sigs.length <= window.length;
  let since: number | null;
  let atLeast = false;
  if (lastOut != null) since = lastOut;
  else if (floor != null) {
    since = floor;
    atLeast = true;
  } else if (sawEverything) since = firstIn ?? sigs[sigs.length - 1]?.blockTime ?? null;
  else {
    // Read the whole window with no sell; the next older transaction is the floor.
    since = sigs[window.length]?.blockTime ?? window[window.length - 1]?.blockTime ?? null;
    atLeast = true;
  }

  return {
    ...base,
    holdingSince: toIso(since),
    firstSeen: sawEverything ? toIso(sigs[sigs.length - 1]?.blockTime) : null,
    atLeast,
    partial: limitedLeft,
    soldOrSent: lastOut != null,
    checkedTxs: read,
  };
}

const Input = z.object({
  address: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/),
});

export const getHolderReceipt = createServerFn({ method: "GET" })
  .validator(Input)
  .handler(async ({ data }): Promise<HolderReceipt> => {
    const owner = data.address;
    const hit = cache.get(owner);
    if (hit && Date.now() - hit.at < hit.ttl) return hit.receipt;

    const now = Date.now();
    if (now - windowStart > 60_000) {
      windowStart = now;
      windowCount = 0;
    }
    if (++windowCount > FRESH_PER_MINUTE) return { ok: false, reason: "busy" };

    const key = process.env.HELIUS_API_KEY;
    const endpoints: Array<[string, "helius" | "public"]> = key
      ? [[`https://mainnet.helius-rpc.com/?api-key=${key}`, "helius"], [PUBLIC_RPC, "public"]]
      : [[PUBLIC_RPC, "public"]];

    for (const [url, source] of endpoints) {
      try {
        const receipt = await buildReceipt(url, source, owner);
        const partial = receipt.ok && receipt.partial;
        cache.set(owner, { at: Date.now(), ttl: partial ? PARTIAL_CACHE_MS : CACHE_MS, receipt });
        if (!partial) {
          // Let Vercel's edge cache repeat lookups of the same wallet for a few minutes.
          setResponseHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
        }
        return receipt;
      } catch {
        /* try the next endpoint */
      }
    }
    return { ok: false, reason: "rpc" };
  });
