import { useEffect, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { MatrixRain, RainToggle } from "@/components/matrix-rain";
import { SpaceBar } from "@/components/space";
import { BuyButton, ContractChip } from "@/components/get-debt";
import { cn } from "@/lib/cn";
import { hydrateHq } from "@/lib/hq-store";
import { MINT } from "@/lib/format";

export const LOGO =
  "https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto,w_96,h_96/v1748445162/d53de7cc-4e1a-4f44-99c0-4442b755faed_oylcn6.png";

// Most important first; About stays last, where people look for it.
const NAV = [
  { to: "/", label: "HQ" },
  { to: "/holders", label: "Holders" },
  { to: "/week", label: "This Week" },
  { to: "/arsenal", label: "Arsenal" },
  { to: "/desk", label: "Desk" },
  { to: "/record", label: "Record" },
  { to: "/play", label: "Play" },
  { to: "/about", label: "About" },
] as const;

const SOCIALS = [
  { href: "https://x.com/DebtCulture", label: "X" },
  { href: "https://t.me/debtportal420", label: "Telegram" },
  { href: "https://discord.gg/qA6Tq8TvG2", label: "Discord" },
  { href: "https://youtube.com/@DebtCulture", label: "YouTube" },
  { href: `https://solscan.io/token/${MINT}`, label: "Solscan" },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    hydrateHq();
  }, []);

  const isActive = (to: string) => (to === "/" ? path === "/" : path.startsWith(to));

  return (
    <div className="relative min-h-screen text-fg">
      <MatrixRain />
      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-[rgb(10_10_11/0.78)] backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <Link to="/" className="group flex items-center gap-2.5 text-fg no-underline">
              <img
                src={LOGO}
                alt=""
                width={36}
                height={36}
                className="size-9 rounded-full transition-transform duration-300 group-hover:rotate-[-8deg]"
              />
              <span className="hidden font-mono text-xs leading-tight tracking-stamp sm:block">
                DEBT
                <span className="block text-[10px] text-muted">CULTURE</span>
              </span>
            </Link>
            <nav className="ml-6 hidden items-center gap-0.5 lg:flex" aria-label="Primary">
              {NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "relative px-3 py-2 font-mono text-xs tracking-widest uppercase no-underline transition-colors",
                    isActive(item.to) ? "text-fg" : "text-muted hover:text-fg",
                  )}
                >
                  {item.label}
                  {isActive(item.to) ? (
                    <span className="absolute inset-x-3 -bottom-[13px] h-0.5 bg-signal shadow-[0_0_10px_#ff3b3b]" />
                  ) : null}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <RainToggle />
              <BuyButton className="px-3 py-1.5 text-[11px]" />
            </div>
          </div>
          <nav className="flex gap-1.5 overflow-x-auto px-3 pb-2.5 lg:hidden" aria-label="Primary">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "shrink-0 border px-3 py-2 font-mono text-[11px] tracking-widest uppercase no-underline",
                  isActive(item.to) ? "border-signal bg-signal-dim text-fg" : "border-line text-muted",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>
        <SpaceBar />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 md:py-14">{children}</main>

        <footer className="border-t border-line bg-[rgb(10_10_11/0.85)]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-3">
                <img src={LOGO} alt="" width={40} height={40} className="size-10 rounded-full" />
                <p className="font-serif text-xl leading-none">Don't Ever Believe Them.</p>
              </div>
              <p className="mt-3 max-w-sm text-sm text-muted">
                Debt Culture. On Solana since July 21, 2024. Check the receipts, starting with ours.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ContractChip />
                <BuyButton />
              </div>
            </div>
            <div>
              <p className="font-mono text-[11px] tracking-stamp text-signal uppercase">The room</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {SOCIALS.map((s) => (
                  <li key={s.label}>
                    <a className="text-muted no-underline hover:text-fg" href={s.href} target="_blank" rel="noreferrer">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-mono text-[11px] tracking-stamp text-signal uppercase">More</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                <li>
                  <Link className="text-muted no-underline hover:text-fg" to="/play">
                    Play
                  </Link>
                </li>
                <li>
                  <Link className="text-muted no-underline hover:text-fg" to="/dossier">
                    Dossier
                  </Link>
                </li>
                <li>
                  <Link className="text-muted no-underline hover:text-fg" to="/holders">
                    Holder receipt
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <p className="border-t border-line px-4 py-4 text-center font-mono text-[11px] tracking-wide text-muted">
            Not financial advice. Nothing here is a promise of price. Check everything yourself.
          </p>
        </footer>
      </div>
    </div>
  );
}
