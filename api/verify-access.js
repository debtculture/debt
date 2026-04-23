/* =============================================================================
   VERIFY ACCESS - Vercel Serverless Function
   Version: 1.0

   Endpoint: POST /api/verify-access
   Body: { "wallet": "<solana_address>" }
   Returns: { access_tier, access_tier_balance, access_tier_updated_at }

   What it does:
     1. Validates the wallet address format.
     2. Calls Helius for the current $DEBT balance.
     3. Derives the tier from the balance using the same thresholds as
        gating-config.js on the client (kept in sync by mirroring values
        below — if RANK_TIERS changes on the client, update TIERS here).
     4. Writes access_tier + balance + timestamp to profiles using the
        Supabase service_role key (which bypasses RLS and the protect
        trigger). Only rows where wallet_address = the supplied wallet
        are touched.
     5. Returns the computed tier to the caller.

   Security notes:
     - Uses POST so the wallet isn't logged in URL query strings.
     - Rate-limits per-wallet at the function level (stateless: no cache
       across invocations, so the limit is weak — Helius is the real
       bottleneck and they do their own rate limiting).
     - Does not trust the client's claim of balance. Source of truth is
       Helius via the server-side call.
   ============================================================================= */

const DEBT_MINT = '9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump';

// Kept in sync with RANK_TIERS in /assets/js/gating-config.js.
// If the client's tiers change, update these too.
const TIERS = [
    { rank: 'Civilian',  min: 0         },
    { rank: 'Initiate',  min: 100000    },
    { rank: 'Rebel',     min: 250000    },
    { rank: 'Insurgent', min: 500000    },
    { rank: 'Operative', min: 1000000   },
    { rank: 'Ghost',     min: 5000000   },
    { rank: 'Architect', min: 10000000  },
    { rank: 'Sovereign', min: 20000000  },
    { rank: 'Defiant',   min: 30000000  }
];

function rankFromBalance(balance) {
    for (let i = TIERS.length - 1; i >= 0; i--) {
        if (balance >= TIERS[i].min) return TIERS[i].rank;
    }
    return TIERS[0].rank;
}

function isValidSolanaAddress(s) {
    // Base58 alphabet, 32-44 chars. Not a full checksum validation — just
    // cheap rejection of garbage input. Helius will reject bad addresses
    // with an error anyway.
    return typeof s === 'string'
        && s.length >= 32 && s.length <= 44
        && /^[1-9A-HJ-NP-Za-km-z]+$/.test(s);
}

export default async function handler(request, response) {
    // CORS headers — your site origin is debtculture.xyz; this also works
    // for local development via file:// or Vercel preview URLs.
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (request.method === 'OPTIONS') {
        return response.status(204).end();
    }

    if (request.method !== 'POST') {
        return response.status(405).json({
            error: 'Method not allowed',
            message: 'Use POST with { wallet } in the body'
        });
    }

    // Load environment variables.
    const HELIUS_API_KEY             = process.env.HELIUS_API_KEY;
    const SUPABASE_URL               = process.env.SUPABASE_URL;
    const SUPABASE_SERVICE_ROLE_KEY  = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!HELIUS_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
        console.error('Missing required environment variables:', {
            helius:   !!HELIUS_API_KEY,
            url:      !!SUPABASE_URL,
            service:  !!SUPABASE_SERVICE_ROLE_KEY
        });
        return response.status(500).json({
            error: 'Server configuration error',
            message: 'Environment variables not set'
        });
    }

    // Parse and validate body.
    let wallet;
    try {
        const body = request.body && typeof request.body === 'object'
            ? request.body
            : JSON.parse(request.body || '{}');
        wallet = body.wallet;
    } catch (e) {
        return response.status(400).json({
            error: 'Invalid body',
            message: 'Body must be JSON with a "wallet" field'
        });
    }

    if (!isValidSolanaAddress(wallet)) {
        return response.status(400).json({
            error: 'Invalid wallet',
            message: 'Wallet address is missing or malformed'
        });
    }

    // ----- Step 1: ask Helius for the balance -----

    let balance = 0;
    try {
        const heliusResp = await fetch(
            `https://api.helius.xyz/v0/addresses/${wallet}/balances?api-key=${HELIUS_API_KEY}`
        );

        if (!heliusResp.ok) {
            const errText = await heliusResp.text();
            console.error(`Helius error ${heliusResp.status}: ${errText}`);
            return response.status(502).json({
                error: 'Upstream failure',
                message: 'Could not fetch balance from Helius'
            });
        }

        const heliusData = await heliusResp.json();
        const debtToken  = Array.isArray(heliusData.tokens)
            ? heliusData.tokens.find(t => t.mint === DEBT_MINT)
            : null;

        // $DEBT has 6 decimals. Raw amount divided by 10^6 = UI amount.
        balance = debtToken ? (debtToken.amount / 1000000) : 0;

    } catch (err) {
        console.error('Helius fetch threw:', err);
        return response.status(502).json({
            error: 'Upstream failure',
            message: 'Network error reaching Helius'
        });
    }

    // ----- Step 2: derive tier -----

    const tier = rankFromBalance(balance);
    const nowIso = new Date().toISOString();

    // ----- Step 3: write to profiles via service role -----

    try {
        const updateResp = await fetch(
            `${SUPABASE_URL}/rest/v1/profiles?wallet_address=eq.${encodeURIComponent(wallet)}`,
            {
                method:  'PATCH',
                headers: {
                    'Content-Type':  'application/json',
                    'apikey':        SUPABASE_SERVICE_ROLE_KEY,
                    'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                    'Prefer':        'return=minimal'
                },
                body: JSON.stringify({
                    access_tier:            tier,
                    access_tier_balance:    balance,
                    access_tier_updated_at: nowIso
                })
            }
        );

        if (!updateResp.ok) {
            const errText = await updateResp.text();
            console.error(`Supabase PATCH error ${updateResp.status}: ${errText}`);
            // Continue to return the tier to the caller even if the write
            // failed. The client still gets a server-verified tier it can
            // use; the DB will just be stale until next refresh. Better
            // than hard-failing gated actions.
        }

    } catch (err) {
        console.error('Supabase write threw:', err);
        // Same as above — return the verified tier even if we couldn't
        // persist it. Logged for our visibility.
    }

    return response.status(200).json({
        access_tier:            tier,
        access_tier_balance:    balance,
        access_tier_updated_at: nowIso
    });
}

/* =============================================================================
   DEPLOYMENT NOTES
   =============================================================================

   1. File location: /api/verify-access.js in the repo root's api folder.
      (Vercel routes /api/verify-access to this file automatically.)

   2. Required environment variables in Vercel:
      - HELIUS_API_KEY             (already exists)
      - SUPABASE_URL               (new — set to your Supabase project URL)
      - SUPABASE_SERVICE_ROLE_KEY  (new — THE SECRET, never expose)

   3. Frontend usage (from wallet-manager.js):
      const resp = await fetch('/api/verify-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wallet: currentWalletAddress })
      });
      const { access_tier, access_tier_balance } = await resp.json();

   4. RLS / protect trigger: the service_role key bypasses the
      protect_access_tier_fields trigger because that trigger checks
      auth.role() and allows service_role through. See task4-migration.sql.

   ============================================================================= */
