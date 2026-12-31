import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

/**
 * Old debtculture.xyz pages, sent to their nearest HQ page so shared links
 * and search results keep working after the switch.
 */
const legacyPages: Record<string, string> = {
  "/index.html": "/",
  "/arsenal.html": "/arsenal",
  "/litepaper.html": "/about",
  "/merch.html": "/about",
  "/tools.html": "/desk",
  "/games.html": "/play",
  "/games/trivia.html": "/play/trivia",
  "/games/matrix-dodger.html": "/play/dodger",
  "/community.html": "/",
  "/forums.html": "/",
  "/post.html": "/",
  "/profile.html": "/",
  "/trivia-admin.html": "/",
};

const permanent = (to: string) => ({ redirect: { to, status: 301 as const } });

const routeRules = {
  ...Object.fromEntries(Object.entries(legacyPages).map(([from, to]) => [from, permanent(to)])),
  "/games/**": permanent("/play"),
};

export default defineConfig(({ command, isPreview }) => ({
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    ...(command === "build" || isPreview
      ? [
          nitro({
            // Vercel in deploys; set NITRO_PRESET=node-server to run a build locally.
            preset: process.env.NITRO_PRESET || "vercel",
            routeRules,
          }),
        ]
      : []),
    viteReact(),
  ],
}));