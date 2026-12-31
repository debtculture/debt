import { createRootRoute, HeadContent, Link, Outlet, Scripts } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { shareMeta } from "@/lib/share";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "DEBT — Don't Ever Believe Them" },
      {
        name: "description",
        content:
          "Debt Culture HQ. A Solana culture built around one sentence: Don't Ever Believe Them. Archive, week, desk, and a room that does not require a wallet.",
      },
      { name: "theme-color", content: "#0a0a0b" },
      ...shareMeta({
        title: "DEBT — Don't Ever Believe Them",
        description:
          "Debt Culture HQ: free memes and videos, live Spaces on X, holder rewards, and a record with receipts. No wallet needed.",
      }),
    ],
    links: [
      {
        rel: "icon",
        type: "image/png",
        href: "https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto,w_64,h_64/v1748445162/d53de7cc-4e1a-4f44-99c0-4442b755faed_oylcn6.png",
      },
      {
        rel: "apple-touch-icon",
        href: "https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto,w_180,h_180/v1748445162/d53de7cc-4e1a-4f44-99c0-4442b755faed_oylcn6.png",
      },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: appCss },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap",
      },
    ],
  }),
  notFoundComponent: NotFound,
  component: () => (    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <Shell>
          <Outlet />
        </Shell>
        <Scripts />
      </body>
    </html>
  ),
});

function NotFound() {
  return (
    <div className="max-w-2xl py-10">
      <p className="font-mono text-xs tracking-stamp text-signal uppercase">404 · Not on file</p>
      <h1 className="glitch mt-4 font-serif text-5xl leading-none uppercase md:text-6xl" data-text="Nothing here.">
        Nothing here.
      </h1>
      <p className="mt-5 text-lg text-muted">
        That page isn't on file. It may have moved, or it was never real. Don't ever believe a broken link.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className="bg-signal px-5 py-3.5 font-mono text-xs tracking-widest text-paper uppercase no-underline">
          Back to HQ
        </Link>
        <Link to="/record" className="border border-line px-5 py-3.5 font-mono text-xs tracking-widest uppercase no-underline">
          The Record
        </Link>
      </div>
    </div>
  );
}