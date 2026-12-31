import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { listAchievements, useHq } from "@/lib/hq-store";
import { shareMeta } from "@/lib/share";

const DESCRIPTION = "Glyph Rain with a monthly leaderboard, a ten-question quiz, and your Dossier. Free to play. Nothing to wager.";

export const Route = createFileRoute("/play/")({
  component: PlayPage,
  head: () => ({
    meta: [
      { title: "Play — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "Play — DEBT", description: DESCRIPTION, path: "/play" }),
    ],
  }),
});

function PlayPage() {
  const dodgerBest = useHq((s) => s.dodgerBest);
  const triviaBest = useHq((s) => s.triviaBest);
  const dossier = useHq((s) => s.dossier);
  const flags = useHq((s) => s.flags);
  const marks = listAchievements({ dossier, flags, triviaBest, dodgerBest });
  const earned = marks.filter((m) => m.earned).length;

  const cards = [
    {
      to: "/play/dodger" as const,
      kicker: "Arcade",
      title: "Glyph Rain",
      text: "Dodge the code, chain close calls for a combo, survive seven phases. Put your X handle on the monthly leaderboard.",
      stat: `Best on this device: ${dodgerBest || "—"}`,
    },
    {
      to: "/play/trivia" as const,
      kicker: "Quiz",
      title: "Trivia",
      text: "Ten questions about the project and about not lying to yourself with numbers.",
      stat: `Best on this device: ${triviaBest || "—"}/10`,
    },
    {
      to: "/dossier" as const,
      kicker: "Your file",
      title: "Dossier",
      text: dossier
        ? `Signed as ${dossier.handle}. Marks fill in as you play, read the Record and take files.`
        : "Sign the book with a handle and one line. Marks fill in as you play, read the Record and take files.",
      stat: `${earned} of ${marks.length} marks earned`,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Play"
        title="Something to do."
        lede="Glyph Rain with a leaderboard, a ten-question quiz from the Record, and a Dossier to keep your marks. No wallet needed."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.to} to={card.to} className="tile-link flex flex-col border border-line bg-surface p-6 no-underline">
            <div className="flex items-start justify-between">
              <p className="font-mono text-xs tracking-stamp text-signal uppercase">{card.kicker}</p>
              <ArrowUpRight aria-hidden="true" className="tile-arrow size-5 text-signal" />
            </div>
            <h2 className="mt-3 font-serif text-4xl text-fg uppercase">{card.title}</h2>
            <p className="mt-3 flex-1 text-muted">{card.text}</p>
            <p className="mt-6 font-mono text-xs text-muted">{card.stat}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
