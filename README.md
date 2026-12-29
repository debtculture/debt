# Debt Culture HQ

The rebuilt debtculture.xyz: HQ, Arsenal, This Week, Record, Desk and About, with Play and Dossier in the footer.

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
- `src/lib/share.ts`: link-preview tags (the picture and title X, Telegram and Discord show).
- `vite.config.ts`: build setup, plus permanent redirects from the old site's `.html` pages.
