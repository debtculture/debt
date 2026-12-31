import { createFileRoute, Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BuyButton, ContractChip } from "@/components/get-debt";
import { WithHandles } from "@/components/handles";
import { PageHeader } from "@/components/page-header";
import {
  BOUNTIES,
  LEDGER,
  MIN_BALANCE,
  REWARD_RULES,
  REWARDS_WALLET,
  TIERS,
  daysSince,
  earnsMultiplier,
  poolStatus,
  tierFor,
  type Tier,
} from "@/data/rewards";
import { formatTokens, MINT, shortMint, TOTAL_SUPPLY } from "@/lib/format";
import { getHolderReceipt, type HolderReceipt } from "@/lib/holders.functions";
import { shareMeta } from "@/lib/share";
import { cn } from "@/lib/cn";

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const DESCRIPTION =
  "Get your $DEBT holder receipt: how long you've held without selling, and your tier. Holders with a 30-day receipt earn double on every bounty.";

export const Route = createFileRoute("/holders")({
  // Anything that isn't a wallet address is dropped, so a bad link just shows the page.
  validateSearch: (search: Record<string, unknown>): { w?: string } =>
    typeof search.w === "string" && ADDRESS.test(search.w.trim()) ? { w: search.w.trim() } : { w: undefined },
  loaderDeps: ({ search }) => ({ w: typeof search.w === "string" && ADDRESS.test(search.w) ? search.w : undefined }),
  loader: async ({ deps }) => (deps.w ? getHolderReceipt({ data: { address: deps.w } }) : null),
  head: ({ loaderData }) => {
    const r = loaderData;
    const tier = r?.ok ? tierFor(r.holdingSince, r.balance) : null;
    const title =
      r?.ok && tier
        ? `${tier.name} holder since ${formatDate(r.holdingSince)} — $DEBT`
        : "Holders — DEBT";
    return {
      meta: [
        { title },
        { name: "description", content: DESCRIPTION },
        ...shareMeta({ title, description: DESCRIPTION, path: r?.ok ? `/holders?w=${r.address}` : "/holders" }),
      ],
    };
  },
  component: HoldersPage,
});

function formatDate(iso: string | null) {
  if (!iso) return "—";
  // Eastern, like every other time on the site, so server and browser agree.
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(new Date(iso));
}

function shortAddr(a: string) {
  return `${a.slice(0, 4)}…${a.slice(-4)}`;
}

function HoldersPage() {
  const receipt = Route.useLoaderData();
  const { w } = Route.useSearch();

  return (
    <div className="space-y-20">
      <PageHeader
        kicker="Holders"
        title="Hold the line."
        lede="Your receipt, your tier, and bounties that pay holders double. Public chain data only: nothing to connect, nothing to sign."
      />
      <ReceiptSection receipt={receipt} current={w} />
      <TiersSection />
      <BountiesSection />
      <RulesSection />
      <LedgerSection />
      <GetSection />
    </div>
  );
}

/* --------------------------------------------------------------- receipt */

function ReceiptSection({ receipt, current }: { receipt: HolderReceipt | null; current?: string }) {
  const navigate = useNavigate({ from: "/holders" });
  const loading = useRouterState({ select: (s) => s.isLoading });
  const [value, setValue] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (current) setValue(current);
  }, [current]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const address = value.trim();
    if (!ADDRESS.test(address)) {
      setError("That doesn't look like a Solana wallet address.");
      return;
    }
    setError(null);
    void navigate({ search: { w: address }, resetScroll: false });
  }

  return (
    <section className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        <h2 className="font-serif text-3xl uppercase">Your receipt</h2>
        <p className="mt-3 max-w-md text-muted">
          Paste a wallet. The receipt counts from the last time that wallet's $DEBT balance went down. Sell or
          send any and the clock starts over. Buying more never resets it.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block">
            <span className="font-mono text-xs tracking-widest text-muted uppercase">Solana wallet</span>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Paste a wallet address"
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              className="mt-2 w-full border border-line bg-bg px-3 py-3 font-mono text-sm text-fg outline-none focus:border-signal"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="bg-signal px-5 py-3 font-mono text-xs tracking-widest text-paper uppercase disabled:opacity-60"
          >
            {loading ? "Reading the chain…" : "Get my receipt"}
          </button>
          {error ? <p className="text-sm text-signal">{error}</p> : null}
        </form>
        <p className="mt-6 max-w-md text-sm text-muted">
          Moving tokens to your own second wallet, or into a lock, resets the clock too. The chain can't tell
          it's still you. Tokens coming back out of a lock never reset it.
        </p>
      </div>
      <div>
        {receipt ? <ReceiptCard receipt={receipt} /> : <ReceiptPlaceholder />}
      </div>
    </section>
  );
}

