/* Server side of the Glyph Rain leaderboard. Only the /api/glyph routes
   import this.

   Storage is Upstash Redis over its REST API. On Vercel: Storage →
   Marketplace → "Upstash for Redis" (free plan) → connect it to this
   project. That sets KV_REST_API_URL and KV_REST_API_TOKEN (or the
   UPSTASH_REDIS_REST_* pair; either works). Without them the game still
   plays and keeps bests on the device; the board says it's opening soon.
   GLYPH_STORE=memory runs an in-process store for local testing only.

   How a score gets on the board:
   1. Before a run, the browser asks for a ticket: a random seed, the time,
      and a signature only this server can make.
   2. The run is played on that seed while every input is recorded.
   3. On submit, the server checks the signature, that the run didn't take
      less real time than the game time it claims, and that the ticket
      hasn't been used. Then it replays the inputs itself and records the
      score it computed, which must match the one claimed. */

import { CONTEST, HIDDEN_HANDLES, contestStatus } from "@/data/contest";
import { MAX_STEPS, PHASES, STEPS_PER_SECOND, replay } from "@/game/glyph-sim";

type Cmd = Array<string | number>;

const TICKET_TTL_MS = 6 * 60 * 60 * 1000;
const BOARD_SIZE = 20;
const RATE_PER_MINUTE = 12;
const MONTH_TTL_S = 400 * 86_400;

const KEY = {
  all: "glyph:lb:all",
  month: (m: string) => `glyph:lb:m:${m}`,
  contest: (id: string) => `glyph:lb:c:${id}`,
  names: "glyph:names",
  detail: "glyph:detail",
  used: (nonce: string) => `glyph:used:${nonce}`,
  rate: (ip: string, minute: number) => `glyph:rl:${ip}:${minute}`,
};

/* ------------------------------------------------------------- storage */

/** Finds the Upstash REST address and token, whatever prefix Vercel gave them. */
function findStore(): { url: string; token: string } {
  const env = process.env;
  const named: Array<[string, string]> = [
    ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
    ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
  ];
  for (const [u, t] of named) {
    if (env[u] && env[t]) return { url: env[u]!, token: env[t]! };
  }
  // A custom prefix in Vercel's connect screen renames them (e.g. STORAGE_KV_REST_API_URL).
  for (const key of Object.keys(env)) {
    if (!/(REST_API_URL|REDIS_REST_URL)$/.test(key)) continue;
    const url = env[key];
    const token = env[key.replace(/URL$/, "TOKEN")];
    if (url?.startsWith("https://") && token) return { url, token };
  }
  return { url: "", token: "" };
}

function config() {
  const { url, token } = findStore();
  const memory = process.env.GLYPH_STORE === "memory";
  const secret = process.env.GLYPH_SECRET || token || (memory ? "local-test-secret" : "");
  if (url && token) return { mode: "redis" as const, url: url.replace(/\/+$/, ""), token, secret };
  if (memory) return { mode: "memory" as const, url: "", token: "", secret };
  return null;
}

export function leaderboardOnline(): boolean {
  return config() !== null;
}

async function redis(cmds: Cmd[]): Promise<unknown[]> {
  const cfg = config();
  if (!cfg) throw new Error("offline");
  if (cfg.mode === "memory") return cmds.map(memoryCommand);
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  const rows = (await res.json()) as Array<{ result?: unknown; error?: string }>;
  return rows.map((row) => {
    if (row.error) throw new Error(row.error);
    return row.result ?? null;
  });
}

/* A tiny stand-in for the handful of Redis commands used here. */
type MemoryEntry = { value: unknown; expires: number };
const memory = new Map<string, MemoryEntry>();

function memoryGet<T>(key: string, make: () => T): T {
  const hit = memory.get(key);
  if (hit && (hit.expires === 0 || hit.expires > Date.now())) return hit.value as T;
  const value = make();
  memory.set(key, { value, expires: 0 });
  return value;
}

