import { type ReactNode, useEffect, useState } from "react";
import { formatUsd, priceParts } from "@/lib/format";
import { EMPTY_PULSE, getTokenPulse, type TokenPulse } from "@/lib/hq.functions";

export function TokenStrip({ compact = false }: { compact?: boolean }) {
  const [pulse, setPulse] = useState<TokenPulse | null>(null);

  useEffect(() => {
    let live = true;
    getTokenPulse()
      .then((next) => {
        if (live) setPulse(next);
      })
      .catch(() => {
        if (live) {
          setPulse({ ...EMPTY_PULSE, note: "Live market feed did not answer." });
        }
      });
    return () => {
      live = false;
    };
  }, []);

  const cells: Array<{ label: string; value: ReactNode }> = [
    { label: pulse?.capLabel ?? "Market cap", value: pulse?.marketCap != null ? formatUsd(pulse.marketCap, 0) : "—" },
    { label: "Price", value: pulse?.priceUsd != null ? <Price value={pulse.priceUsd} /> : "—" },
    { label: "24h volume", value: pulse?.volume24h != null ? formatUsd(pulse.volume24h, 0) : "—" },
  ];

  return (
    <section className={compact ? "" : "border border-line bg-surface"}>
      <div className="grid grid-cols-3">
        {cells.map((cell) => (
          <div key={cell.label} className="min-w-0 border-line px-3 py-4 sm:px-4 md:border-r md:last:border-r-0">
            <p className="font-mono text-[11px] tracking-widest text-muted uppercase">{cell.label}</p>
            <p className="mt-1 font-serif text-lg whitespace-nowrap text-fg sm:text-2xl">{pulse ? cell.value : "…"}</p>
          </div>
        ))}
      </div>
      <p className="border-t border-line px-4 py-2 font-mono text-[11px] tracking-wide text-muted">
        {pulse?.note ?? "Asking the market feed…"}{" "}
        {pulse?.source === "live" ? "· Live" : pulse ? "· Not live" : ""}
      </p>
    </section>
  );
}

/** Full price on wider screens; on phones the short form, so it doesn't run into the next figure. */
export function Price({ value }: { value: number }) {
  const full = formatUsd(value);
  const short = priceParts(value, 3);
  if (!short) return <>{full}</>;
  return (
    <>
      <span className="sm:hidden" aria-label={full}>
        $0.0<sub className="align-[-0.3em] text-[0.55em]">{short.zeros}</sub>
        {short.digits}
      </span>
      <span className="hidden sm:inline">{full}</span>
    </>
  );
}

export function usePulse() {
  const [pulse, setPulse] = useState<TokenPulse | null>(null);
  useEffect(() => {
    let live = true;
    getTokenPulse()
      .then((next) => {
        if (live) setPulse(next);
      })
      .catch(() => {
        if (live) setPulse(null);
      });
    return () => {
      live = false;
    };
  }, []);
  return pulse;
}
