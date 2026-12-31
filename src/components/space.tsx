import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, CalendarPlus } from "lucide-react";
import { useEffect, useState } from "react";
import {
  calendarUrl,
  formatEta,
  formatWhen,
  isLive,
  mainRoom,
  upcomingRituals,
  type Ritual,
} from "@/data/schedule";
import { cn } from "@/lib/cn";

/*
 * The weekly Space, made hard to miss: a spotlight card (home and This Week)
 * and a slim bar on every other page. Host pictures come from the host's X
 * profile through unavatar.io, so a new X picture shows up here on its own.
 */

export function useNow(ms = 1000) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

const handleOf = (host: string) => host.replace(/^@/, "");
export const hostUrl = (host: string) => `https://x.com/${handleOf(host)}`;

function useSpace(ms = 1000) {
  const now = useNow(ms);
  const next = now ? upcomingRituals(now, 1)[0] : undefined;
  const room: Ritual = next ?? mainRoom;
  const live = Boolean(now && next && isLive(next, now));
  return { now, next, room, live };
}

export function HostAvatar({ ritual, className }: { ritual: Ritual; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // A weekly version so browsers pick up a new picture within a week.
    const week = Math.floor(Date.now() / (7 * 86_400_000));
    setSrc(ritual.avatar ?? `https://unavatar.io/x/${handleOf(ritual.host)}?fallback=false&v=${week}`);
  }, [ritual]);
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 font-serif text-fg uppercase",
        className,
      )}
    >
      {src && !failed ? (
        <img src={src} alt={`${ritual.host} on X`} className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true">{handleOf(ritual.host).charAt(0)}</span>
      )}
    </span>
  );
}

function Countdown({ to, now }: { to?: Date; now: Date | null }) {
  const total = to && now ? Math.max(0, Math.floor((to.getTime() - now.getTime()) / 1000)) : null;
  const cells = [
    ["Days", total == null ? null : Math.floor(total / 86_400)],
    ["Hrs", total == null ? null : Math.floor((total % 86_400) / 3_600)],
    ["Min", total == null ? null : Math.floor((total % 3_600) / 60)],
    ["Sec", total == null ? null : total % 60],
  ] as const;
  return (
    <div className="flex gap-1.5" role="timer" aria-label={to && now ? `Starts in ${formatEta(to, now)}` : "Countdown"}>
      {cells.map(([label, value]) => (
        <div key={label} className="min-w-[3.6rem] border border-line bg-[rgb(10_10_11/0.9)] px-2 py-2 text-center">
          <p className="font-serif text-3xl leading-none tabular-nums text-fg">
            {value == null ? "--" : String(value).padStart(2, "0")}
          </p>
          <p className="mt-1 font-mono text-[10px] tracking-widest text-muted uppercase">{label}</p>
        </div>
      ))}
    </div>
  );
}