function memoryCommand(cmd: Cmd): unknown {
  const [name, key, ...rest] = cmd.map(String) as [string, string, ...string[]];
  switch (name.toUpperCase()) {
    case "ZADD": {
      const set = memoryGet(key, () => new Map<string, number>());
      const score = Number(rest[2]);
      const member = rest[3]!;
      const old = set.get(member);
      if (old === undefined || score > old) {
        set.set(member, score);
        return 1;
      }
      return 0;
    }
    case "ZREVRANGE": {
      const set = memoryGet(key, () => new Map<string, number>());
      const sorted = [...set.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
      return sorted.slice(Number(rest[0]), Number(rest[1]) + 1).flatMap(([m, s]) => [m, String(s)]);
    }
    case "ZREVRANK": {
      const set = memoryGet(key, () => new Map<string, number>());
      const sorted = [...set.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
      const i = sorted.findIndex(([m]) => m === rest[0]);
      return i < 0 ? null : i;
    }
    case "ZSCORE": {
      const set = memoryGet(key, () => new Map<string, number>());
      const s = set.get(rest[0]!);
      return s === undefined ? null : String(s);
    }
    case "ZCARD":
      return memoryGet(key, () => new Map<string, number>()).size;
    case "HSET": {
      const hash = memoryGet(key, () => new Map<string, string>());
      hash.set(rest[0]!, rest[1]!);
      return 1;
    }
    case "HMGET": {
      const hash = memoryGet(key, () => new Map<string, string>());
      return rest.map((f) => hash.get(f) ?? null);
    }
    case "SET": {
      const nx = rest.includes("NX");
      const exIndex = rest.indexOf("EX");
      const hit = memory.get(key);
      const alive = hit && (hit.expires === 0 || hit.expires > Date.now());
      if (nx && alive) return null;
      const ttl = exIndex >= 0 ? Number(rest[exIndex + 1]) * 1000 : 0;
      memory.set(key, { value: rest[0], expires: ttl ? Date.now() + ttl : 0 });
      return "OK";
    }
    case "INCR": {
      const hit = memory.get(key);
      const alive = hit && (hit.expires === 0 || hit.expires > Date.now());
      const n = (alive ? Number(hit.value) : 0) + 1;
      memory.set(key, { value: n, expires: alive ? hit.expires : 0 });
      return n;
    }
    case "EXPIRE": {
      const hit = memory.get(key);
      if (hit) hit.expires = Date.now() + Number(rest[0]) * 1000;
      return hit ? 1 : 0;
    }
    default:
      throw new Error(`memory store: ${name} not supported`);
  }
}

/* ------------------------------------------------------------- tickets */

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(text: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(`glyph1.${text}`));
  return base64url(new Uint8Array(sig)).slice(0, 32);
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type TicketResponse = { ok: true; ticket: string; seed: number } | { ok: false; offline: true };

export async function issueTicket(): Promise<TicketResponse> {
  const cfg = config();
  if (!cfg) return { ok: false, offline: true };
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]! | 0;
  const nonce = base64url(crypto.getRandomValues(new Uint8Array(9)));
  const body = `${seed}.${Date.now()}.${nonce}`;
  return { ok: true, ticket: `${body}.${await sign(body, cfg.secret)}`, seed };
}

async function readTicket(ticket: string, secret: string) {
  const parts = ticket.split(".");
  if (parts.length !== 4) return null;
  const [seedText, issuedText, nonce, sig] = parts as [string, string, string, string];
  if (!/^-?\d{1,10}$/.test(seedText) || !/^\d{13}$/.test(issuedText) || !/^[\w-]{12}$/.test(nonce)) return null;
  const expected = await sign(`${seedText}.${issuedText}.${nonce}`, secret);
  if (!sameString(expected, sig)) return null;
  return { seed: Number(seedText) | 0, issued: Number(issuedText), nonce };
}

/* ---------------------------------------------------------------- board */

export function easternMonth(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" })
    .format(date)
    .slice(0, 7);
}

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 15)),
  );
}

export type BoardRow = { handle: string; score: number; phase: number | null };

export type BoardResponse =
  | {
      ok: true;
      month: string;
      monthLabel: string;
      monthBoard: BoardRow[];
      allBoard: BoardRow[];
      contestBoard: BoardRow[] | null;
      players: number;
    }
  | { ok: false; offline: true }
  | { ok: false; error: string };

function pairs(flat: unknown): Array<[string, number]> {
  const list = Array.isArray(flat) ? flat.map(String) : [];
  const out: Array<[string, number]> = [];
  for (let i = 0; i + 1 < list.length; i += 2) out.push([list[i]!, Number(list[i + 1])]);
  return out;
}

