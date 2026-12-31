import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { trivia } from "@/data/trivia";
import { useHq } from "@/lib/hq-store";
import { cn } from "@/lib/cn";
import { shareMeta } from "@/lib/share";

export const Route = createFileRoute("/play/trivia")({
  component: TriviaPage,
  head: () => ({
    meta: [
      { title: "Trivia — DEBT" },
      { name: "description", content: "Ten questions about $DEBT, 15 seconds each. Easy if you've been here. Good luck if you haven't." },
      ...shareMeta({ title: "Trivia — DEBT", description: "Ten questions about $DEBT, 15 seconds each. Easy if you've been here. Good luck if you haven't.", path: "/play/trivia" }),
    ],
  }),
});

type Phase = "intro" | "ask" | "done";

function TriviaPage() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const scoreRef = useRef(0);
  const [left, setLeft] = useState(15);
  const noteTrivia = useHq((s) => s.noteTrivia);
  const best = useHq((s) => s.triviaBest);

  useEffect(() => {
    if (phase !== "ask" || picked !== null) return;
    setLeft(15);
    const id = window.setInterval(() => {
      setLeft((n) => {
        if (n <= 1) {
          window.clearInterval(id);
          setPicked(-1);
          return 0;
        }
        return n - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, index, picked]);

  const question = trivia[index];

  function choose(choice: number) {
    if (picked !== null || !question) return;
    setPicked(choice);
    if (choice === question.answer) {
      scoreRef.current += 1;
      setCorrect(scoreRef.current);
    }
  }

  function nextQuestion() {
    if (!question) return;
    if (index + 1 >= trivia.length) {
      noteTrivia(scoreRef.current);
      setPhase("done");
      return;
    }
    setIndex((n) => n + 1);
    setPicked(null);
  }

  function begin() {
    scoreRef.current = 0;
    setIndex(0);
    setPicked(null);
    setCorrect(0);
    setPhase("ask");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <p className="font-mono text-xs tracking-stamp text-signal uppercase">Practice · no purse</p>
      <h1 className="font-serif text-5xl leading-none">Trivia</h1>
      <p className="text-muted">
        Ten questions. Fifteen seconds each. No token on the other side of a correct answer — a score, and a mark on your dossier if you keep one. Best on this device: {best || "—"}/10.
      </p>

      {phase === "intro" ? (
        <button type="button" onClick={begin} className="bg-signal px-5 py-3 font-mono text-xs tracking-widest text-paper uppercase">
          Start
        </button>
      ) : null}

      {phase === "ask" && question ? (
        <section className="border border-line p-5">
          <div className="flex items-center justify-between font-mono text-xs tracking-widest text-muted uppercase">
            <span>
              {index + 1} / {trivia.length}
            </span>
            <span>{picked === null ? `${left}s` : "Locked"}</span>
          </div>
          <h2 className="mt-4 font-serif text-3xl leading-snug">{question.prompt}</h2>
          <div className="mt-5 grid gap-2">
            {question.choices.map((choice, i) => {
              const show = picked !== null;
              const isAnswer = i === question.answer;
              const isPick = i === picked;
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => choose(i)}
                  className={cn(
                    "border px-3 py-3 text-left",
                    !show && "border-line hover:border-fg",
                    show && isAnswer && "border-signal bg-signal-dim",
                    show && isPick && !isAnswer && "border-line text-muted",
                    show && !isPick && !isAnswer && "border-line text-muted",
                  )}
                >
                  {choice}
                </button>
              );
            })}
          </div>
          {picked !== null ? (
            <div className="mt-4">
              <p className="font-mono text-xs tracking-widest text-muted uppercase">Why</p>
              <p className="mt-2 text-sm text-muted">{question.note}</p>
              <button
                type="button"
                onClick={nextQuestion}
                className="mt-4 border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase"
              >
                {index + 1 === trivia.length ? "See the score" : "Next"}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {phase === "done" ? (
        <section className="border border-line bg-surface p-6">
          <p className="font-mono text-xs tracking-stamp text-muted uppercase">
            Result
          </p>
          <p className="mt-3 font-serif text-6xl">
            {correct}
            <span className="text-2xl text-muted"> / 10</span>
          </p>
          <p className="mt-3 text-muted">
            {correct >= 8
              ? "You read the file."
              : correct >= 5
                ? "Half the room. Read the Record and come back."
                : "The phrase is still the phrase. The About page is short on purpose."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={begin} className="bg-signal px-4 py-3 font-mono text-xs tracking-widest text-paper uppercase">
              Run it again
            </button>
            <Link to="/dossier" className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline">
              Dossier
            </Link>
          </div>
        </section>
      ) : null}

      <Link to="/play" className="inline-block font-mono text-xs tracking-widest text-muted uppercase no-underline">
        Back to play
      </Link>
    </div>
  );
}
