import { createFileRoute } from "@tanstack/react-router";
import { readBoard } from "@/lib/glyph-api";

// The Glyph Rain leaderboards: this month, all time, and a contest if one is on.
export const Route = createFileRoute("/api/glyph/board")({
  server: {
    handlers: {
      GET: async () => {
        const board = await readBoard();
        const cache = board.ok
          ? "public, max-age=10, s-maxage=10, stale-while-revalidate=30"
          : "public, max-age=30, s-maxage=30";
        return Response.json(board, { headers: { "Cache-Control": cache } });
      },
    },
  },
});