export async function readBoard(): Promise<BoardResponse> {
  if (!config()) return { ok: false, offline: true };
  try {
    const month = easternMonth();
    const status = contestStatus();
    const cmds: Cmd[] = [
      ["ZREVRANGE", KEY.month(month), 0, BOARD_SIZE + 9, "WITHSCORES"],
      ["ZREVRANGE", KEY.all, 0, BOARD_SIZE + 9, "WITHSCORES"],
      ["ZCARD", KEY.all],
    ];
    if (CONTEST && status && status !== "upcoming") {
      cmds.push(["ZREVRANGE", KEY.contest(CONTEST.id), 0, BOARD_SIZE + 9, "WITHSCORES"]);
    }
    const [m, a, count, c] = await redis(cmds);
    const hidden = new Set(HIDDEN_HANDLES);
    const clean = (rows: Array<[string, number]>) => rows.filter(([h]) => !hidden.has(h)).slice(0, BOARD_SIZE);
    const lists = { month: clean(pairs(m)), all: clean(pairs(a)), contest: c === undefined ? null : clean(pairs(c)) };
    const handles = [...new Set([...lists.month, ...lists.all, ...(lists.contest ?? [])].map(([h]) => h))];
    let names: unknown[] = [];
    let details: unknown[] = [];
    if (handles.length) {
      const [n, d] = await redis([
        ["HMGET", KEY.names, ...handles],
        ["HMGET", KEY.detail, ...handles],
      ]);
      names = Array.isArray(n) ? n : [];
      details = Array.isArray(d) ? d : [];
    }
    const display = new Map<string, { name: string; phase: number | null }>();
    handles.forEach((h, i) => {
      let phase: number | null = null;
      try {
        const parsed = JSON.parse(String(details[i] ?? "null")) as { phase?: number } | null;
        phase = typeof parsed?.phase === "number" ? parsed.phase : null;
      } catch {
        phase = null;
      }
      display.set(h, { name: typeof names[i] === "string" ? (names[i] as string) : h, phase });
    });
    const rows = (list: Array<[string, number]>) =>
      list.map(([h, score]) => ({ handle: display.get(h)?.name ?? h, score, phase: display.get(h)?.phase ?? null }));
    return {
      ok: true,
      month,
      monthLabel: monthLabel(month),
      monthBoard: rows(lists.month),
      allBoard: rows(lists.all),
      contestBoard: lists.contest ? rows(lists.contest) : null,
      players: Number(count) || 0,
    };
  } catch (error) {
    console.error("glyph board", error);
    return { ok: false, error: "store" };
  }
}

/* --------------------------------------------------------------- submit */

export type SubmitError =
  | "offline"
  | "bad-request"
  | "bad-handle"
  | "hidden-handle"
  | "bad-ticket"
  | "expired"
  | "too-fast"
  | "replay-failed"
  | "score-mismatch"
  | "already-submitted"
  | "slow-down"
  | "store";

export type SubmitResponse =
  | {
      ok: true;
      score: number;
      handle: string;
      month: string;
      monthRank: number | null;
      allRank: number | null;
      contestRank: number | null;
      monthBest: number;
      allBest: number;
      improved: boolean;
    }
  | { ok: false; error: SubmitError };

const HANDLE = /^@?([A-Za-z0-9_]{1,15})$/;

