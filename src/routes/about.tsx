import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { TokenStrip } from "@/components/token-strip";
import { MINT, shortMint, tokenAge } from "@/lib/format";
import { shareMeta } from "@/lib/share";
import { useState } from "react";

const DESCRIPTION = "What Debt Culture is, what it is not, and the token facts worth checking yourself.";

export const Route = createFileRoute("/about")({
  component: AboutPage,
  head: () => ({
    meta: [
      { title: "About — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "About — DEBT", description: DESCRIPTION, path: "/about" }),
    ],
  }),
});

const BUY = `https://raydium.io/swap/?inputMint=So11111111111111111111111111111111111111112&outputMint=${MINT}`;

function AboutPage() {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "blocked">("idle");

  async function copyContract() {
    const ok = await copyText(MINT);
    setCopyState(ok ? "copied" : "blocked");
  }

  return (
    <div className="space-y-12">
      <PageHeader
        kicker="About"
        title="A culture with a contract."
        lede="$DEBT. Don't Ever Believe Them. On Solana since July 21, 2024. This is the headquarters."
      />

      <section className="grid gap-4 md:grid-cols-2">
        <article className="border border-line p-5">
          <h2 className="font-serif text-3xl">What it is</h2>
          <ul className="mt-4 space-y-3 text-muted">
            <li>Don't Ever Believe Them. The sentence came first.</li>
            <li>A weekly room, and the files that room posts.</li>
            <li>Skeptical of the official story, including the ones told about money.</li>
            <li>A record with dates.</li>
          </ul>
        </article>
        <article className="border border-line p-5">
          <h2 className="font-serif text-3xl">What it is not</h2>
          <ul className="mt-4 space-y-3 text-muted">
            <li>Not a price target.</li>
            <li>Not a rank you buy with a bigger bag.</li>
            <li>Not a forum.</li>
            <li>Not a rumor written up as a fact.</li>
          </ul>
        </article>
      </section>

      <section>
        <h2 className="mb-4 font-serif text-3xl">Token, plainly</h2>
        <p className="mb-4 max-w-2xl text-muted">Live when the feed answers. Blank when it does not.</p>
        <TokenStrip />
        <dl className="mt-4 grid gap-px bg-line sm:grid-cols-2">
          <Fact label="Ticker" value="$DEBT" />
          <Fact label="Chain" value="Solana" />
          <Fact label="Age" value={tokenAge()} />
          <div className="bg-bg px-4 py-4">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Mint</dt>
            <dd className="mt-1">
              <button
                type="button"
                title={MINT}
                onClick={() => void copyContract()}
                className="text-left font-mono text-fg"
              >
                {shortMint()}
              </button>
            </dd>
          </div>
          <Fact label="Tax, as stated" value="0% buy / 0% sell" />
          <Fact label="Authorities, as stated" value="Mint renounced · LP burned" />
          <div className="bg-bg px-4 py-4 sm:col-span-2">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Project wallet</dt>
            <dd className="mt-1 text-fg">
              debtculture.sol holds 160,000,000 $DEBT, unlocked, as of December 29, 2026.{" "}
              <Link to="/record/$slug" params={{ slug: "lock" }} className="text-signal">
                Where it came from, and the link to check it
              </Link>
            </dd>
          </div>
        </dl>
        <p className="mt-3 font-mono text-xs text-muted">
          Tax and authorities are the project's account. Check them on Solscan. Other tokens use the $DEBT
          ticker; this mint is the only one that is ours.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className={
              copyState === "copied"
                ? "bg-signal px-4 py-3 font-mono text-xs tracking-widest text-paper uppercase"
                : "border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase"
            }
            onClick={() => void copyContract()}
          >
            {copyState === "copied" ? "Copied" : "Copy contract"}
          </button>
          <a href={`https://solscan.io/token/${MINT}`} className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline">
            Solscan
          </a>
          <a href={BUY} className="border border-line px-4 py-3 font-mono text-xs tracking-widest text-muted uppercase no-underline">
            Raydium pair
          </a>
        </div>
        <p className="mt-3 min-h-5 font-mono text-xs text-signal" role="status">
          {copyState === "copied"
            ? "Copied."
            : copyState === "blocked"
              ? "Clipboard blocked. The contract is selected below."
              : ""}
        </p>
        {copyState === "blocked" ? (
          <textarea
            readOnly
            value={MINT}
            rows={2}
            ref={(node) => node?.select()}
            className="mt-2 w-full max-w-xl border border-line bg-bg p-3 font-mono text-xs text-fg"
          />
        ) : null}
      </section>

      <section className="border border-line p-5">
        <p className="font-mono text-xs tracking-widest text-muted uppercase">US Debt Clock</p>
        <p className="mt-2 max-w-2xl text-muted">Their clock only runs one way.</p>
        <a
          href="https://www.usdebtclock.org/"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block font-mono text-xs tracking-widest text-signal uppercase no-underline"
        >
          Open the clock
        </a>
      </section>

      <section className="max-w-2xl space-y-4 border-t border-line pt-8 text-muted">
        <h2 className="font-serif text-3xl text-fg">Where the room actually is</h2>
        <p>
          This site is the window. The conversation is still on X, Telegram, and whoever shows up for the Spaces.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className="border border-line px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase no-underline" href="https://x.com/DebtCulture">
            X
          </a>
          <a className="border border-line px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase no-underline" href="https://t.me/debtportal420">
            Telegram
          </a>
          <a className="border border-line px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase no-underline" href="https://discord.gg/qA6Tq8TvG2">
            Discord
          </a>
          <a className="border border-line px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase no-underline" href="https://youtube.com/@DebtCulture">
            YouTube
          </a>
        </div>
        <p className="text-sm">
          Some token listings still show the links from launch day: @DEBTMEME on X, a DEBTMEME Telegram, and
          debtmeme.com. Those were the founder's original accounts, suspended years ago. They are not us. The links
          above are.
        </p>
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-bg px-4 py-4">
      <dt className="font-mono text-xs tracking-widest text-muted uppercase">{label}</dt>
      <dd className="mt-1 text-fg">{value}</dd>
    </div>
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
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
