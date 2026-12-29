import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { LOGO } from "@/components/shell";
import { media } from "@/data/media";
import { REWARD_RULES } from "@/data/rewards";
import { formatEta, formatWhen, isLive, mainRoom, upcomingRituals } from "@/data/schedule";
import { tokenAge } from "@/lib/format";
import { shareMeta } from "@/lib/share";

const DESCRIPTION =
  "Don't ever believe them. The HQ for Debt Culture: an archive, a weekly room, holder receipts, and a record. No wallet required.";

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
  { href: "/arsenal", title: "Arsenal", text: "The real files. Open one, copy the link, post it." },
  {
    href: "/holders",
    title: "Holders",
    text: `Your receipt and tier. Holders earn ${REWARD_RULES.holderMultiplier}× on every bounty.`,
  },
  { href: "/week", title: "This Week", text: `${mainRoom.name}, ${mainRoom.when}. More rooms in 2027.` },
  { href: "/desk", title: "Desk", text: "Write a post in your words. See what a sale would really return." },
  { href: "/record", title: "Record", text: "What the project claims, and where to check it." },
  { href: "/play", title: "Play", text: "Glyph Rain and the trivia exam. No wallet, no catch." },
] as const;

const FEATURED = ["debt-poster-0", "the-system-is-a-lie-23", "we-are-the-glitch-30", "rebel-signal-20"];

function Home() {
  const featured = media.filter((item) => FEATURED.includes(item.slug));

  return (
    <div className="space-y-20">
      <section className="relative grid items-center gap-10 border-b border-line pb-14 lg:grid-cols-[1.35fr_0.65fr]">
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
            Debt Culture is the room that kept a sentence. No wallet needed: take a file from the Arsenal, attach
            it to a post on X, or sit in on {mainRoom.name}, {mainRoom.when}.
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
          <NextUp />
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
            <p className="font-mono text-xs tracking-stamp text-signal uppercase">The files</p>
            <h2 className="mt-2 font-serif text-3xl uppercase md:text-4xl">From the arsenal</h2>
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

function NextUp() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);
  if (!now) return <p className="mt-8 h-4" />;
  const next = upcomingRituals(now, 1)[0];
  if (!next) return null;
  const hostHref = `https://x.com/${next.host.replace(/^@/, "")}`;
  if (isLive(next, now)) {
    return (
      <p className="mt-8 font-mono text-xs tracking-wide text-fg">
        <span className="live-dot text-signal uppercase">Live now</span> · {next.name} on X Spaces ·{" "}
        <a className="text-signal" href={hostHref}>
          Join via the host, {next.host}
        </a>
      </p>
    );
  }
  return (
    <p className="mt-8 font-mono text-xs tracking-wide text-muted">
      Next Space: {next.name} · host on X:{" "}
      <a className="text-fg no-underline" href={hostHref}>
        {next.host}
      </a>{" "}
      · {formatWhen(next.at)} · in {formatEta(next.at, now)}
    </p>
  );
}
