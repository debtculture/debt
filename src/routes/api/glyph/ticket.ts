import { createFileRoute } from "@tanstack/react-router";
import { issueTicket } from "@/lib/glyph-api";

// A signed seed for the next Glyph Rain run. See src/lib/glyph-api.ts.
export const Route = createFileRoute("/api/glyph/ticket")({
  server: {
    handlers: {
      GET: async () => Response.json(await issueTicket(), { headers: { "Cache-Control": "no-store" } }),
    },
  },
});