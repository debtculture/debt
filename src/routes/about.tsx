import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { BuyButton, CHART_URL, ContractChip } from "@/components/get-debt";
import { PageHeader } from "@/components/page-header";
import { TokenStrip } from "@/components/token-strip";
import { MINT, tokenAge } from "@/lib/format";
import { shareMeta } from "@/lib/share";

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

const RAYDIUM = `https://raydium.io/swap/?inputMint=So11111111111111111111111111111111111111112&outputMint=${MINT}`;
const PROJECT_WALLET = "https://solscan.io/account/5aRXLjG3G4dxUu3oVXKQyk9u9b8qfSjLKFwLEbQyWcto#portfolio";

const outline =
  "inline-flex items-center gap-1.5 border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline";

function AboutPage() {
  return (
    <div className="space-y-12">
      <PageHeader
        kicker="About"
        title="A culture with a contract."
        lede="$DEBT. Don't Ever Believe Them. On Solana since July 21, 2024. This is the headquarters."
      />

      <section className="grid gap-4 md:grid-cols-2">
        <article className="border border-line bg-surface p-5">
          <h2 className="font-serif text-3xl uppercase">What it is</h2>
          <ul className="mt-4 space-y-3 text-muted">
            <li>A middle finger to the traditional financial system: a debt slavery system sold to you as normal life.</li>
            <li>
              Don't Ever Believe Them. Question everything you're told to believe that keeps you in the rat race: work,
              borrow, pay it back with interest, repeat.
            </li>
            <li>Skeptical of the official story, especially the ones told about money.</li>
            <li>Built by its holders since July 21, 2024: the memes, the videos, the Spaces, and a record with receipts.</li>
          </ul>
        </article>
        <article className="border border-line bg-surface p-5">
          <h2 className="font-serif text-3xl uppercase">What it is not</h2>
          <ul className="mt-4 space-y-3 text-muted">
            <li>Not a price target.</li>
            <li>Not a rank you buy with a bigger bag.</li>
            <li>Not a rumor written up as a fact.</li>
            <li>Not financial advice.</li>
          </ul>
        </article>
      </section>

      <section>
        <h2 className="mb-4 font-serif text-3xl uppercase">Token, plainly</h2>
        <p className="mb-4 max-w-2xl text-muted">Live when the feed answers. Blank when it does not.</p>
        <TokenStrip />
        <dl className="mt-4 grid gap-px bg-line sm:grid-cols-2">
          <div className="bg-bg px-4 py-4 sm:col-span-2">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Contract address · tap to copy</dt>
            <dd className="mt-2">
              <ContractChip full className="w-full py-3 text-sm" />
            </dd>
          </div>
          <Fact label="Ticker" value="$DEBT" />
          <Fact label="Chain" value="Solana" />
          <Fact label="Age" value={tokenAge()} />
          <Fact label="Tax, as stated" value="0% buy / 0% sell" />
          <Fact label="Authorities, as stated" value="Mint renounced · LP burned" />
          <div className="bg-bg px-4 py-4">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Check it</dt>
            <dd className="mt-1">
              <a href={`https://solscan.io/token/${MINT}`} target="_blank" rel="noreferrer">
                Solscan
              </a>
              {" · "}
              <a href={`https://rugcheck.xyz/tokens/${MINT}`} target="_blank" rel="noreferrer">
                RugCheck
              </a>
            </dd>
          </div>
          <div className="bg-bg px-4 py-4 sm:col-span-2">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Project wallet</dt>
            <dd className="mt-1 text-fg">
              <a href={PROJECT_WALLET} target="_blank" rel="noreferrer" className="font-semibold">
                debtculture.sns
              </a>{" "}
              holds 160,000,000 $DEBT, unlocked, as of December 29, 2026.{" "}
              <Link to="/record/$slug" params={{ slug: "lock" }}>
                Where it came from
              </Link>
            </dd>
          </div>
        </dl>
        <p className="mt-3 font-mono text-xs text-muted">
          Tax and authorities are the project's account. Check them on Solscan. Other tokens use the $DEBT
          ticker; this contract is the only one that is ours.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <BuyButton label="Buy on Jupiter" className="px-5 py-3" />
          <a href={CHART_URL} target="_blank" rel="noreferrer" className={outline}>
            Chart <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
          <a href={RAYDIUM} target="_blank" rel="noreferrer" className={outline}>
            Raydium pair <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        </div>
        <p className="mt-3 font-mono text-[11px] text-muted">
          Not financial advice. Small pool: check the price impact before you trade.{" "}
          <Link to="/desk">See what a buy or a sale would really do</Link>.
        </p>
      </section>

      <section className="border border-line bg-surface p-5">
        <p className="font-mono text-xs tracking-widest text-muted uppercase">US Debt Clock</p>
        <p className="mt-2 max-w-2xl text-muted">Their clock only runs one way.</p>
        <a
          href="https://www.usdebtclock.org/"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block font-mono text-xs tracking-widest text-signal uppercase"
        >
          Open the clock
        </a>
      </section>

      <section className="max-w-2xl space-y-4 border-t border-line pt-8 text-muted">
        <h2 className="font-serif text-3xl text-fg uppercase">Where the room actually is</h2>
        <p>
          This site is the window. The conversation is still on X, Telegram, and whoever shows up for the Spaces.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className={`${outline} text-fg`} href="https://x.com/DebtCulture" target="_blank" rel="noreferrer">
            X
          </a>
          <a className={`${outline} text-fg`} href="https://t.me/debtportal420" target="_blank" rel="noreferrer">
            Telegram
          </a>
          <a className={`${outline} text-fg`} href="https://discord.gg/qA6Tq8TvG2" target="_blank" rel="noreferrer">
            Discord
          </a>
          <a className={`${outline} text-fg`} href="https://youtube.com/@DebtCulture" target="_blank" rel="noreferrer">
            YouTube
          </a>
        </div>
        <p className="text-sm">
          Some token listings still show the links from launch day: @DEBTMEME on X, a DEBTMEME Telegram, and
          debtmeme.com. Those were the project's first accounts. X and Telegram suspended them years ago and the site
          is gone, so none of them are active anymore. Same founder, same project, still running it: the links above
          are where to find us now.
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
