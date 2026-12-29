import { useEffect, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Mark } from "@/components/mark";
import { cn } from "@/lib/cn";
import { hydrateHq } from "@/lib/hq-store";

const NAV = [
  { to: "/", label: "HQ" },
  { to: "/arsenal", label: "Arsenal" },
  { to: "/week", label: "This Week" },
  { to: "/record", label: "Record" },
  { to: "/desk", label: "Desk" },
  { to: "/about", label: "About" },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    hydrateHq();
  }, []);

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-fg no-underline">
            <Mark className="size-7 text-signal" />
            <span className="font-mono text-xs tracking-stamp">DEBT</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Primary">
            {NAV.map((item) => {
              const active = item.to === "/" ? path === "/" : path.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "px-2.5 py-2 font-mono text-xs tracking-widest uppercase no-underline",
                    active ? "text-fg" : "text-muted hover:text-fg",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label="Primary">
          {NAV.map((item) => {
            const active = item.to === "/" ? path === "/" : path.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "shrink-0 border px-3 py-2 font-mono text-xs tracking-widest uppercase no-underline",
                  active
                    ? "border-signal text-fg"
                    : "border-line text-muted",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 md:py-12">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 font-mono text-xs tracking-wide text-muted md:flex-row md:items-center md:justify-between">
          <p>DEBT CULTURE · DON'T EVER BELIEVE THEM</p>
          <p className="flex flex-wrap gap-4">
            <a className="text-muted no-underline hover:text-fg" href="https://x.com/DebtCulture">
              X
            </a>
            <a className="text-muted no-underline hover:text-fg" href="https://t.me/debtportal420">
              Telegram
            </a>
            <a
              className="text-muted no-underline hover:text-fg"
              href="https://solscan.io/token/9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump"
            >
              Solscan
            </a>
            <a
              className="text-muted no-underline hover:text-fg"
              href="https://discord.gg/qA6Tq8TvG2"
            >
              Discord
            </a>
            <Link className="text-muted no-underline hover:text-fg" to="/play">
              Play
            </Link>
            <Link className="text-muted no-underline hover:text-fg" to="/dossier">
              Dossier
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
