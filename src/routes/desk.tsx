import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { usePulse } from "@/components/token-strip";
import { drawVariants, finishPost, themes, type ThemeId } from "@/data/posts";
import { categories, inlineUrl, randomMedia, type MediaCategory } from "@/data/media";
import { formatTokens, formatUsd, MINT, TOTAL_SUPPLY } from "@/lib/format";
import { MIN_BALANCE } from "@/data/rewards";
import { readDebtBalance } from "@/lib/hq.functions";
import { shareMeta } from "@/lib/share";
import { useHq } from "@/lib/hq-store";
import { cn } from "@/lib/cn";

const DESCRIPTION =
  "Write a DEBT post in your own words, and see what a buy or a sale would really do in the pool today.";

export const Route = createFileRoute("/desk")({
  component: DeskPage,
  head: () => ({
    meta: [
      { title: "Desk — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "Desk — DEBT", description: DESCRIPTION, path: "/desk" }),
    ],
  }),
});

const RUGCHECK = `https://rugcheck.xyz/tokens/${MINT}`;

function DeskPage() {
  const [held, setHeld] = useState<number | null>(null);
  const [mentionBalance, setMentionBalance] = useState(false);

  return (
    <div className="space-y-16">
      <PageHeader
        kicker="Desk"
        title="Make the thing. Don't worship the number."
        lede="Write a post. Check what a buy or a sale would really do. Neither one is a promise."
      />
      <PostStudio held={held} mentionBalance={mentionBalance} onMention={setMentionBalance} />
      <RealityCheck held={held} onHeld={setHeld} />
    </div>
  );
}

function PostStudio({
  held,
  mentionBalance,
  onMention,
}: {
  held: number | null;
  mentionBalance: boolean;
  onMention: (next: boolean) => void;
}) {
  const [theme, setTheme] = useState<ThemeId>("culture");
  const [withCa, setWithCa] = useState(false);
  const [withMedia, setWithMedia] = useState(false);
  const [mediaKind, setMediaKind] = useState<"all" | MediaCategory>("all");
  const [mediaPick, setMediaPick] = useState<ReturnType<typeof randomMedia>>(null);
  const [variants, setVariants] = useState<string[]>([]);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [cardState, setCardState] = useState<"idle" | "saved" | "failed">("idle");
  const [cardPreview, setCardPreview] = useState<string | null>(null);
  const queues = useRef<Partial<Record<ThemeId, string[]>>>({});
  const [draft, setDraft] = useState("");
  const noteDraft = useHq((s) => s.noteDraft);
  const text = useMemo(
    () =>
      finishPost(
        variants,
        withCa,
        held,
        mentionBalance,
        withMedia && mediaPick
          ? `${mediaPick.title}\n${window.location.origin}/arsenal/${mediaPick.slug}`
          : null,
      ),
    [variants, withCa, held, mentionBalance, withMedia, mediaPick],
  );

  // A fresh draw or toggle replaces the draft; typing edits it in place.
  useEffect(() => {
    setDraft(text);
  }, [text]);

  function roll(nextTheme: ThemeId) {
    const drawn = drawVariants(nextTheme, queues.current[nextTheme] ?? []);
    queues.current[nextTheme] = drawn.queue;
    setVariants(drawn.variants);
    if (withMedia) setMediaPick(randomMedia(mediaKind));
    setCopyState("idle");
    setCardState("idle");
  }

  useEffect(() => {
    roll(theme);
    // The deck for a theme should advance only when the theme changes or Another is clicked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  async function copy() {
    const ok = await copyText(draft);
    setCopyState(ok ? "copied" : "failed");
    if (ok) noteDraft();
  }

  function saveCard() {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCardState("failed");
      return;
    }
    ctx.fillStyle = "#090a0c";
    ctx.fillRect(0, 0, 1200, 675);
    ctx.strokeStyle = "#e23b2f";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(1040, 140, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(990, 190);
    ctx.lineTo(1090, 90);
    ctx.stroke();
    ctx.fillStyle = "#e23b2f";
    ctx.font = "500 18px ui-monospace, monospace";
    ctx.fillText("DEBT CULTURE", 72, 90);
    ctx.fillStyle = "#efeae2";
    ctx.font = "500 48px Georgia, serif";
    wrapText(ctx, draft.replace(/\n+/g, " ").slice(0, 220), 72, 190, 820, 58);
    ctx.fillStyle = "#9a948a";
    ctx.font = "400 20px ui-monospace, monospace";
    ctx.fillText("DON'T EVER BELIEVE THEM", 72, 610);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCardState("failed");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "debt-card.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setCardState("saved");
      setCardPreview(canvas.toDataURL("image/png"));
      noteDraft();
    }, "image/png");
  }

  return (
    <section className="grid gap-6 md:grid-cols-[16rem_1fr]">
      <div>
        <h2 className="font-serif text-3xl">Post studio</h2>
        <p className="mt-2 text-sm text-muted">Pick a temperature. Another draws a new shuffle, not the next item in a fixed list.</p>
        <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="Post theme">
          {themes.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={theme === item.id}
              onClick={() => setTheme(item.id)}
              className={cn(
                "border px-3 py-2 text-left",
                theme === item.id ? "border-signal bg-surface" : "border-line",
              )}
            >
              <span className="block font-mono text-xs tracking-widest uppercase">{item.label}</span>
              <span className="text-sm text-muted">{item.hint}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="border border-line bg-surface p-5">
        <label className="block">
          <span className="sr-only">Your post</span>
          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setCopyState("idle");
              setCardState("idle");
            }}
            rows={7}
            className="min-h-48 w-full resize-y border border-line bg-bg p-3 font-sans text-base leading-relaxed text-fg outline-none focus:border-signal"
          />
        </label>
        <p className="mt-1 font-mono text-[11px] tracking-wide text-muted">
          Edit it. Your words post better than ours. {draft.length} characters.
        </p>
        {withMedia && mediaPick ? (
          <figure className="mt-4 border border-line bg-bg">
            {mediaPick.category === "video" ? (
              <video
                key={mediaPick.slug}
                controls
                playsInline
                poster={mediaPick.src}
                src={inlineUrl(mediaPick)}
                className="max-h-80 w-full object-contain"
              />
            ) : (
              <img src={mediaPick.src} alt={mediaPick.title} className="max-h-80 w-full object-contain" />
            )}
            <figcaption className="px-3 py-2 font-mono text-xs text-muted">{mediaPick.title}</figcaption>
          </figure>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => roll(theme)} className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase">
            Another
          </button>
          <button type="button" onClick={() => void copy()} className="bg-signal px-4 py-3 font-mono text-xs tracking-widest text-paper uppercase">
            {copyState === "copied" ? "Copied" : "Copy"}
          </button>
          <button type="button" onClick={saveCard} className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase">
            {cardState === "saved" ? "Downloaded" : "Download card"}
          </button>
          <a
            className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline"
            href={`https://x.com/intent/tweet?text=${encodeURIComponent(draft)}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => noteDraft()}
          >
            Post to X
          </a>
          <label className="flex items-center gap-2 px-2 font-mono text-xs tracking-wide text-muted">
            <input type="checkbox" checked={withCa} onChange={(e) => setWithCa(e.target.checked)} />
            Include contract
          </label>
          <label className="flex items-center gap-2 px-2 font-mono text-xs tracking-wide text-muted">
            <input
              type="checkbox"
              checked={withMedia}
              onChange={(e) => {
                const on = e.target.checked;
                setWithMedia(on);
                setMediaPick(on ? randomMedia(mediaKind) : null);
              }}
            />
            Include media
          </label>
          {withMedia ? (
            <label className="flex items-center gap-2 px-2 font-mono text-xs tracking-wide text-muted">
              <span className="uppercase">From</span>
              <select
                value={mediaKind}
                onChange={(e) => {
                  const kind = e.target.value as "all" | MediaCategory;
                  setMediaKind(kind);
                  setMediaPick(randomMedia(kind));
                }}
                className="border border-line bg-bg px-2 py-2 text-fg"
              >
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id === "all" ? "Any" : item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {held != null ? (
            <label className="flex items-center gap-2 px-2 font-mono text-xs tracking-wide text-muted">
              <input
                type="checkbox"
                checked={mentionBalance}
                onChange={(e) => onMention(e.target.checked)}
              />
              Mention balance
            </label>
          ) : null}
        </div>
        <p className="mt-4 text-sm text-muted">
          X will not attach a file from here. Download it and add it yourself. A link does not carry the picture.
        </p>
        <p className="mt-2 text-sm text-muted" role="status">
          {copyState === "copied"
            ? "Copied."
            : copyState === "failed"
              ? "Couldn't copy. Select the draft and copy it yourself."
              : null}
          {cardState === "saved" ? " Card downloaded." : null}
          {cardState === "failed" ? " The card did not export." : null}
        </p>
        {cardPreview ? (
          <img src={cardPreview} alt="The card that was downloaded" className="mt-4 w-full border border-line" />
        ) : null}
      </div>
    </section>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  max: number,
  line: number,
) {
  const words = text.split(" ");
  let row = "";
  let yy = y;
  for (const word of words) {
    const test = row ? `${row} ${word}` : word;
    if (ctx.measureText(test).width > max) {
      ctx.fillText(row, x, yy);
      row = word;
      yy += line;
      if (yy > 540) break;
    } else {
      row = test;
    }
  }
  if (yy <= 540) ctx.fillText(row, x, yy);
}

/** Raydium's standard pool fee, taken from the amount sold. */
const POOL_FEE = 0.0025;

/**
 * What a constant-product pool pays for `tokens` right now. Ignores other
 * traders and routing, so a real sale can only do the same or worse.
 */
function sellQuote(tokens: number, poolTokens: number, poolQuote: number) {
  const dx = tokens * (1 - POOL_FEE);
  const out = (poolQuote * dx) / (poolTokens + dx);
  const before = poolQuote / poolTokens;
  const after = (poolQuote - out) / (poolTokens + tokens);
  return { out, impact: 1 - after / before };
}

function formatPct(n: number) {
  if (n < 0.001) return "under 0.1%";
  return `${(n * 100).toFixed(n < 0.1 ? 1 : 0)}%`;
}

/**
 * What a constant-product pool hands over for `spend` of the quote token right
 * now, and how far that moves the price. Same caveats as a sale.
 */
function buyQuote(spend: number, poolTokens: number, poolQuote: number) {
  const dx = spend * (1 - POOL_FEE);
  const out = (poolTokens * dx) / (poolQuote + dx);
  const before = poolQuote / poolTokens;
  const after = (poolQuote + spend) / (poolTokens - out);
  return { out, impact: after / before - 1 };
}

const SPEND_PRESETS = [50, 100, 500, 1000];

function RealityCheck({ held, onHeld }: { held: number | null; onHeld: (n: number | null) => void }) {
  const pulse = usePulse();
  const [side, setSide] = useState<"sell" | "buy">("sell");
  const [amount, setAmount] = useState("");
  const [wallet, setWallet] = useState("");
  const [walletNote, setWalletNote] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [spend, setSpend] = useState("");
  const [unit, setUnit] = useState<"usd" | "quote">("usd");

  const tokens = Number(amount.replace(/,/g, ""));
  const hasAmount = amount.trim() !== "" && Number.isFinite(tokens) && tokens > 0;
  const price = pulse?.priceUsd ?? null;
  const poolTokens = pulse?.poolTokens ?? null;
  const poolQuote = pulse?.poolQuote ?? null;
  const quoteUsd = pulse?.quoteUsd ?? null;
  const quote = pulse?.quoteSymbol ?? "SOL";
  const pool = poolTokens && poolQuote && poolTokens > 0 && poolQuote > 0 ? { poolTokens, poolQuote } : null;

  const paper = hasAmount && price ? tokens * price : null;
  const sale = hasAmount && pool ? sellQuote(tokens, pool.poolTokens, pool.poolQuote) : null;
  const saleUsd = sale && quoteUsd ? sale.out * quoteUsd : null;

  const spent = Number(spend.replace(/[$,\s]/g, ""));
  const hasSpend = spend.trim() !== "" && Number.isFinite(spent) && spent > 0;
  const spendQuote = !hasSpend ? null : unit === "quote" ? spent : quoteUsd ? spent / quoteUsd : null;
  const spendUsd = !hasSpend ? null : unit === "usd" ? spent : quoteUsd ? spent * quoteUsd : null;
  const buy = spendQuote && pool ? buyQuote(spendQuote, pool.poolTokens, pool.poolQuote) : null;
  const cap = pulse?.marketCap ?? null;
  const capAfter = buy && cap ? cap * (1 + buy.impact) : null;
  const atChart = spendUsd && price ? spendUsd / price : null;
  async function readWallet() {
    setReading(true);
    setWalletNote(null);
    try {
      const read = await readDebtBalance({ data: { address: wallet.trim() } });
      if (!read.ok || read.balance == null) {
        onHeld(null);
        setWalletNote("Balance feed did not answer. Nothing was signed.");
        return;
      }
      onHeld(read.balance);
      setAmount(String(read.balance));
      setWalletNote(`Read ${formatTokens(read.balance)} $DEBT. Nothing was signed.`);
    } catch {
      onHeld(null);
      setWalletNote("That address was rejected, or the feed failed. Nothing was signed.");
    } finally {
      setReading(false);
    }
  }

  return (
    <section className="border border-line">
      <div className="border-b border-line p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-3xl">Reality check</h2>
          <div className="flex font-mono text-[11px] tracking-widest uppercase" role="tablist">
            {(
              [
                ["sell", "If you sold"],
                ["buy", "If you bought"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={side === id}
                onClick={() => setSide(id)}
                className={cn(
                  "border px-3 py-2 transition-colors",
                  side === id ? "border-signal bg-signal-dim text-fg" : "border-line text-muted hover:text-fg",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 max-w-2xl text-muted">
          {side === "sell"
            ? "Type a balance, or paste a wallet and let the public balance fill it in. You get two numbers: what the chart says it is worth, and what the pool would actually pay if you sold it all right now. The gap between them is the part nobody posts."
            : "Type what you would spend. You get what the pool would hand you right now, and how far that one buy moves the price and the market cap. A small pool moves a lot on one trade: up when someone buys, down when someone sells."}
        </p>
      </div>
      {side === "sell" ? (
        <div className="grid gap-6 p-5 md:grid-cols-2">
          <div>
            <label className="block">
              <span className="font-mono text-xs tracking-widest text-muted uppercase">Token amount</span>
              <input
                inputMode="decimal"
                value={amount}
                placeholder="1000000"
                onChange={(e) => setAmount(e.target.value)}
                className="mt-2 w-full border border-line bg-bg px-3 py-3 font-serif text-2xl text-fg outline-none"
              />
            </label>
            <label className="mt-4 block">
              <span className="font-mono text-xs tracking-widest text-muted uppercase">Paste a wallet</span>
              <input
                value={wallet}
                onChange={(e) => setWallet(e.target.value)}
                placeholder="Optional. Reads a public balance."
                spellCheck={false}
                autoCapitalize="off"
                className="mt-2 w-full border border-line bg-bg px-3 py-2 font-mono text-xs text-fg outline-none"
              />
            </label>
            <button
              type="button"
              disabled={reading || wallet.trim().length < 32}
              onClick={() => void readWallet()}
              className="mt-2 border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase disabled:opacity-40"
            >
              {reading ? "Reading" : "Use this balance"}
            </button>
            {walletNote ? <p className="mt-2 text-sm text-muted">{walletNote}</p> : null}
            {held != null ? (
              <p className="mt-2 font-mono text-xs text-muted">Using {formatTokens(held)} from the pasted wallet.</p>
            ) : null}
          </div>
          <div className="grid gap-px self-start bg-line">
            <div className="bg-bg p-4">
              <p className="font-mono text-xs tracking-widest text-muted uppercase">Chart value</p>
              <p className="mt-1 font-serif text-4xl">{paper == null ? "—" : formatUsd(paper)}</p>
              <p className="mt-1 text-sm text-muted">Balance × today's price. Assumes endless buyers at that price.</p>
            </div>
            <div className="bg-surface p-4">
              <p className="font-mono text-xs tracking-widest text-signal uppercase">If you sold it all now</p>
              <p className="mt-1 font-serif text-4xl">{saleUsd == null ? "—" : formatUsd(saleUsd)}</p>
              <p className="mt-1 text-sm text-muted">
                {sale
                  ? `About ${sale.out.toLocaleString("en-US", { maximumFractionDigits: 3 })} ${quote} from the pool, after its 0.25% fee. The price would drop about ${formatPct(sale.impact)}.`
                  : hasAmount
                    ? "Waiting on the pool's numbers."
                    : "Enter a balance."}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 p-5 md:grid-cols-2">
          <div>
            <div className="flex items-end justify-between gap-3">
              <span className="font-mono text-xs tracking-widest text-muted uppercase">You spend</span>
              <div className="flex font-mono text-[11px] tracking-widest uppercase">
                {(
                  [
                    ["usd", "USD"],
                    ["quote", quote],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setUnit(id)}
                    aria-pressed={unit === id}
                    className={cn(
                      "border px-2.5 py-1",
                      unit === id ? "border-signal text-fg" : "border-line text-muted hover:text-fg",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <label className="mt-2 flex items-center border border-line bg-bg px-3 focus-within:border-signal/70">
              <span className="font-serif text-2xl text-muted">{unit === "usd" ? "$" : ""}</span>
              <input
                inputMode="decimal"
                value={spend}
                placeholder={unit === "usd" ? "100" : "1"}
                onChange={(e) => setSpend(e.target.value)}
                aria-label={unit === "usd" ? "Amount to spend in US dollars" : `Amount to spend in ${quote}`}
                className="w-full min-w-0 bg-transparent px-1 py-3 font-serif text-2xl text-fg outline-none"
              />
              {unit === "quote" ? <span className="font-mono text-xs text-muted">{quote}</span> : null}
            </label>
            {unit === "usd" ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {SPEND_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSpend(String(n))}
                    className="border border-line px-3 py-1.5 font-mono text-xs text-muted hover:border-signal/60 hover:text-fg"
                  >
                    ${n.toLocaleString("en-US")}
                  </button>
                ))}
              </div>
            ) : null}
            <p className="mt-3 text-sm text-muted">
              {spendQuote && spendUsd
                ? unit === "usd"
                  ? `About ${spendQuote.toLocaleString("en-US", { maximumFractionDigits: 3 })} ${quote} at today's rate.`
                  : `About ${formatUsd(spendUsd)} at today's rate.`
                : "Uses the pool's own SOL price."}
            </p>
          </div>
          <div className="grid gap-px self-start bg-line">
            <div className="bg-bg p-4">
              <p className="font-mono text-xs tracking-widest text-muted uppercase">You would get about</p>
              <p className="mt-1 font-serif text-4xl">
                {buy ? `${formatTokens(Math.floor(buy.out))}` : "—"}
                {buy ? <span className="ml-2 font-mono text-sm text-muted">$DEBT</span> : null}
              </p>
              <p className="mt-1 text-sm text-muted">
                {buy ? (
                  <>
                    {`${((buy.out / TOTAL_SUPPLY) * 100).toFixed(buy.out / TOTAL_SUPPLY < 0.001 ? 3 : 2)}% of the supply, after the pool's 0.25% fee.`}
                    {atChart ? ` At the chart price it would be ${formatTokens(Math.floor(atChart))}: your own buy raises the price as it fills.` : ""}
                    {buy.out >= MIN_BALANCE ? (
                      <>
                        {" "}
                        Enough for the{" "}
                        <Link to="/holders" hash="bounties">
                          holder program
                        </Link>{" "}
                        ({formatTokens(MIN_BALANCE)} minimum).
                      </>
                    ) : null}
                  </>
                ) : hasSpend ? (
                  "Waiting on the pool's numbers."
                ) : (
                  "Enter an amount."
                )}
              </p>
            </div>
            <div className="bg-surface p-4">
              <p className="font-mono text-xs tracking-widest text-signal uppercase">Price and market cap</p>
              <p className="mt-1 font-serif text-4xl">{buy ? `+${formatPct(buy.impact)}` : "—"}</p>
              <p className="mt-1 text-sm text-muted">
                {buy && cap && capAfter
                  ? `${pulse?.capLabel ?? "Market cap"} from ${formatUsd(cap, 0)} to about ${formatUsd(capAfter, 0)}, until the next sell. Everyone already holding moves with it.`
                  : buy
                    ? `The price would rise about ${formatPct(buy.impact)}.`
                    : "How far one buy moves the price."}
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="border-t border-line bg-surface px-5 py-4">
        <p className="max-w-3xl text-sm text-muted">
          {pool
            ? `The pool holds about ${formatTokens(pool.poolTokens)} $DEBT and ${pool.poolQuote.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${quote}. `
            : ""}
          This is constant-product arithmetic on today's pool. Other trades, slippage settings and routing change what a
          real trade gets. Not a forecast, and not advice.
        </p>
        <p className="mt-2 font-mono text-xs text-muted">
          {pulse?.note ?? "Market feed loading."}
          {pulse?.pairUrl ? (
            <>
              {" "}
              <a className="text-fg" href={pulse.pairUrl} target="_blank" rel="noreferrer">
                Open the pair
              </a>
            </>
          ) : null}
        </p>
      </div>
      <div className="border-t border-line px-5 pt-4 font-mono text-[11px] tracking-widest text-muted uppercase">
        Check it yourself · tap a card
      </div>
      <div className="grid gap-3 p-5 pt-3 md:grid-cols-3">
        <a href={RUGCHECK} target="_blank" rel="noreferrer" className="tile-link border border-line bg-bg p-5 no-underline">
          <CheckTile label="RugCheck" text="Open their page and read it." action="Open RugCheck" external />
        </a>
        <Link to="/record/$slug" params={{ slug: "burn" }} className="tile-link border border-line bg-bg p-5 no-underline">
          <CheckTile label="Burns" text="November 18, 2024: 32,315,093 tokens burned." action="See the burn" />
        </Link>
        <Link to="/record/$slug" params={{ slug: "lock" }} className="tile-link border border-line bg-bg p-5 no-underline">
          <CheckTile label="Project wallet" text="The 2025 lock opened. Where the tokens sit now." action="See the wallet" />
        </Link>
      </div>
    </section>
  );
}

function CheckTile({ label, text, action, external }: { label: string; text: string; action: string; external?: boolean }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-xs tracking-widest text-signal uppercase">{label}</p>
        <ArrowUpRight aria-hidden="true" className="tile-arrow size-5 text-signal" />
      </div>
      <p className="mt-2 text-sm text-muted">{text}</p>
      <p className="mt-4 font-mono text-[11px] tracking-widest text-fg uppercase">
        {action} {external ? "↗" : "→"}
      </p>
    </>
  );
}
