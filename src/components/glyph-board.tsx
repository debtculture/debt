import { useEffect, useState } from "react";
import { CONTEST, contestStatus, formatContestTime } from "@/data/contest";
import { PHASES } from "@/game/glyph-sim";
import type { BoardResponse, BoardRow } from "@/lib/glyph-api";

type Tab = "contest" | "month" | "all";

export function GlyphBoard({ refreshKey, mine }: { refreshKey: number; mine: string }) {
  const [data, setData] = useState<BoardResponse | null>(null);
  const status = contestStatus();
  const showContest = Boolean(CONTEST && (status === "live" || status === "ended"));
  const [tab, setTab] = useState<Tab>(showContest ? "contest" : "month");

  useEffect(() => {
    let alive = true;
    fetch("/api/glyph/board")
      .then((res) => res.json() as Promise<BoardResponse>)
      .then((board) => {
        if (alive) setData(board);
      })
      .catch(() => {
        if (alive) setData({ ok: false, error: "network" });
      });
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  const tabs: Array<[Tab, string]> = [
    ...(showContest ? ([["contest", "Contest"]] as Array<[Tab, string]>) : []),
    ["month", data?.ok ? data.monthLabel.split(" ")[0]! : "This month"],
    ["all", "All time"],
  ];

  let rows: BoardRow[] | null = null;
  if (data?.ok) rows = tab === "contest" ? (data.contestBoard ?? []) : tab === "month" ? data.monthBoard : data.allBoard;

  return (
    <section className="border border-line bg-[rgb(12_12_14/0.92)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="font-serif text-xl uppercase">Leaderboard</h2>
        <div className="flex gap-1" role="tablist" aria-label="Leaderboard">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`border px-2.5 py-1 font-mono text-[10px] tracking-widest uppercase ${
                tab === id ? "border-signal bg-signal-dim text-fg" : "border-line text-muted hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ContestNote />

      {!data ? (
        <p className="px-4 py-6 font-mono text-xs text-muted">Loading the board…</p>
      ) : !data.ok ? (
        <p className="px-4 py-6 text-sm text-muted">
          {"offline" in data
            ? "The leaderboard opens soon. Until then your best is saved on this device, so keep playing."
            : "The board didn't answer. Try again in a minute."}
        </p>
      ) : rows && rows.length ? (
        <ol className="divide-y divide-line">
          {rows.map((row, i) => {
            const me = mine && row.handle.toLowerCase() === mine.toLowerCase();
            return (
              <li
                key={row.handle}
                className={`flex items-center gap-3 px-4 py-2.5 ${me ? "bg-signal-dim" : i === 0 ? "bg-[rgb(40_12_14/0.6)]" : ""}`}
              >
                <span className={`w-6 font-mono text-xs ${i < 3 ? "text-signal" : "text-muted"}`}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">
                  <a
                    href={`https://x.com/${row.handle}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate font-mono text-sm"
                  >
                    @{row.handle}
                  </a>
                  {row.phase !== null && tab === "all" ? (
                    <span className="block font-mono text-[10px] tracking-wide text-muted uppercase">
                      {PHASES[row.phase]?.name}
                    </span>
                  ) : null}
                </span>
                <span className={`font-mono text-sm ${i === 0 ? "text-glow font-semibold text-fg" : "text-fg"}`}>
                  {row.score.toLocaleString("en-US")}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="px-4 py-6 text-sm text-muted">
          {tab === "contest" ? "No contest runs yet. The top spot is open." : "No scores yet. The top spot is open."}
        </p>
      )}

      <p className="border-t border-line px-4 py-3 font-mono text-[10px] leading-relaxed text-muted">
        One line per handle: your best run. Months follow Eastern time. Every score is replayed on our server before it
        goes up.
      </p>
    </section>
  );
}

function ContestNote() {
  const status = contestStatus();
  if (!CONTEST || !status) {
    return (
      <p className="border-b border-line px-4 py-3 text-sm text-muted">
        Contests run now and then, with $DEBT prizes. Follow{" "}
        <a href="https://x.com/DebtCulture" target="_blank" rel="noreferrer">
          @DebtCulture
        </a>{" "}
        to catch the next one.
      </p>
    );
  }
  return (
    <div className="border-b border-signal/50 bg-signal-dim px-4 py-3">
      <p className="font-mono text-[10px] tracking-stamp text-signal uppercase">
        {status === "live" ? "Contest live" : status === "upcoming" ? "Next contest" : "Contest over"}
      </p>
      <p className="mt-1 font-semibold text-fg">{CONTEST.title}</p>
      <p className="mt-1 text-sm text-fg/85">
        {status === "live"
          ? `Top score by ${formatContestTime(CONTEST.endsAt)} wins ${CONTEST.prize}.`
          : status === "upcoming"
            ? `Starts ${formatContestTime(CONTEST.startsAt)}. Prize: ${CONTEST.prize}.`
            : `Final board below. Prize: ${CONTEST.prize}.`}
      </p>
      <p className="mt-1 font-mono text-[10px] text-muted">
        Winners DM @DebtCulture from the handle on the board. Top runs are checked before anything is paid.
      </p>
    </div>
  );
}
