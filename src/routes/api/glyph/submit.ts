import { createFileRoute } from "@tanstack/react-router";
import { clientIp, submitRun } from "@/lib/glyph-api";

const STATUS: Record<string, number> = {
  offline: 503,
  store: 503,
  "slow-down": 429,
  "already-submitted": 409,
};

// Checks a finished run by replaying it, then records the score.
export const Route = createFileRoute("/api/glyph/submit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers = { "Cache-Control": "no-store" };
        if (Number(request.headers.get("content-length") || 0) > 1_000_000) {
          return Response.json({ ok: false, error: "bad-request" }, { status: 413, headers });
        }
        let body: unknown = null;
        try {
          body = await request.json();
        } catch {
          body = null;
        }
        const result = await submitRun(body, clientIp(request));
        const status = result.ok ? 200 : (STATUS[result.error] ?? 400);
        return Response.json(result, { status, headers });
      },
    },
  },
});