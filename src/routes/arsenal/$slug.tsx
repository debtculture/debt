import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { getMedia, inlineUrl, related } from "@/data/media";
import { useHq } from "@/lib/hq-store";
import { shareMeta } from "@/lib/share";

export const Route = createFileRoute("/arsenal/$slug")({
  component: ArsenalItemPage,
  // Unknown slugs 404 before render, so the server sends a real 404.
  loader: ({ params }) => {
    if (!getMedia(params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const item = getMedia(params.slug);
    const title = item ? `${item.title} — DEBT Arsenal` : "Missing file — DEBT";
    const description = item
      ? `${item.title}, from the Debt Culture arsenal. Free to download and post.`
      : "That file is not in the arsenal.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        // The item's own picture (a still, or a video's thumbnail), so a pasted link shows it.
        ...shareMeta({ title, description, image: item?.src, path: `/arsenal/${params.slug}` }),
      ],
    };
  },
});

function ArsenalItemPage() {
  const { slug } = Route.useParams();
  const item = getMedia(slug);
  const noteDownload = useHq((s) => s.noteDownload);
  const [copied, setCopied] = useState<string | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);
  if (!item) throw notFound();
  const play = inlineUrl(item);
  const more = related(item);

  async function copy(text: string, label: string) {
    const ok = await copyText(text);
    if (ok) {
      setCopied(label);
      setFallback(null);
      return;
    }
    setCopied("Select the text below.");
    setFallback(text);
  }

  const post = `${item.title}\n\nDon't Ever Believe Them.\n\n${typeof window !== "undefined" ? window.location.href : ""}`;

  return (
    <article className="grid gap-8 md:grid-cols-[1.3fr_0.7fr]">
      <div className="border border-line bg-surface">
        {item.category === "video" ? (
          <video
            controls
            playsInline
            poster={item.src}
            src={play}
            className="aspect-square w-full bg-bg object-contain md:aspect-video"
          />
        ) : (
          <img src={item.src} alt={item.title} className="w-full object-contain" />
        )}
      </div>
      <div>
        <p className="font-mono text-xs tracking-stamp text-signal uppercase">{item.category}</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">{item.title}</h1>
        <p className="mt-4 text-muted">
          Download the file and attach it yourself. Sharing the link does not attach the picture.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <a
            href={item.download}
            download
            onClick={() => noteDownload()}
            className="bg-signal px-4 py-3 text-center font-mono text-xs tracking-widest text-paper uppercase no-underline"
          >
            Download
          </a>
          <button
            type="button"
            className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase"
            onClick={() => void copy(window.location.href, "Link copied")}
          >
            Copy link
          </button>
          <button
            type="button"
            className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase"
            onClick={() => void copy(post, "Post copied")}
          >
            Copy post text
          </button>
          <a
            className="border border-line px-4 py-3 text-center font-mono text-xs tracking-widest uppercase no-underline"
            href={item.src}
            target="_blank"
            rel="noreferrer"
          >
            Open original
          </a>
          <button
            type="button"
            className="border border-line px-4 py-3 font-mono text-xs tracking-widest uppercase"
            onClick={() => {
              const url = window.location.href;
              const share = `https://x.com/intent/post?text=${encodeURIComponent(`${item.title} — Don't Ever Believe Them.`)}&url=${encodeURIComponent(url)}`;
              window.open(share, "_blank", "noopener,noreferrer");
            }}
          >
            Share on X
          </button>
        </div>
        {copied ? <p className="mt-3 font-mono text-xs text-muted">{copied}</p> : null}
        {fallback ? (
          <textarea
            readOnly
            value={fallback}
            className="mt-3 w-full border border-line bg-bg p-3 font-mono text-xs text-fg"
            rows={4}
            onFocus={(e) => e.currentTarget.select()}
          />
        ) : null}
        <Link to="/arsenal" className="mt-8 inline-block font-mono text-xs tracking-widest text-muted uppercase no-underline">
          Back to the stacks
        </Link>
      </div>
      {more.length > 0 ? (
        <section className="md:col-span-2">
          <h2 className="font-serif text-2xl">Same drawer</h2>
          <ul className="mt-4 grid grid-cols-3 gap-3">
            {more.map((other) => (
              <li key={other.slug}>
                <Link to="/arsenal/$slug" params={{ slug: other.slug }} className="no-underline">
                  <img src={other.src} alt="" className="aspect-square w-full border border-line object-cover" />
                  <p className="mt-2 text-sm text-fg">{other.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