function ReceiptPlaceholder() {
  return (
    <div className="scanlines flex min-h-80 flex-col justify-between border border-dashed border-line bg-surface p-6">
      <p className="font-mono text-xs tracking-stamp text-muted uppercase">Holder receipt</p>
      <p className="font-serif text-4xl text-muted/50 uppercase">Your tier lands here</p>
      <p className="font-mono text-xs text-muted">Genesis · Debtmas Class · First Year · Veteran · Regular · New Blood</p>
    </div>
  );
}

function ReceiptCard({ receipt }: { receipt: HolderReceipt }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  if (!receipt.ok) {
    return (
      <div className="border border-line bg-surface p-6">
        <p className="font-mono text-xs tracking-stamp text-signal uppercase">Couldn't read the chain</p>
        <p className="mt-3 text-muted">
          {receipt.reason === "busy"
            ? "Lots of receipts being pulled right now. Try again in a minute."
            : "The Solana feed didn't answer. Try again in a minute."}
        </p>
      </div>
    );
  }

  const tier = tierFor(receipt.holdingSince, receipt.balance);
  const days = receipt.holdingSince ? daysSince(receipt.holdingSince) : 0;
  const pct = (receipt.balance / TOTAL_SUPPLY) * 100;
  const double = earnsMultiplier(receipt.holdingSince, receipt.balance);
  const url = `https://www.debtculture.xyz/holders?w=${receipt.address}`;
  const post = tier
    ? `My $DEBT receipt: ${tier.name}. Holding since ${formatDate(receipt.holdingSince)}${receipt.soldOrSent ? "" : ", never sold"}.\n\nDon't Ever Believe Them. Check yours:`
    : "Checking my $DEBT receipt. Don't Ever Believe Them.";

  return (
    <div>
      <div className="relative overflow-hidden border border-signal/70 bg-[linear-gradient(160deg,rgb(40_10_12/0.9),rgb(12_12_14/0.95)_55%)] p-6 shadow-[0_0_0_1px_rgb(255_59_59/0.25),0_30px_80px_-30px_rgb(255_59_59/0.6)] md:p-8">
        <div className="scanlines pointer-events-none absolute inset-0" />
        <div className="relative">
          <div className="flex items-center justify-between gap-4">
            <p className="font-mono text-xs tracking-stamp text-signal uppercase">Holder receipt</p>
            <p className="font-mono text-xs text-muted">{shortAddr(receipt.address)}</p>
          </div>
          {tier ? (
            <>
              <p className="glitch text-glow mt-6 font-serif text-5xl leading-none uppercase md:text-6xl" data-text={tier.name}>
                {tier.name}
              </p>
              <p className="mt-3 max-w-md text-muted">{tier.line}</p>
            </>
          ) : (
            <>
              <p className="mt-6 font-serif text-4xl leading-none text-muted uppercase">No tier yet</p>
              <p className="mt-3 max-w-md text-muted">
                {receipt.balance <= 0
                  ? "This wallet holds no $DEBT."
                  : `Tiers start at ${formatTokens(MIN_BALANCE)} $DEBT.`}
              </p>
            </>
          )}
          <dl className="mt-8 grid grid-cols-2 gap-px bg-line/60">
            <Stat
              label="Holding since"
              value={receipt.holdingSince ? `${receipt.atLeast ? "≤ " : ""}${formatDate(receipt.holdingSince)}` : "—"}
            />
            <Stat label="Days held" value={receipt.holdingSince ? `${receipt.atLeast ? "≥ " : ""}${days.toLocaleString("en-US")}` : "—"} />
            <Stat label="Balance" value={`${formatTokens(Math.round(receipt.balance))}`} />
            <Stat label="Of supply" value={`${pct < 0.01 ? "<0.01" : pct.toFixed(2)}%`} />
          </dl>
          <p className="mt-5 font-mono text-xs text-muted">
            {receipt.soldOrSent
              ? "Clock last reset when this wallet sold or sent $DEBT."
              : receipt.holdingSince
                ? receipt.atLeast
                  ? "No sells or sends in the transactions checked. Held at least this long."
                  : "Never sold or sent. Clean receipt."
                : ""}
          </p>
          {receipt.partial ? (
            <p className="mt-2 font-mono text-xs text-signal">
              The Solana feed was busy, so this is the safest date it could vouch for.{" "}
              <button type="button" onClick={() => void router.invalidate()} className="underline">
                Try again
              </button>{" "}
              in a minute for a fuller receipt.
            </p>
          ) : null}
          <p
            className={cn(
              "mt-4 inline-block border px-3 py-2 font-mono text-xs tracking-widest uppercase",
              double ? "border-signal bg-signal-dim text-fg" : "border-line text-muted",
            )}
          >
            {double
              ? `${REWARD_RULES.holderMultiplier}× bounty rewards: eligible`
              : `${REWARD_RULES.holderMultiplier}× bounty rewards after ${REWARD_RULES.holderMinDays} days`}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            void downloadReceipt(receipt, tier, days, pct).then((ok) => setSaved(ok));
          }}
          className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase"
        >
          {saved ? "Downloaded" : "Download card"}
        </button>
        <a
          href={`https://x.com/intent/post?text=${encodeURIComponent(post)}&url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noreferrer"
          className="bg-signal px-4 py-3 font-mono text-xs tracking-widest text-paper uppercase no-underline"
        >
          Post it on X
        </a>
        <a
          href={`https://solscan.io/account/${receipt.address}#portfolio`}
          target="_blank"
          rel="noreferrer"
          className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline"
        >
          Check on Solscan
        </a>
      </div>
      <p className="mt-3 font-mono text-[11px] text-muted">
        Read {receipt.checkedTxs} transaction{receipt.checkedTxs === 1 ? "" : "s"} · {formatDate(receipt.checkedAt)}
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[rgb(12_12_14/0.9)] px-4 py-3">
      <dt className="font-mono text-[11px] tracking-widest text-muted uppercase">{label}</dt>
      <dd className="mt-1 font-serif text-xl text-fg">{value}</dd>
    </div>
  );
}

