import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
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
      { name: "theme-color", content: "#090a0c" },
      ...shareMeta({
        title: "DEBT — Don't Ever Believe Them",
        description:
          "Debt Culture HQ: the files, the weekly room, and the record. No wallet needed.",
      }),
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400;6..72,550&display=swap",
      },
    ],
  }),
  component: () => (
    <html lang="en" suppressHydrationWarning>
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
