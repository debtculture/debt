import { createFileRoute, Link } from "@tanstack/react-router";
import { GlyphRain } from "@/components/glyph-rain";
import { shareMeta } from "@/lib/share";

export const Route = createFileRoute("/play/dodger")({
  component: DodgerPage,
  head: () => ({
    meta: [
      { title: "Glyph Rain — DEBT" },
      { name: "description", content: "A small dodge game. Free to play. No wager, no prize pool." },
      ...shareMeta({ title: "Glyph Rain — DEBT", description: "A small dodge game. Free to play. No wager, no prize pool.", path: "/play/dodger" }),
    ],
  }),
});

function DodgerPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs tracking-stamp text-signal uppercase">Arcade</p>
        <h1 className="mt-2 font-serif text-5xl">Glyph Rain</h1>
      </div>
      <GlyphRain />
      <Link to="/play" className="inline-block font-mono text-xs tracking-widest text-muted uppercase no-underline">
        Back to play
      </Link>
    </div>
  );
}