export async function submitRun(body: unknown, ip: string): Promise<SubmitResponse> {
  const cfg = config();
  if (!cfg) return { ok: false, error: "offline" };

  const input = body as { ticket?: unknown; handle?: unknown; inputs?: unknown; score?: unknown } | null;
  if (!input || typeof input !== "object") return { ok: false, error: "bad-request" };
  const { ticket, handle, inputs, score } = input;
  if (typeof ticket !== "string" || ticket.length > 120) return { ok: false, error: "bad-request" };
  if (typeof score !== "number" || !Number.isInteger(score) || score < 0) return { ok: false, error: "bad-request" };
  if (!Array.isArray(inputs) || inputs.length < 2 || inputs.length > 120_000 || inputs.length % 2 !== 0) {
    return { ok: false, error: "bad-request" };
  }
  const runs: number[] = [];
  let steps = 0;
  for (let i = 0; i < inputs.length; i += 2) {
    const count = inputs[i];
    const bits = inputs[i + 1];
    if (!Number.isInteger(count) || !Number.isInteger(bits) || count < 1 || bits < 0 || bits > 7) {
      return { ok: false, error: "bad-request" };
    }
    steps += count as number;
    runs.push(count as number, bits as number);
  }
  if (steps > MAX_STEPS) return { ok: false, error: "bad-request" };

  const match = typeof handle === "string" ? HANDLE.exec(handle.trim()) : null;
  if (!match) return { ok: false, error: "bad-handle" };
  const shown = match[1]!;
  const member = shown.toLowerCase();
  if (HIDDEN_HANDLES.includes(member)) return { ok: false, error: "hidden-handle" };

  try {
    const minute = Math.floor(Date.now() / 60_000);
    const [hits] = await redis([
      ["INCR", KEY.rate(ip, minute)],
      ["EXPIRE", KEY.rate(ip, minute), 90],
    ]);
    if (Number(hits) > RATE_PER_MINUTE) return { ok: false, error: "slow-down" };
  } catch (error) {
    console.error("glyph rate", error);
    return { ok: false, error: "store" };
  }

  const t = await readTicket(ticket, cfg.secret);
  if (!t) return { ok: false, error: "bad-ticket" };
  const now = Date.now();
  if (t.issued > now + 60_000 || now - t.issued > TICKET_TTL_MS) return { ok: false, error: "expired" };
  // The run can't have taken less real time than the game time it covers.
  if ((steps * 1000) / STEPS_PER_SECOND > now - t.issued + 15_000) return { ok: false, error: "too-fast" };

  const result = replay(t.seed, runs);
  if (!result.ok) return { ok: false, error: "replay-failed" };
  if (result.game.score !== score) return { ok: false, error: "score-mismatch" };

  try {
    const [fresh] = await redis([["SET", KEY.used(t.nonce), "1", "NX", "EX", Math.ceil(TICKET_TTL_MS / 1000) + 3600]]);
    if (fresh === null) return { ok: false, error: "already-submitted" };

    const month = easternMonth();
    const status = contestStatus();
    const contest = CONTEST && status === "live" && t.issued >= Date.parse(CONTEST.startsAt) ? CONTEST : null;
    const inContest = contest !== null;
    const cmds: Cmd[] = [
      ["ZADD", KEY.all, "GT", "CH", score, member],
      ["ZADD", KEY.month(month), "GT", "CH", score, member],
      ["EXPIRE", KEY.month(month), MONTH_TTL_S],
      ["HSET", KEY.names, member, shown],
      ["ZSCORE", KEY.all, member],
      ["ZSCORE", KEY.month(month), member],
      ["ZREVRANK", KEY.all, member],
      ["ZREVRANK", KEY.month(month), member],
    ];
    if (contest) {
      cmds.push(["ZADD", KEY.contest(contest.id), "GT", "CH", score, member], ["ZREVRANK", KEY.contest(contest.id), member]);
    }
    const out = await redis(cmds);
    const improvedAll = Number(out[0]) > 0;
    if (improvedAll) {
      await redis([
        [
          "HSET",
          KEY.detail,
          member,
          JSON.stringify({ phase: result.game.phase, seconds: Math.floor(result.steps / STEPS_PER_SECOND), at: now }),
        ],
      ]);
    }
    const rank = (v: unknown) => (v === null || v === undefined ? null : Number(v) + 1);
    return {
      ok: true,
      score,
      handle: shown,
      month,
      improved: improvedAll || Number(out[1]) > 0 || (inContest ? Number(out[8]) > 0 : false),
      allBest: Number(out[4]) || score,
      monthBest: Number(out[5]) || score,
      allRank: rank(out[6]),
      monthRank: rank(out[7]),
      contestRank: inContest ? rank(out[9]) : null,
    };
  } catch (error) {
    console.error("glyph submit", error);
    return { ok: false, error: "store" };
  }
}

export function phaseName(phase: number | null): string {
  return phase === null ? "" : (PHASES[phase]?.name ?? "");
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || request.headers.get("x-real-ip") || "anon").slice(0, 64);
}
