import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { ContractChip } from "@/components/get-debt";
import { LOGO } from "@/components/shell";
import { SpaceFeature } from "@/components/space";
import { dailyPicks, media } from "@/data/media";
import { currentRecord } from "@/data/record";
import { REWARD_RULES } from "@/data/rewards";
import { mainRoom } from "@/data/schedule";
import { tokenAge } from "@/lib/format";
import { shareMeta } from "@/lib/share";

const DESCRIPTION =
  "Don't Ever Believe Them. Debt Culture is a Solana meme token that questions the debt-based money system: free memes and videos, live Spaces on X, holder rewards, and a record with receipts.";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [
      { title: "DEBT Culture" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "DEBT Culture", description: DESCRIPTION, path: "/" }),
    ],
  }),
});

const DOORS = [
  {
    href: "/holders",
    title: "Holders",
    text: `Paste any wallet to see how long it has held and its tier. Holders earn ${REWARD_RULES.holderMultiplier}× on every bounty.`,
  },
  { href: "/week", title: "This Week", text: `${mainRoom.name}, live on X ${mainRoom.when}. Listen in or take the mic.` },
  { href: "/arsenal", title: "Arsenal", text: `${media.length} memes, posters, GIFs and videos. Free to download and post.` },
  { href: "/desk", title: "Desk", text: "Get a ready-made $DEBT post for X, and see how much $DEBT a buy gets you at today's price." },
  { href: "/record", title: "Record", text: "A proven history of what the project has done, with a receipt for every milestone." },
  { href: "/play", title: "Play", text: "Play Glyph Rain for a spot on the monthly leaderboard, then see if you pass the $DEBT trivia." },
] as const;

