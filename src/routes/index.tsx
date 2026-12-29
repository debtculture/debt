import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { media } from "@/data/media";
import { formatEta, formatWhen, isLive, mainRoom, upcomingRituals } from "@/data/schedule";
import { shareMeta } from "@/lib/share";

const DESCRIPTION =
  "Don't ever believe them. The HQ for Debt Culture: an archive, a weekly room, a desk, and a record. No wallet required.";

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
    href: "/arsenal",
    title: "Arsenal",
    text: "The real files. Open one, copy the link, post it.",
  },
  {
    href: "/week",
    title: "This Week",
    text: `${mainRoom.name}, ${mainRoom.when}. More rooms in 2027, when they are real.`,
  },
  {
    href: "/desk",
    title: "Desk",
    text: "Write a post in your words. See what a sale would really return.",
  },
  {
    href: "/record",
    title: "Record",
    text: "What the project claims, and where to check it.",
  },
] as const;

function Home() {
  const featured = media.filter((item) =>
    ["debt-poster-0", "the-system-is-a-lie-23", "we-are-the-glitch-30", "rebel-signal-20"].includes(
      item.slug,
    ),
  );

  return (
    <div className="space-y-14">
      <section className="border-b border-line pb-10">
        <p className="font-mono text-xs tracking-stamp text-signal uppercase">Debt Culture · HQ</p>
        <h1 className="mt-4 max-w-4xl font-serif text-5xl leading-[0.92] font-medium tracking-tight md:text-7xl">
          Don't ever
          <br />
          believe <Reveal />
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed">
          Debt Culture is the room that kept a sentence. No wallet needed: take a file from the
          Arsenal, attach it to a post on X, or sit in on {mainRoom.name}, {mainRoom.when}.
        </p>
        <p className="mt-3 font-mono text-xs tracking-wide text-muted">$DEBT · Solana · July 21, 2024</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/arsenal"
            className="bg-signal px-4 py-3 font-mono text-xs tracking-widest text-paper uppercase no-underline"
          >
            Open the arsenal
          </Link>
          <Link
            to="/week"
            className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline"
          >
            See this week
          </Link>
        </div>
        <NextUp />
      </section>

      <section>
        <div className="grid gap-px bg-line sm:grid-cols-2">
          {DOORS.map((door) => (
            <Link
              key={door.href}
              to={door.href}
              className="bg-bg p-5 no-underline hover:bg-surface"
            >
              <h3 className="font-serif text-3xl text-fg">{door.title}</h3>
              <p className="mt-2 max-w-sm text-muted">{door.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="font-serif text-3xl">From the arsenal</h2>
          <Link to="/arsenal" className="font-mono text-xs tracking-widest text-signal uppercase no-underline">
            Open the stacks
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {featured.map((item) => (
            <Link key={item.slug} to="/arsenal/$slug" params={{ slug: item.slug }} className="group no-underline">
              <img
                src={item.src}
                alt={item.title}
                className="aspect-square w-full border border-line object-cover"
              />
              <p className="mt-2 font-mono text-xs tracking-wide text-muted group-hover:text-fg">
                {item.title}
              </p>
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
  if (!now) return null;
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
