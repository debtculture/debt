import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { copyText } from "@/lib/copy";
import { MINT, shortMint } from "@/lib/format";

/*
 * The two things crypto people look for: the contract address, one tap to
 * copy, and a button to where they can buy. Jupiter routes to the best pool.
 */

export const BUY_URL = `https://jup.ag/swap/SOL-${MINT}`;
export const CHART_URL = `https://dexscreener.com/solana/${MINT}`;

export function ContractChip({ full = false, className }: { full?: boolean; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "blocked">("idle");

  async function copy() {
    const ok = await copyText(MINT);
    setState(ok ? "copied" : "blocked");
    window.setTimeout(() => setState("idle"), 2200);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      title={`Copy the contract address: ${MINT}`}
      aria-label="Copy the $DEBT contract address"
      className={cn(
        "group inline-flex max-w-full items-center gap-2.5 border px-3 py-2 text-left font-mono text-xs transition-[border-color,box-shadow,background-color]",
        state === "copied"
          ? "border-signal bg-signal-dim shadow-[0_0_20px_-4px_rgb(255_59_59/0.8)]"
          : "border-line bg-[rgb(10_10_11/0.75)] hover:border-signal hover:bg-[rgb(40_12_14/0.85)] hover:shadow-[0_0_24px_-6px_rgb(255_59_59/0.8)]",
        className,
      )}
    >
      <span className="shrink-0 tracking-widest text-signal uppercase">CA</span>
      <span className={cn("min-w-0 text-fg", full ? "break-all" : "truncate")}>{full ? MINT : shortMint()}</span>
      <span className="ml-auto flex shrink-0 items-center gap-1.5 tracking-widest text-muted uppercase group-hover:text-fg">
        {state === "copied" ? (
          <>
            <Check aria-hidden="true" className="size-4 text-signal" /> Copied
          </>
        ) : state === "blocked" ? (
          "Copy failed"
        ) : (
          <>
            <Copy aria-hidden="true" className="size-4" /> Copy
          </>
        )}
      </span>
    </button>
  );
}

export function BuyButton({ className, label = "Buy $DEBT" }: { className?: string; label?: string }) {
  return (
    <a
      href={BUY_URL}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 bg-signal px-4 py-2.5 font-mono text-xs tracking-widest whitespace-nowrap text-paper uppercase no-underline",
        className,
      )}
    >
      {label}
    </a>
  );
}

/** Contract, buy and chart in one row. */
export function GetDebtRow({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <ContractChip />
      <BuyButton label="Buy on Jupiter" />
      <a
        href={CHART_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 border border-line px-3 py-2.5 font-mono text-xs tracking-widest uppercase no-underline"
      >
        Chart <ExternalLink aria-hidden="true" className="size-3.5" />
      </a>
    </div>
  );
}
