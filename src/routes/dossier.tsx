import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { MarkGlyph } from "@/components/mark";
import { PageHeader } from "@/components/page-header";
import { listAchievements, useHq, type MarkId } from "@/lib/hq-store";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/dossier")({
  component: DossierPage,
  head: () => ({
    meta: [
      { title: "Dossier — DEBT" },
      {
        name: "description",
        content: "A Debt Culture identity that is not a wallet-size rank. Kept on this device.",
      },
    ],
  }),
});

const MARKS: MarkId[] = ["slash", "ring", "file", "bar"];

function DossierPage() {
  const dossier = useHq((s) => s.dossier);
  const flags = useHq((s) => s.flags);
  const triviaBest = useHq((s) => s.triviaBest);
  const dodgerBest = useHq((s) => s.dodgerBest);
  const sign = useHq((s) => s.sign);
  const clear = useHq((s) => s.clearDossier);
  const earned = listAchievements({ dossier, flags, triviaBest, dodgerBest });

  const [handle, setHandle] = useState("");
  const [line, setLine] = useState("");
  const [mark, setMark] = useState<MarkId>("slash");
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const name = handle.trim();
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(name)) {
      setError("Handle: 3–16 letters, numbers, underscore.");
      return;
    }
    if (line.trim().length < 2) {
      setError("One line. Say something a stranger could repeat.");
      return;
    }
    setError(null);
    sign({ handle: name, line, mark });
  }

  return (
    <div className="space-y-10">
      <PageHeader
        kicker="Dossier"
        title="Sign the sentence."
        lede="Put a name on Don't Ever Believe Them. The file stays in this browser. It is not a rank, it is not public, and a bigger bag does not make the signature worth more. Marks show up only after you do something here."
      />

      {dossier ? (
        <section className="grid gap-6 border border-line md:grid-cols-[auto_1fr]">
          <div className="flex items-center justify-center border-b border-line p-8 md:border-r md:border-b-0">
            <MarkGlyph id={dossier.mark} className="size-16" />
          </div>
          <div className="p-6">
            <p className="font-mono text-xs tracking-stamp text-muted uppercase">
              Filed {new Date(dossier.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" })}
            </p>
            <h2 className="mt-2 font-serif text-4xl">{dossier.handle}</h2>
            <p className="mt-3 max-w-xl text-lg">{dossier.line}</p>
            <dl className="mt-6 grid grid-cols-3 gap-3 font-mono text-xs text-muted">
              <div>
                <dt className="uppercase tracking-widest">Trivia</dt>
                <dd className="mt-1 text-lg text-fg">{triviaBest}/10</dd>
              </div>
              <div>
                <dt className="uppercase tracking-widest">Rain</dt>
                <dd className="mt-1 text-lg text-fg">{dodgerBest || "—"}</dd>
              </div>
              <div>
                <dt className="uppercase tracking-widest">Files</dt>
                <dd className="mt-1 text-lg text-fg">{flags.downloaded}</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={clear}
              className="mt-6 font-mono text-xs tracking-widest text-muted uppercase"
            >
              Erase this dossier
            </button>
          </div>
        </section>
      ) : (
        <form onSubmit={submit} className="grid gap-4 border border-line p-5 md:grid-cols-2">
          <label className="block">
            <span className="font-mono text-xs tracking-widest text-muted uppercase">Handle</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="mt-2 w-full border border-line bg-bg px-3 py-3 text-fg outline-none"
              autoComplete="nickname"
            />
          </label>
          <label className="block">
            <span className="font-mono text-xs tracking-widest text-muted uppercase">One line</span>
            <input
              value={line}
              onChange={(e) => setLine(e.target.value)}
              placeholder="Don't ever believe them."
              maxLength={120}
              className="mt-2 w-full border border-line bg-bg px-3 py-3 text-fg outline-none"
            />
          </label>
          <fieldset className="md:col-span-2">
            <legend className="font-mono text-xs tracking-widest text-muted uppercase">Mark</legend>
            <div className="mt-2 flex gap-2">
              {MARKS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={mark === id}
                  onClick={() => setMark(id)}
                  className={cn(
                    "border p-3",
                    mark === id ? "border-signal" : "border-line",
                  )}
                >
                  <MarkGlyph id={id} />
                </button>
              ))}
            </div>
          </fieldset>
          {error ? <p className="text-sm text-signal md:col-span-2">{error}</p> : null}
          <button type="submit" className="bg-signal px-4 py-3 font-mono text-xs tracking-widest text-paper uppercase md:col-span-2 md:w-fit">
            Sign the book
          </button>
        </form>
      )}

      <section>
        <h2 className="font-serif text-3xl uppercase">What counts</h2>
        <p className="mt-2 text-sm text-muted">
          Earn marks: <Link to="/play/dodger">play Glyph Rain</Link>, <Link to="/play/trivia">take the quiz</Link>,{" "}
          <Link to="/record">read the Record</Link>, <Link to="/arsenal">take a file</Link>.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {earned.map((item) => (
            <li
              key={item.id}
              className={cn("border p-4", item.earned ? "border-signal" : "border-line")}
            >
              <p className="font-mono text-xs tracking-widest uppercase">
                {item.earned ? "Earned" : "Open"} · {item.title}
              </p>
              <p className="mt-2 text-sm text-muted">{item.detail}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
