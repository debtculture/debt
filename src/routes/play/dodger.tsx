import { createFileRoute, Link } from "@tanstack/react-router";
import { GlyphRain } from "@/components/glyph-rain";
import { shareMeta } from "@/lib/share";

const DESCRIPTION =
  "Glyph Rain: dodge the falling code, chain close calls into a combo, and put your X handle on the monthly leaderboard. Free to play.";

export const Route = createFileRoute("/play/dodger")({
  component: DodgerPage,
  head: () => ({
    meta: [
      { title: "Glyph Rain — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "Glyph Rain — DEBT", description: DESCRIPTION, path: "/play/dodger" }),
    ],
  }),
});

function DodgerPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs tracking-stamp text-signal uppercase">Arcade · leaderboard</p>
          <h1 className="glitch mt-2 font-serif text-4xl uppercase md:text-5xl" data-text="Glyph Rain">
            Glyph Rain
          </h1>
        </div>
        <Link
          to="/play"
          className="border border-line px-3 py-2 font-mono text-[11px] tracking-widest text-muted uppercase no-underline hover:text-fg"
        >
          ← All games
        </Link>
      </div>
      <GlyphRain />
    </div>
  );
}