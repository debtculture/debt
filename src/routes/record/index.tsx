import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { records } from "@/data/record";
import { cn } from "@/lib/cn";
import { shareMeta } from "@/lib/share";

const DESCRIPTION = "A proven history of Debt Culture: every milestone, with a receipt you can check, and what's in the works now.";

export const Route = createFileRoute("/record/")({
  component: RecordIndex,
  head: () => ({
    meta: [
      { title: "The Record — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "The Record — DEBT", description: DESCRIPTION, path: "/record" }),
    ],
  }),
});

function RecordIndex() {
  return (
    <div className="space-y-10">
      <PageHeader
        kicker="Record"
        title="A memory, not a feed."
        lede="A proven history of the project, oldest first, each milestone with a receipt you can check yourself. The glowing one is what's in the works now."
      />
      <ol className="relative ml-2 border-l border-line">
        {records.map((entry) => (
          <li key={entry.slug} className="relative pb-10 pl-8 last:pb-0">
            {entry.current ? (
              <span
                aria-hidden="true"
                className="now-node absolute top-2 -left-[7px] size-3.5 rounded-full bg-signal"
              />
            ) : (
              <span aria-hidden="true" className="absolute top-2.5 -left-1 size-2 bg-signal/70" />
            )}
            <div
              className={cn(
                entry.current &&
                  "border border-signal/70 bg-[linear-gradient(120deg,rgb(50_14_16/0.85),rgb(14_14_16/0.9))] p-5 shadow-[0_0_40px_-12px_rgb(255_59_59/0.8)] md:p-6",
              )}
            >
              <p className="flex flex-wrap items-center gap-3 font-mono text-xs tracking-widest text-muted uppercase">
                {entry.current ? (
                  <span className="live-dot bg-signal-dim px-2 py-1 text-fg">Now · in motion</span>
                ) : (
                  <span>{entry.date}</span>
                )}
                <span className="text-signal/80">{entry.kicker}</span>
              </p>
              <h2 className="mt-2 font-serif text-3xl uppercase">
                <Link
                  to="/record/$slug"
                  params={{ slug: entry.slug }}
                  className="group inline-flex items-center gap-2 text-fg no-underline hover:text-signal"
                >
                  {entry.title}
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-signal"
                  />
                </Link>
              </h2>
              <p className="mt-2 max-w-2xl text-muted">{entry.summary}</p>
              {entry.current && entry.images?.length ? (
                <Link to="/record/$slug" params={{ slug: entry.slug }} className="mt-4 flex w-fit gap-2 no-underline">
                  {entry.images.slice(0, 2).map((pic) => (
                    <img key={pic.src} src={pic.src} alt={pic.alt} loading="lazy" className="max-h-64 border border-line" />
                  ))}
                </Link>
              ) : null}
              {entry.proofs.length > 0 ? (
                <p className="mt-3 flex flex-wrap gap-2">
                  {entry.proofs.map((proof) => (
                    <a
                      key={proof.href}
                      href={proof.href}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-line px-3 py-1.5 font-mono text-[11px] tracking-widest text-signal uppercase no-underline"
                    >
                      {proof.label} ↗
                    </a>
                  ))}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