function Home() {
  const featured = dailyPicks(4);
  const inMotion = currentRecord();

  return (
    <div className="space-y-20">
      <div className="space-y-8">
      <section className="relative grid items-center gap-10 lg:grid-cols-[1.35fr_0.65fr]">
        <div>
          <p className="flex items-center gap-2 font-mono text-xs tracking-stamp text-signal uppercase">
            <span aria-hidden="true" className="inline-block h-px w-8 bg-signal shadow-[0_0_8px_#ff3b3b]" />
            Debt Culture · HQ
          </p>
          <h1 className="mt-5 font-serif text-[3.25rem] leading-[0.9] tracking-tight uppercase sm:text-7xl lg:text-8xl">
            <span className="glitch text-glow block" data-text="Don't ever">
              Don't ever
            </span>
            <span className="block">
              believe <Reveal />
            </span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-fg/90">
            Debt Culture is a middle finger to a money system that runs on debt. No wallet needed: grab a file
            from the Arsenal and post it on X, or join {mainRoom.name} live, {mainRoom.when}.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/arsenal"
              className="bg-signal px-5 py-3.5 font-mono text-xs tracking-widest text-paper uppercase no-underline"
            >
              Open the arsenal
            </Link>
            <Link
              to="/holders"
              className="border border-line bg-[rgb(10_10_11/0.6)] px-5 py-3.5 font-mono text-xs tracking-widest uppercase no-underline"
            >
              Get your holder receipt
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              to="/about"
              className="group inline-flex items-center gap-2 border border-signal/60 bg-[rgb(40_12_14/0.55)] px-4 py-2 font-mono text-xs tracking-widest text-fg uppercase no-underline"
            >
              Learn about $DEBT
              <ArrowUpRight aria-hidden="true" className="size-3.5 text-signal transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
            <ContractChip />
          </div>
        </div>
        <div className="relative mx-auto hidden w-full max-w-xs lg:block">
          <div aria-hidden="true" className="absolute -inset-6 rounded-full bg-signal/20 blur-3xl" />
          <div className="relative aspect-square rounded-full border border-signal/60 p-3 shadow-[0_0_60px_-10px_rgb(255_59_59/0.7)]">
            <img
              src={LOGO.replace("w_96,h_96", "w_640,h_640")}
              alt="Debt Culture"
              width={320}
              height={320}
              className="size-full rounded-full object-cover"
            />
          </div>
          <p className="mt-5 text-center font-mono text-[11px] tracking-stamp text-muted uppercase">
            $DEBT · Solana · {tokenAge()} old
          </p>
        </div>
      </section>
      <SpaceFeature />
      </div>

      <section className="relative overflow-hidden border border-signal/60 bg-[linear-gradient(120deg,rgb(61_20_22/0.85),rgb(14_14_16/0.92)_60%)] p-6 shadow-[0_0_0_1px_rgb(255_59_59/0.15),0_30px_80px_-40px_rgb(255_59_59/0.7)] md:p-10">
        <div className="scanlines pointer-events-none absolute inset-0" />
        <div className="relative grid gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-end">
          <div>
            <p className="font-mono text-xs tracking-stamp text-signal uppercase">For holders</p>
            <h2 className="glitch mt-3 font-serif text-4xl leading-none uppercase md:text-5xl" data-text="Hold the line.">
              Hold the line.
            </h2>
            <p className="mt-4 max-w-xl text-fg/85">
              Paste a wallet, get a receipt: how long it has held without selling, and its tier, from Genesis to
              New Blood. Holders with a {REWARD_RULES.holderMinDays}-day receipt earn{" "}
              {REWARD_RULES.holderMultiplier}× on every bounty, and every reward is paid locked, so winners hold.
            </p>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <Link
              to="/holders"
              className="bg-signal px-5 py-3.5 text-center font-mono text-xs tracking-widest text-paper uppercase no-underline"
            >
              Get my receipt
            </Link>
            <Link
              to="/holders"
              hash="bounties"
              className="font-mono text-xs tracking-widest text-muted uppercase no-underline hover:text-fg"
            >
              See the bounties →
            </Link>
          </div>
        </div>
      </section>

      {inMotion ? (
        <Link
          to="/record/$slug"
          params={{ slug: inMotion.slug }}
          className="tile-link flex flex-wrap items-center gap-x-6 gap-y-3 border border-line bg-[rgb(12_12_14/0.9)] px-5 py-4 no-underline"
        >
          {inMotion.images?.[0] ? (
            <img src={inMotion.images[0].src} alt="" className="size-16 shrink-0 border border-line object-cover" />
          ) : null}
          <span className="live-dot shrink-0 font-mono text-[11px] tracking-widest text-signal uppercase">In the works</span>
          <span className="font-serif text-2xl text-fg uppercase">{inMotion.title}</span>
          <span className="min-w-0 flex-1 text-sm text-muted">{inMotion.summary}</span>
          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] tracking-widest text-fg uppercase">
            Follow it on the Record <ArrowUpRight aria-hidden="true" className="tile-arrow size-4 text-signal" />
          </span>
        </Link>
      ) : null}

      <section>
        <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {DOORS.map((door, i) => (
            <Link
              key={door.href}
              to={door.href}
              className="group relative bg-[rgb(10_10_11/0.88)] p-6 no-underline transition-colors hover:bg-[rgb(40_12_14/0.9)]"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[11px] tracking-widest text-signal">{String(i + 1).padStart(2, "0")}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-5 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal"
                />
              </div>
              <h3 className="mt-6 font-serif text-3xl text-fg uppercase">{door.title}</h3>
              <p className="mt-2 max-w-sm text-sm text-muted">{door.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-stamp text-signal uppercase">The files · new picks daily</p>
            <h2 className="mt-2 font-serif text-3xl uppercase md:text-4xl">Today's picks</h2>
          </div>
          <Link to="/arsenal" className="font-mono text-xs tracking-widest text-signal uppercase no-underline">
            All {media.length} files →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {featured.map((item) => (
            <Link key={item.slug} to="/arsenal/$slug" params={{ slug: item.slug }} className="group no-underline">
              <div className="overflow-hidden border border-line transition-[border-color,box-shadow] group-hover:border-signal group-hover:shadow-[0_0_30px_-8px_rgb(255_59_59/0.7)]">
                <img
                  src={item.src}
                  alt={item.title}
                  loading="lazy"
                  className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <p className="mt-2 font-mono text-xs tracking-wide text-muted group-hover:text-fg">{item.title}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Reveal() {
  const [open, setOpen] = useState(false);
  return (
    <span
      className={open ? "redact is-open" : "redact"}
      role="button"
      tabIndex={0}
      aria-pressed={open}
      aria-label={open ? "Them. Hide the word." : "Reveal the last word."}
      onClick={() => setOpen((v) => !v)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setOpen((v) => !v);
        }
      }}
    >
      them.
    </span>
  );
}
