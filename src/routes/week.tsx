import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { shareMeta } from "@/lib/share";
import {
  calendarUrl,
  formatEta,
  formatWhen,
  isLive,
  mainRoom,
  rituals,
  upcomingRituals,
  type Upcoming,
} from "@/data/schedule";

const DESCRIPTION = `${mainRoom.name}, ${mainRoom.when}, on X Spaces. The board only lists a Space that is actually on.`;

export const Route = createFileRoute("/week")({
  component: WeekPage,
  head: () => ({
    meta: [
      { title: "This Week — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "This Week — DEBT", description: DESCRIPTION, path: "/week" }),
    ],
  }),
});

function WeekPage() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);
  const upcoming = now ? upcomingRituals(now, rituals.length) : [];

  return (
    <div className="space-y-12">
      <PageHeader
        kicker="This week"
        title="The room is on a clock."
        lede={`One Space is on the calendar: ${mainRoom.name}, ${mainRoom.when}. More weekly rooms are coming in 2027; they show up here when they are real. Times are Eastern.`}
      />

      <section>
        <h2 className="font-serif text-3xl">On the board</h2>
        {upcoming.length === 0 ? (
          <ol className="mt-4 divide-y divide-line border border-line">
            {rituals.map((item) => (
              <li key={item.id} className="grid gap-2 px-4 py-4 md:grid-cols-[8rem_1fr] md:items-center">
                <p className="font-mono text-xs tracking-widest text-muted uppercase">Weekly</p>
                <div>
                  <p className="font-serif text-2xl">{item.name}</p>
                  <p className="text-sm text-muted">
                    {item.when} · {item.where} · {item.blurb}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <ol className="mt-4 divide-y divide-line border border-line">
            {upcoming.map((item, index) => (
              <Row key={`${item.id}-${item.at.toISOString()}`} item={item} index={index} now={now} />
            ))}
          </ol>
        )}
        <p className="mt-4 text-sm text-muted">
          Want to host a $DEBT space? Message{" "}
          <a className="text-fg" href="https://x.com/DebtCulture">
            @DebtCulture
          </a>
          . More rooms come back on this clock when they return.
        </p>
      </section>
    </div>
  );
}

function hostUrl(host: string) {
  return host.startsWith("@") ? `https://x.com/${host.slice(1)}` : "https://x.com/DebtCulture";
}

function Row({ item, index, now }: { item: Upcoming; index: number; now: Date | null }) {
  const live = now ? isLive(item, now) : false;
  return (
    <li className="grid gap-2 px-4 py-4 md:grid-cols-[8rem_1fr_auto] md:items-center">
      <p className="font-mono text-xs tracking-widest text-signal uppercase">
        {live ? (
          <span className="live-dot">Live now</span>
        ) : (
          <>
            {index === 0 ? "Next" : "Later"}
            {now ? <span className="mt-1 block text-muted">in {formatEta(item.at, now)}</span> : null}
          </>
        )}
      </p>
      <div>
        <p className="font-serif text-2xl">{item.name}</p>
        <p className="text-sm text-muted">
          {item.when} · {item.where} · {item.blurb}
        </p>
      </div>
      <div className="flex flex-col items-start gap-2 md:items-end">
        <p className="font-mono text-xs text-muted">{formatWhen(item.at)}</p>
        <a
          href={hostUrl(item.host)}
          className="font-mono text-xs tracking-widest text-fg uppercase no-underline"
        >
          {live ? `Join on X: ${item.host}` : `Host on X: ${item.host}`}
        </a>
        <a
          href={calendarUrl(
            item.at,
            item.name,
            `${item.host} on X Spaces. Weekly. Follow @DebtCulture for the Space link.`,
            item.durationMinutes,
          )}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs tracking-widest text-signal uppercase no-underline"
        >
          Add to calendar
        </a>
      </div>
    </li>
  );
}
