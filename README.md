# Debt Culture HQ

The rebuilt debtculture.xyz: HQ, Arsenal, Holders, This Week, Record, Desk and About, with Play and Dossier in the footer. The matrix rain from the old site is a switch in the header: on by default on desktop, off on phones, with reduced motion or with data saver, and remembered per device.

It started as an app made in Grok's App Builder (October 2026). This branch keeps the site and removes the builder's scaffolding: sign-in, database, multiplayer, install page and preview bridge. The site never used any of it.

## Run it

Needs Node 22.12 or newer.

```
npm install
npm run dev          # local dev server
npm run typecheck
npm run build        # Vercel build (writes .vercel/output)
```

To run a production build on your own machine:

```
NITRO_PRESET=node-server npm run build
npm start            # serves .output on port 3000
```

## Where things live

- `src/data/schedule.ts`: the weekly Space. Change the day, time, length or label here and every page and post template follows.
- `src/data/record.ts`: the Record entries.
- `src/data/arsenal.json`: the Arsenal files. `src/data/media.ts` hides entries whose download points at the wrong video until it's fixed.
- `src/data/posts.ts`: the Desk post templates.
- `src/lib/hq.functions.ts`: the server calls (DexScreener market data and wallet balance lookups). If `HELIUS_API_KEY` is set on the server, balance lookups fall back to Helius when the public Solana RPC refuses.
- `src/data/rewards.ts`: the holder program. Tenure tiers, the minimum balance, bounties and their rewards, the lock rules, the monthly cap, and the public rewards ledger (`LEDGER`). Add a payout there, with its Streamflow link, and it shows on /holders.
- `src/lib/holders.functions.ts`: the holder receipt. Reads a wallet's $DEBT history from the chain and finds the last time its balance went down. Uses Helius when `HELIUS_API_KEY` is set (strongly recommended: the public Solana RPC rate-limits transaction reads, so receipts there often come back as a safe "held at least since" date instead of the full one).
- `src/game/glyph-sim.ts`: Glyph Rain itself, with no drawing. Deterministic on purpose (seeded random numbers, plain arithmetic), because the server replays every submitted run through it to check the score. `glyph-render.ts` draws it and `glyph-audio.ts` makes the sounds.
- `src/lib/glyph-api.ts` and `src/routes/api/glyph/*`: the leaderboard. Tickets (a signed seed per run), the replay check, and the monthly / all-time / contest boards. Storage is Upstash Redis: in Vercel, Storage → Marketplace → "Upstash for Redis" (free plan) → connect it to this project for Production and Preview. That sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`; nothing else is needed. Until then the game plays and the board says it opens soon. `GLYPH_STORE=memory` gives a throwaway in-process board for local testing.
- `src/data/contest.ts`: run a Glyph Rain contest by filling in `CONTEST` (id, title, prize, start and end); set it back to `null` afterwards. `HIDDEN_HANDLES` keeps a handle off the board.
- `src/lib/share.ts`: link-preview tags (the picture and title X, Telegram and Discord show).
- `vite.config.ts`: build setup, plus permanent redirects from the old site's `.html` pages.
