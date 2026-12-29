import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { categories, media, type MediaCategory } from "@/data/media";
import { cn } from "@/lib/cn";
import { shareMeta } from "@/lib/share";

const DESCRIPTION = "The Debt Culture arsenal: stills, memes, GIFs and video. Free to download and post. No wallet needed.";

export const Route = createFileRoute("/arsenal/")({
  component: ArsenalPage,
  head: () => ({
    meta: [
      { title: "Arsenal — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "Arsenal — DEBT", description: DESCRIPTION, path: "/arsenal" }),
    ],
  }),
});

function ArsenalPage() {
  const [filter, setFilter] = useState<"all" | MediaCategory>("all");
  const [q, setQ] = useState("");
  const items = useMemo(() => {
    const query = q.trim().toLowerCase();
    return media.filter((item) => {
      if (filter !== "all" && item.category !== filter) return false;
      if (query && !item.title.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [filter, q]);

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Arsenal"
        title="The stacks."
        lede="The culture's media library. View it, take it, post it."
      />
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Media type">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={filter === cat.id}
              onClick={() => setFilter(cat.id)}
              className={cn(
                "shrink-0 border px-3 py-2 font-mono text-xs tracking-widest uppercase",
                filter === cat.id ? "border-signal text-fg" : "border-line text-muted",
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="sr-only">Search the arsenal</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search titles"
            className="w-full border border-line bg-surface px-3 py-2 text-fg outline-none md:w-64"
          />
        </label>
      </div>
      <p className="font-mono text-xs tracking-wide text-muted">
        {items.length} files
      </p>
      {items.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-muted">Nothing under that name. Try a shorter word.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.slug}>
              <Link to="/arsenal/$slug" params={{ slug: item.slug }} className="group block no-underline">
                <div className="relative aspect-square overflow-hidden border border-line bg-surface">
                  <img
                    src={item.src}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-2 left-2 bg-bg/85 px-2 py-1 font-mono text-xs tracking-widest text-muted uppercase">
                    {item.category}
                  </span>
                </div>
                <p className="mt-2 text-sm text-fg group-hover:text-signal">{item.title}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