export function SpaceFeature({ className }: { className?: string }) {
  const { now, next, room, live } = useSpace(1000);
  const calendar = next
    ? calendarUrl(
        next.at,
        room.name,
        `${room.host} on X Spaces. Weekly. Follow ${room.host} and @DebtCulture for the link.`,
        room.durationMinutes,
      )
    : null;

  return (
    <section
      aria-label="Next X Space"
      className={cn(
        "relative overflow-hidden border bg-[linear-gradient(120deg,rgb(14_14_16/0.95),rgb(30_10_12/0.92))] p-5 md:p-7",
        live ? "space-live border-signal" : "border-signal/40",
        className,
      )}
    >
      <div className="scanlines pointer-events-none absolute inset-0" />
      <div className="relative grid gap-6 lg:grid-cols-[auto_1fr_auto] lg:items-center">
        <a
          href={hostUrl(room.host)}
          target="_blank"
          rel="noreferrer"
          className="group relative w-fit no-underline"
          aria-label={`${room.host} on X`}
        >
          <span
            aria-hidden="true"
            className={cn(
              "absolute -inset-2 rounded-full blur-md transition-opacity",
              live ? "bg-signal/60" : "bg-signal/25 group-hover:bg-signal/45",
            )}
          />
          <HostAvatar
            ritual={room}
            className="size-24 text-4xl ring-2 ring-signal ring-offset-4 ring-offset-[#120d0e] md:size-28"
          />
          <span
            className={cn(
              "absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 font-mono text-[10px] tracking-widest whitespace-nowrap uppercase",
              live ? "bg-signal text-paper" : "border border-signal/60 bg-[#120d0e] text-fg",
            )}
          >
            {live ? "On air" : "Host"}
          </span>
        </a>

        <div>
          <p className="font-mono text-xs tracking-stamp text-signal uppercase">
            {live ? <span className="live-dot">Live now on X Spaces</span> : "Next Space · X Spaces"}
          </p>
          <h2 className="mt-2 font-serif text-4xl leading-none uppercase md:text-5xl">{room.name}</h2>
          <p className="mt-3 text-fg/90">
            Hosted by{" "}
            <a href={hostUrl(room.host)} target="_blank" rel="noreferrer" className="font-semibold text-signal text-glow">
              {room.host}
            </a>
            . {room.blurb}
          </p>
          <p className="mt-2 font-mono text-xs text-muted">
            {room.when}
            {next ? ` · ${formatWhen(next.at)}` : ""}
          </p>
        </div>

        <div className="flex flex-col gap-3 lg:items-end">
          {live ? (
            <a
              href={hostUrl(room.host)}
              target="_blank"
              rel="noreferrer"
              className="bg-signal px-6 py-4 text-center font-mono text-sm tracking-widest text-paper uppercase no-underline"
            >
              Join the Space on X →
            </a>
          ) : (
            <Countdown to={next?.at} now={now} />
          )}
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {calendar && !live ? (
              <a
                href={calendar}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 bg-signal px-4 py-2.5 font-mono text-xs tracking-widest text-paper uppercase no-underline"
              >
                <CalendarPlus aria-hidden="true" className="size-4" />
                Add to calendar
              </a>
            ) : null}
            <a
              href={hostUrl(room.host)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 border border-line bg-[rgb(10_10_11/0.7)] px-4 py-2.5 font-mono text-xs tracking-widest uppercase no-underline"
            >
              Follow {room.host}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A slim strip under the header on pages that don't already show the spotlight. */
export function SpaceBar() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { now, next, room, live } = useSpace(1000);
  if (path === "/" || path === "/week") return null;

  const inner = (
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 font-mono text-[11px] tracking-widest uppercase">
      <HostAvatar ritual={room} className="size-6 text-xs ring-1 ring-signal/70" />
      {live ? (
        <span className="flex items-center gap-2 font-semibold text-paper">
          <span aria-hidden="true" className="inline-block size-2 animate-pulse rounded-full bg-paper" />
          Live now
        </span>
      ) : (
        <span className="text-signal">Next Space</span>
      )}
      <span className={cn("truncate", live ? "text-paper" : "text-fg")}>
        {room.name} <span className={live ? "text-paper/80" : "text-muted"}>with</span>{" "}
        <span className={live ? "font-semibold text-paper" : "text-signal"}>{room.host}</span>
      </span>
      <span className={cn("ml-auto shrink-0", live ? "text-paper" : "text-fg")}>
        {live ? "Join on X →" : now && next ? `in ${formatEta(next.at, now)} →` : `${room.when} →`}
      </span>
    </div>
  );

  return live ? (
    <a
      href={hostUrl(room.host)}
      target="_blank"
      rel="noreferrer"
      className="space-live block border-b border-signal bg-signal no-underline"
    >
      {inner}
    </a>
  ) : (
    <Link
      to="/week"
      className="block border-b border-signal/30 bg-[rgb(40_12_14/0.82)] no-underline transition-colors hover:bg-[rgb(60_16_18/0.9)]"
    >
      {inner}
    </Link>
  );
}
