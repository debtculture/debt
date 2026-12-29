import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { useHq } from "@/lib/hq-store";
import { shareMeta } from "@/lib/share";

export const Route = createFileRoute("/play/")({
  component: PlayPage,
  head: () => ({
    meta: [
      { title: "Play — DEBT" },
      { name: "description", content: "Glyph Rain and a ten-question quiz. Free to play. Nothing to wager." },
      ...shareMeta({ title: "Play — DEBT", description: "Glyph Rain and a ten-question quiz. Free to play. Nothing to wager.", path: "/play" }),
    ],
  }),
});

function PlayPage() {
  const dodgerBest = useHq((s) => s.dodgerBest);
  const triviaBest = useHq((s) => s.triviaBest);

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Play"
        title="Something to do."
        lede="Glyph Rain, and a ten-question quiz from the Record. A score stays in this browser."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Link to="/play/dodger" className="border border-line p-6 no-underline hover:bg-surface">
          <p className="font-mono text-xs tracking-stamp text-signal uppercase">Arcade</p>
          <h2 className="mt-3 font-serif text-4xl text-fg">Glyph Rain</h2>
          <p className="mt-3 text-muted">
            Move. Don’t get written on. The rain is the brand, finally doing a job.
          </p>
          <p className="mt-6 font-mono text-xs text-muted">
            Best on this device: {dodgerBest || "—"}
          </p>
        </Link>
        <Link to="/play/trivia" className="border border-line p-6 no-underline hover:bg-surface">
          <p className="font-mono text-xs tracking-stamp text-signal uppercase">Quiz</p>
          <h2 className="mt-3 font-serif text-4xl text-fg">Trivia</h2>
          <p className="mt-3 text-muted">
            Ten questions about the project and about not lying to yourself with numbers. Not a Space. Not on the weekly clock.
          </p>
          <p className="mt-6 font-mono text-xs text-muted">Best on this device: {triviaBest || "—"}/10</p>
        </Link>
      </div>
    </div>
  );
}
