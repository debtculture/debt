import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { records } from "@/data/record";
import { shareMeta } from "@/lib/share";

export const Route = createFileRoute("/record/")({
  component: RecordIndex,
  head: () => ({
    meta: [
      { title: "The Record — DEBT" },
      { name: "description", content: "A short memory of Debt Culture. Dates, posture, and what was cut." },
      ...shareMeta({ title: "The Record — DEBT", description: "A short memory of Debt Culture. Dates, posture, and what was cut.", path: "/record" }),
    ],
  }),
});

function RecordIndex() {
  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Record"
        title="A memory, not a feed."
        lede="The short version. A new card shows up when something happens."
      />
      <ol className="relative border-l border-line">
        {records.map((entry) => (
          <li key={entry.slug} className="relative py-6 pl-6">
            <span className="absolute -left-1 mt-2 size-2 bg-signal" aria-hidden="true" />
            <p className="font-mono text-xs tracking-widest text-muted uppercase">
              {entry.date} · {entry.kind}
            </p>
            <h2 className="mt-2 font-serif text-3xl">
              <Link
                to="/record/$slug"
                params={{ slug: entry.slug }}
                className="text-fg no-underline hover:text-signal"
              >
                {entry.title}
              </Link>
            </h2>
            <p className="mt-2 max-w-2xl text-muted">{entry.summary}</p>
            {entry.proofs.length > 0 ? (
              <p className="mt-2 flex flex-wrap gap-4 font-mono text-xs tracking-widest uppercase">
                {entry.proofs.map((proof) => (
                  <a
                    key={proof.href}
                    href={proof.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-signal no-underline"
                  >
                    {proof.label}
                  </a>
                ))}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
