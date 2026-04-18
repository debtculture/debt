/* =============================================================================
   TOKEN GATING CONFIGURATION
   Centralized constants for wallet-based access control
   ============================================================================= */

const GATING_CONFIG = {
    // Minimum token requirements (in full token units, not raw)
    PROFILE_CREATE_MIN: 0,
    FORUM_COMMENT_MIN: 100000,
    FORUM_POST_MIN: 100000,
    GAME_SCORE_SUBMIT_MIN: 100000,
    VERIFIED_HOLDER_MIN: 250000,
    WHALE_ALERT_MIN: 9400000,
    
    // Token contract address
    TOKEN_MINT: '9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump'
};

const RANK_TIERS = [
    { rank: 'Civilian',    min: 0,           color: '#666666' },
    { rank: 'Initiate',    min: 100000,      color: '#ff9999' },
    { rank: 'Rebel',       min: 250000,      color: '#ff7777' },
    { rank: 'Insurgent',   min: 500000,      color: '#ff5555' },
    { rank: 'Operative',   min: 1000000,     color: '#ff3b3b' },
    { rank: 'Ghost',       min: 5000000,     color: '#cc0000' },
    { rank: 'Architect',   min: 10000000,    color: '#ffffff' },
    { rank: 'Sovereign',   min: 20000000,    color: '#ffd700' },
    { rank: 'Defiant',     min: 30000000,    color: '#ff3b3b' }
];

function getRankFromBalance(balance) {
    for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
        if (balance >= RANK_TIERS[i].min) {
            return RANK_TIERS[i];
        }
    }
    return RANK_TIERS[0];
}

const FORUM_SECTIONS = [
    {
        id: 'general',
        label: 'General',
        icon: '📢',
        description: 'Open discussion for the rebellion.',
        readMin: 0,
        postMin: 100000,
        rankRequired: null,
        locked: false
    },
    {
        id: 'rebel-lounge',
        label: 'Rebel Lounge',
        icon: '🔴',
        description: 'For verified holders only. The real conversation happens here.',
        readMin: 250000,
        postMin: 250000,
        rankRequired: 'Rebel',
        locked: true
    },
    {
        id: 'intel-drop',
        label: 'Intel Drop',
        icon: '👁️',
        description: 'Operative-level intelligence. You are not ready.',
        readMin: 1000000,
        postMin: 1000000,
        rankRequired: 'Operative',
        locked: true
    }
];
