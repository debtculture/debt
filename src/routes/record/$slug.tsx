import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect } from "react";
import { getRecord } from "@/data/record";
import { useHq } from "@/lib/hq-store";
import { shareMeta } from "@/lib/share";

export const Route = createFileRoute("/record/$slug")({
  component: RecordPage,
  // Unknown slugs 404 before render, so the server sends a real 404.
  loader: ({ params }) => {
    if (!getRecord(params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const entry = getRecord(params.slug);
    const title = entry ? `${entry.title} — DEBT Record` : "Missing entry — DEBT";
    const description = entry?.summary ?? "That entry is not in the record.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        ...shareMeta({ title, description, image: entry?.images?.[0]?.src, path: `/record/${params.slug}` }),
      ],
    };
  },
});

function RecordPage() {
  const { slug } = Route.useParams();
  const entry = getRecord(slug);
  const noteRecord = useHq((s) => s.noteRecord);
  useEffect(() => {
    if (entry) noteRecord(entry.slug);
  }, [entry, noteRecord]);
  if (!entry) throw notFound();

  return (
    <article className="mx-auto max-w-2xl">
      <p className="font-mono text-xs tracking-stamp text-signal uppercase">
        {entry.kicker} · {entry.kind}
      </p>
      <p className="mt-3 font-mono text-xs text-muted">
        {entry.current ? <span className="live-dot bg-signal-dim px-2 py-1 text-fg uppercase">Now · in motion</span> : entry.date}
      </p>
      <h1 className="glitch mt-4 font-serif text-5xl leading-[0.95] uppercase" data-text={entry.title}>
        {entry.title}
      </h1>
      <p className="mt-4 text-lg text-muted">{entry.summary}</p>
      {entry.images?.length ? (
        <div className={entry.images.length > 1 ? "mt-8 grid gap-4 sm:grid-cols-2" : "mt-8 max-w-md"}>
          {entry.images.map((pic) => (
            <a key={pic.src} href={pic.src} target="_blank" rel="noreferrer" className="block no-underline">
              <img
                src={pic.src}
                alt={pic.alt}
                className="w-full border border-signal/50 bg-bg shadow-[0_0_50px_-15px_rgb(255_59_59/0.7)]"
              />
            </a>
          ))}
        </div>
      ) : null}
      <div className="mt-8 space-y-4 border-t border-line pt-8">
        {entry.body.map((paragraph) => (
          <p key={paragraph.slice(0, 32)}>{paragraph}</p>
        ))}
      </div>
      {entry.proofs.length > 0 ? (
        <p className="mt-6 flex flex-wrap gap-4 font-mono text-xs tracking-widest uppercase">
          {entry.proofs.map((proof) => (
            <a
              key={proof.href}
              href={proof.href}
              target="_blank"
              rel="noreferrer"
              className="border border-line px-3 py-1.5 text-signal no-underline"
            >
              {proof.label} ↗
            </a>
          ))}
        </p>
      ) : null}
      <Link to="/record" className="mt-10 inline-block font-mono text-xs tracking-widest text-muted uppercase no-underline">
        All entries
      </Link>
    </article>
  );
}