/** A 1200×675 PNG of the receipt for posting. */
async function downloadReceipt(r: Extract<HolderReceipt, { ok: true }>, tier: Tier | null, days: number, pct: number) {
  try {
    await Promise.all([
      document.fonts.load('120px "Archivo Black"'),
      document.fonts.load('28px "JetBrains Mono"'),
      document.fonts.load('30px "Inter"'),
    ]);
  } catch {
    /* fall back to system fonts */
  }
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 675;
  const ctx = c.getContext("2d");
  if (!ctx) return false;

  const bg = ctx.createLinearGradient(0, 0, 1200, 675);
  bg.addColorStop(0, "#2a0b0d");
  bg.addColorStop(0.55, "#0c0c0e");
  bg.addColorStop(1, "#0a0a0b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 675);

  // Faint rain columns for texture.
  ctx.font = '16px "JetBrains Mono", monospace';
  for (let x = 0; x < 1200; x += 22) {
    const len = 4 + Math.floor(Math.random() * 14);
    const start = Math.random() * 675;
    for (let k = 0; k < len; k++) {
      ctx.fillStyle = `rgba(255,59,59,${0.03 + (k / len) * 0.07})`;
      ctx.fillText("DEBT$0123456789"[Math.floor(Math.random() * 15)], x, start + k * 18);
    }
  }

  ctx.strokeStyle = "#ff3b3b";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 1152, 627);

  // The slashed eye.
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(1050, 150, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1006, 194);
  ctx.lineTo(1094, 106);
  ctx.stroke();

  ctx.fillStyle = "#ff3b3b";
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText("$DEBT HOLDER RECEIPT", 72, 104);

  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(255,59,59,0.55)";
  ctx.shadowBlur = 28;
  ctx.font = '120px "Archivo Black", sans-serif';
  ctx.fillText((tier?.name ?? "No tier yet").toUpperCase(), 66, 250, 900);
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#a7a7ad";
  ctx.font = '30px "Inter", sans-serif';
  ctx.fillText(tier?.line ?? `Tiers start at ${formatTokens(MIN_BALANCE)} $DEBT.`, 72, 312, 1000);

  const cells: Array<[string, string]> = [
    ["HOLDING SINCE", r.holdingSince ? formatDate(r.holdingSince) : "—"],
    ["DAYS HELD", r.holdingSince ? `${r.atLeast ? "≥ " : ""}${days.toLocaleString("en-US")}` : "—"],
    ["BALANCE", formatTokens(Math.round(r.balance))],
    ["OF SUPPLY", `${pct < 0.01 ? "<0.01" : pct.toFixed(2)}%`],
  ];
  cells.forEach(([label, value], i) => {
    const x = 72 + i * 266;
    ctx.fillStyle = "#ff3b3b";
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(label, x, 420);
    ctx.fillStyle = "#ffffff";
    ctx.font = '36px "Archivo Black", sans-serif';
    ctx.fillText(value, x, 466, 240);
  });

  ctx.fillStyle = "#a7a7ad";
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(`${shortAddr(r.address)} · ${r.soldOrSent ? "clock reset on last sell" : "never sold"}`, 72, 552);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("DON'T EVER BELIEVE THEM", 72, 604);
  ctx.fillStyle = "#ff3b3b";
  ctx.textAlign = "right";
  ctx.fillText("debtculture.xyz/holders", 1128, 604);

  return await new Promise<boolean>((resolve) => {
    c.toBlob((blob) => {
      if (!blob) return resolve(false);
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `debt-receipt-${shortMint(r.address).replace("…", "-")}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
      resolve(true);
    }, "image/png");
  });
}

/* ----------------------------------------------------------------- tiers */

function TiersSection() {
  return (
    <section>
      <SectionTitle kicker="Tiers" title="Time held, not bag size" />
      <p className="mt-3 max-w-2xl text-muted">
        Tiers go by how long a wallet has held without selling, not how much it holds. A bigger bag doesn't buy a
        better tier; only time does. Minimum {formatTokens(MIN_BALANCE)} $DEBT to count.
      </p>
      <ol className="mt-6 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
        {TIERS.map((tier, i) => (
          <li key={tier.id} className="bg-bg p-5">
            <p className="font-mono text-[11px] tracking-widest text-signal">{String(i + 1).padStart(2, "0")}</p>
            <p className="mt-2 font-serif text-2xl uppercase">{tier.name}</p>
            <p className="mt-1 text-sm text-muted">{tier.line}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* -------------------------------------------------------------- bounties */

function BountiesSection() {
  const m = REWARD_RULES.holderMultiplier;
  const pool = poolStatus();
  const pct = (pool.left / pool.cap) * 100;
  return (
    <section id="bounties" className="scroll-mt-28">
      <SectionTitle kicker="Bounties" title={`Holders earn ${m}×`} />
      <p className="mt-3 max-w-2xl text-muted">
        Anyone can enter. Holders with a {REWARD_RULES.holderMinDays}-day receipt earn {m}× the base reward. Every
        reward is paid in $DEBT and locked, so winners become holders, not sellers. Amounts are small on purpose:
        one fixed pool a month, so the rewards last.
      </p>
      <div className="mt-6 border border-line bg-surface p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] tracking-widest text-signal uppercase">This month's pool</p>
            <p className="mt-1 font-serif text-3xl">
              {formatTokens(pool.left)} <span className="text-lg text-muted">of {formatTokens(pool.cap)} left</span>
            </p>
          </div>
          <p className="max-w-xs font-mono text-[11px] text-muted">
            Refills on the 1st. When it runs out, bounties close until then.
          </p>
        </div>
        <div className="mt-4 h-2 overflow-hidden bg-bg" role="meter" aria-valuemin={0} aria-valuemax={pool.cap} aria-valuenow={pool.left}>
          <div className="h-full bg-signal shadow-[0_0_12px_#ff3b3b]" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {BOUNTIES.filter((b) => b.open).map((b) => (
          <article key={b.id} className="flex flex-col border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-serif text-2xl uppercase">{b.title}</h3>
              <span className="shrink-0 font-mono text-[11px] tracking-widest text-muted uppercase">{b.cadence}</span>
            </div>
            <p className="mt-3 flex-1 text-sm text-muted">
              <WithHandles text={b.what} />
            </p>
            <div className="mt-5 grid grid-cols-2 gap-px bg-line">
              <div className="bg-bg px-3 py-2">
                <p className="font-mono text-[10px] tracking-widest text-muted uppercase">Base</p>
                <p className="font-serif text-lg">{formatTokens(b.reward)}</p>
              </div>
              <div className="bg-signal-dim px-3 py-2">
                <p className="font-mono text-[10px] tracking-widest text-signal uppercase">Holder {m}×</p>
                <p className="font-serif text-lg">{formatTokens(b.reward * m)}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- rules */

function RulesSection() {
  const r = REWARD_RULES;
  const rows = [
    ["Paid in", "$DEBT from the founder's own holdings. Never bought or sold on the market to pay you."],
    ["Locked", `${r.lockDays} days fully locked on Streamflow, then released a little each day over ${r.releaseDays} days.`],
    ["Why locked", "A reward you can sell the same day becomes a sell wall the whole community pays for. A locked reward makes you a holder."],
    [
      "Monthly pool",
      `${formatTokens(r.monthlyCap)} $DEBT a month across all bounties, about ${((r.monthlyCap / TOTAL_SUPPLY) * 100).toFixed(2)}% of supply. When it's used up, bounties close until the 1st.`,
    ],
    ["How to claim", "Post your entry on X, tag @DebtCulture, and reply with your wallet. Winners are named on the Wednesday Space."],
    ["Public", "Every payout goes in the ledger below with a link to its lock. Anyone can check it."],
  ];
  return (
    <section>
      <SectionTitle kicker="Rules" title="How rewards work" />
      <dl className="mt-6 divide-y divide-line border border-line bg-surface">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-5 py-4 md:grid-cols-[12rem_1fr]">
            <dt className="font-mono text-xs tracking-widest text-signal uppercase">{k}</dt>
            <dd className="text-muted">
              <WithHandles text={v} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------------------------------------------------------------- ledger */

function LedgerSection() {
  return (
    <section>
      <SectionTitle kicker="Open books" title="Rewards ledger" />
      {REWARDS_WALLET.address ? (
        <p className="mt-4 text-muted">
          Every reward is sent from{" "}
          <a
            href={`https://solscan.io/account/${REWARDS_WALLET.address}`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold"
          >
            {REWARDS_WALLET.name}
          </a>
          . Open it to check every payout against this list.
        </p>
      ) : null}
      {LEDGER.length === 0 ? (
        <p className="mt-4 border border-dashed border-line bg-surface px-5 py-6 text-muted">
          No rewards paid yet. The first ones land here, each with the wallet, the amount and the link to its lock.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface font-mono text-[11px] tracking-widest text-muted uppercase">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Wallet</th>
                <th className="px-4 py-3">Bounty</th>
                <th className="px-4 py-3 text-right">$DEBT</th>
                <th className="px-4 py-3">Lock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {LEDGER.map((p) => (
                <tr key={`${p.date}-${p.to}-${p.bounty}`} className="bg-bg">
                  <td className="px-4 py-3 font-mono text-xs">{p.date}</td>
                  <td className="px-4 py-3 font-mono text-xs">{shortAddr(p.to)}</td>
                  <td className="px-4 py-3">{p.bounty}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatTokens(p.amount)}</td>
                  <td className="px-4 py-3">
                    <a href={p.lock} target="_blank" rel="noreferrer" className="text-signal">
                      Streamflow
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------- get some */

function GetSection() {
  return (
    <section className="border border-line bg-surface p-6 md:p-8">
      <SectionTitle kicker="Start your clock" title="Getting $DEBT" />
      <p className="mt-3 max-w-2xl text-muted">
        The receipt clock starts the day a wallet first holds $DEBT. Other tokens use the $DEBT ticker. Check the
        contract before you swap: this is the only one that's ours.
      </p>
      <ContractChip full className="mt-4 w-full max-w-2xl py-3 text-sm" />
      <div className="mt-4 flex flex-wrap gap-2">
        <BuyButton label="Buy on Jupiter" className="px-4 py-3" />
        <a
          href={`https://raydium.io/swap/?inputMint=sol&outputMint=${MINT}`}
          target="_blank"
          rel="noreferrer"
          className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline"
        >
          Raydium
        </a>
        <Link to="/desk" className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline">
          Reality check first
        </Link>
      </div>
      <p className="mt-4 font-mono text-[11px] text-muted">Not financial advice. Small pool: check the price impact before you trade.</p>
    </section>
  );
}

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="font-mono text-xs tracking-stamp text-signal uppercase">{kicker}</p>
      <h2 className="mt-2 font-serif text-3xl uppercase md:text-4xl">{title}</h2>
    </div>
  );
}
