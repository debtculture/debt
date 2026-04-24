/* =============================================================================
   GAMES PAGE LOGIC
   Version: 2.1 — added Trivia (Season) leaderboard tab
   ============================================================================= */

// =================================================================================
// --- INITIALIZATION ---
// =================================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await window.initializeWalletManager();
    loadHighScores();
    loadLeaderboard('matrix-dodger');
    setupLeaderboardTabs();
    initTriviaCardState();
});

// =================================================================================
// --- HIGH SCORES (FROM SUPABASE) ---
// =================================================================================

async function loadHighScores() {
    const games = [
        { name: 'matrix-dodger',    elementId: 'matrix-high-score',     localKey: 'matrixDodgerHighScore' },
        { name: 'debt-clock-racer', elementId: 'debt-clock-high-score', localKey: 'debtClockHighScore' }
    ];

    for (const game of games) {
        const el = document.getElementById(game.elementId);
        if (!el) continue;

        try {
            const supabaseClient = window.getSupabaseClient();
            const { data: scores } = await supabaseClient
                .from('game_scores')
                .select('score, player_name, profiles(username)')
                .eq('game_name', game.name)
                .order('score', { ascending: false })
                .limit(1);

            if (scores && scores.length > 0) {
                const top = scores[0];
                const playerName = top.profiles?.username || top.player_name || 'Anonymous';
                el.textContent = `${top.score.toLocaleString()} (${playerName})`;
            } else {
                el.textContent = '0';
            }
        } catch (error) {
            console.error(`Error loading high score for ${game.name}:`, error);
            el.textContent = localStorage.getItem(game.localKey) || '0';
        }
    }
}

// =================================================================================
// --- LEADERBOARD SYSTEM ---
// =================================================================================

async function loadLeaderboard(gameName) {
    const leaderboardContent = document.getElementById('leaderboard-content');
    leaderboardContent.innerHTML = '<div class="leaderboard-loading"><p>Loading leaderboard...</p></div>';

    // Trivia uses a different backend (dedicated RPC function, sum of
    // weekly scores across the current season). Branch out.
    if (gameName === 'trivia') {
        await loadTriviaSeasonLeaderboard();
        return;
    }

    try {
        const supabaseClient = window.getSupabaseClient();

        const { data: scores, error } = await supabaseClient
           .from('game_scores')
           .select(`
               score,
               player_name,
               profiles (username, wallet_address, lifetime_xp)
           `)
           .eq('game_name', gameName)
           .order('score', { ascending: false });

       const seen = new Set();
       const unique = (scores || []).filter(row => {
           const key = row.profiles?.wallet_address || row.player_name;
           if (seen.has(key)) return false;
           seen.add(key);
           return true;
       }).slice(0, 10);

        if (error) throw error;
        renderLeaderboard(unique);

    } catch (error) {
        console.error('Failed to load leaderboard:', error);
        leaderboardContent.innerHTML = `
            <div class="leaderboard-empty">
                <p>Leaderboard coming soon! Play games to set the first scores.</p>
            </div>
        `;
    }
}

function renderLeaderboard(scores) {
    const leaderboardContent = document.getElementById('leaderboard-content');

    if (!scores || scores.length === 0) {
        leaderboardContent.innerHTML = `
            <div class="leaderboard-empty">
                <p>No scores yet. Be the first to play!</p>
            </div>
        `;
        return;
    }

    const html = scores.map((scoreData, index) => {
        const rank = index + 1;
        const playerName = scoreData.profiles?.username || scoreData.player_name || 'Anonymous';
        const playerXp = scoreData.profiles?.lifetime_xp || 0;
        const playerLevel = typeof xpToLevel === 'function' ? xpToLevel(playerXp) : null;
        const levelBadge = playerLevel ? `<span class="lb-level-badge">Lv.${playerLevel}</span>` : '';
        const score = scoreData.score;

        let rankDisplay = rank;
        if (rank === 1) rankDisplay = '🥇 ' + rank;
        else if (rank === 2) rankDisplay = '🥈 ' + rank;
        else if (rank === 3) rankDisplay = '🥉 ' + rank;

        const rankClass = rank <= 3 ? `rank-${rank}` : '';

        return `
            <div class="leaderboard-row ${rankClass}">
                <div class="rank-col">${rankDisplay}</div>
                <div class="player-col">${
                   scoreData.profiles?.wallet_address
                       ? `<a href="profile.html?user=${scoreData.profiles.wallet_address}" style="color:inherit;text-decoration:none;">${playerName}</a>`
                       : playerName
               } ${levelBadge}</div>
                <div class="score-col">${score.toLocaleString()}</div>
            </div>
        `;
    }).join('');

    leaderboardContent.innerHTML = html;
}

// =================================================================================
// --- TRIVIA SEASON LEADERBOARD (different data source) ---
// =================================================================================

async function loadTriviaSeasonLeaderboard() {
    const leaderboardContent = document.getElementById('leaderboard-content');

    try {
        const supabaseClient = window.getSupabaseClient();
        const { data, error } = await supabaseClient.rpc('get_trivia_leaderboards', {
            p_session_id: null,
            p_season_id: null
        });
        if (error) throw error;

        const rows = (data && data.seasonal) || [];
        renderTriviaLeaderboard(rows);
    } catch (error) {
        console.error('Failed to load trivia leaderboard:', error);
        leaderboardContent.innerHTML = `
            <div class="leaderboard-empty">
                <p>No trivia scores yet this season. First Thursday opens the books.</p>
            </div>
        `;
    }
}

function renderTriviaLeaderboard(rows) {
    const leaderboardContent = document.getElementById('leaderboard-content');

    if (!rows || rows.length === 0) {
        leaderboardContent.innerHTML = `
            <div class="leaderboard-empty">
                <p>No trivia scores yet this season. First Thursday opens the books.</p>
            </div>
        `;
        return;
    }

    const top10 = rows.slice(0, 10);

    const html = top10.map((row, index) => {
        const rank = index + 1;
        const playerName  = row.username || 'Anonymous';
        const playerLevel = typeof xpToLevel === 'function' ? xpToLevel(row.lifetime_xp || 0) : null;
        const levelBadge  = playerLevel ? `<span class="lb-level-badge">Lv.${playerLevel}</span>` : '';
        const weeks       = row.weeks_played || 0;
        const score       = row.total_score || 0;

        let rankDisplay = rank;
        if (rank === 1) rankDisplay = '🥇 ' + rank;
        else if (rank === 2) rankDisplay = '🥈 ' + rank;
        else if (rank === 3) rankDisplay = '🥉 ' + rank;

        const rankClass = rank <= 3 ? `rank-${rank}` : '';

        return `
            <div class="leaderboard-row ${rankClass}">
                <div class="rank-col">${rankDisplay}</div>
                <div class="player-col">
                    ${row.wallet_address
                        ? `<a href="profile.html?user=${row.wallet_address}" style="color:inherit;text-decoration:none;">${playerName}</a>`
                        : playerName} ${levelBadge}
                    <span style="color:#888;font-size:0.8rem;margin-left:6px;">&middot; ${weeks} wk${weeks === 1 ? '' : 's'}</span>
                </div>
                <div class="score-col">${score}</div>
            </div>
        `;
    }).join('');

    leaderboardContent.innerHTML = html;
}

function setupLeaderboardTabs() {
    const tabs = document.querySelectorAll('.leaderboard-tab');

    tabs.forEach(tab => {
        if (!tab.classList.contains('disabled')) {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                const gameName = tab.dataset.game;
                if (gameName) loadLeaderboard(gameName);
            });
        }
    });
}

// =================================================================================
// --- SCORE SUBMISSION ---
// =================================================================================

/**
 * Submits a score, awards XP (including daily first-game bonus), and returns
 * a result object used by the game page to display feedback.
 *
 * Returns false on any gate failure or error.
 * Returns a result object on success: { success, xpEarned, isPersonalBest,
 *   isDailyBonus, dailyBonusXp, level, levelTitle, xpTotal, progressPct }
 */
async function submitScore(gameName, score, playerName = null) {
    try {
        const supabaseClient = window.getSupabaseClient();
        const userWallet = localStorage.getItem('walletAddress');

        if (!userWallet) {
            alert('Please connect your wallet to submit scores.');
            return false;
        }

        // Fetch profile including XP fields
        const { data: profile } = await supabaseClient
            .from('profiles')
            .select('id, username, lifetime_xp, last_game_xp_date, daily_game_xp, daily_game_xp_date, pb_bonus_awarded_today')
            .eq('wallet_address', userWallet)
            .single();
       
        if (!profile) {
            alert('Please create a profile to submit scores.');
            return false;
        }

        // Token gating — server-verified tier (Task 4).
        // Uses 2-minute cache for speed; first submit pays Helius latency.
        const tierData = await window.verifyAccessTier();
        const minRank  = 'Initiate';  // matches GATING_CONFIG.GAME_SCORE_SUBMIT_MIN (100k)
        if (!window.hasAccessTier(minRank)) {
            const currentTier = tierData?.access_tier || 'Civilian';
            const currentBal  = tierData?.access_tier_balance || 0;
            alert(`You need ${minRank} rank or higher (${GATING_CONFIG.GAME_SCORE_SUBMIT_MIN.toLocaleString()} $DEBT) to submit scores.\nYour tier: ${currentTier} (${Math.floor(currentBal).toLocaleString()} $DEBT).`);
            return false;
        }

        // Check personal best BEFORE inserting so we don't compare against this score.
        // maybeSingle returns null (no error) when there are no rows, which is correct
        // for first-ever submission on a game.
        const { data: existingBest } = await supabaseClient
            .from('game_scores')
            .select('score')
            .eq('game_name', gameName)
            .eq('player_id', profile.id)
            .order('score', { ascending: false })
            .limit(1)
            .maybeSingle();

        const isPersonalBest = !existingBest || score > existingBest.score;

        // Insert score
        const { error } = await supabaseClient
            .from('game_scores')
            .insert({
                game_name: gameName,
                score: score,
                player_id: profile.id,
                player_name: profile.username
            });

        if (error) throw error;

        // If progression config isn't loaded, return minimal success
        if (typeof PROGRESSION_CONFIG === 'undefined') {
            return {
                success: true,
                xpEarned: 0,
                isPersonalBest,
                isDailyBonus: false,
                dailyBonusXp: 0,
                level: 1,
                levelTitle: '',
                xpTotal: profile.lifetime_xp || 0,
                progressPct: 0
            };
        }

        // Calculate XP earned — base session XP is capped per UTC day.
        const today = new Date().toISOString().split('T')[0];

        // Reset daily session counter on new UTC day.
        const dailySoFar = (profile.daily_game_xp_date === today)
            ? (profile.daily_game_xp || 0)
            : 0;

        const cap = PROGRESSION_CONFIG.xp.dailySessionXpCap || 25;
        const sessionXpUncapped = PROGRESSION_CONFIG.xp.gameSession;
        const sessionXpAllowed = Math.max(0, Math.min(sessionXpUncapped, cap - dailySoFar));
        const hitCap = sessionXpAllowed < sessionXpUncapped;

        // Personal best bonus — capped to once per GAME per UTC day.
        // Stored as { gameName: dateAwarded } so PBs on different games on the same day both pay.
        const pbHistory = profile.pb_bonus_awarded_today || {};
        const pbAlreadyAwardedToday = pbHistory[gameName] === today;
        const eligibleForPb = isPersonalBest && !pbAlreadyAwardedToday;
        const pbBonus = eligibleForPb ? PROGRESSION_CONFIG.xp.personalBest : 0;

        // Daily first-play bonus — once per day across all games.
        const isDailyBonus = profile.last_game_xp_date !== today;
        const firstPlayBonus = isDailyBonus ? PROGRESSION_CONFIG.xp.dailyBonus : 0;

        const xpEarned = sessionXpAllowed + pbBonus + firstPlayBonus;
        const newXpTotal = (profile.lifetime_xp || 0) + xpEarned;

        // Write everything back.
        const updatedPbHistory = eligibleForPb
            ? { ...pbHistory, [gameName]: today }
            : pbHistory;

        const profileUpdate = {
            lifetime_xp:             newXpTotal,
            daily_game_xp:           dailySoFar + sessionXpAllowed,
            daily_game_xp_date:      today,
            pb_bonus_awarded_today:  updatedPbHistory
        };
        if (isDailyBonus) profileUpdate.last_game_xp_date = today;
       
        await supabaseClient
            .from('profiles')
            .update(profileUpdate)
            .eq('id', profile.id);

       // Write season points — first play of this specific game today (UTC), on leaderboard-eligible games only.
        const LEADERBOARD_GAMES = ['matrix-dodger', 'debt-clock-racer'];
        if (LEADERBOARD_GAMES.includes(gameName)) {
            try {
                const todayStart = new Date();
                todayStart.setUTCHours(0, 0, 0, 0);

                const { data: existingTodayPoint } = await supabaseClient
                    .from('season_points')
                    .select('id')
                    .eq('wallet_address', userWallet)
                    .eq('source', 'daily_play_' + gameName)
                    .gte('earned_at', todayStart.toISOString())
                    .limit(1)
                    .maybeSingle();

                if (!existingTodayPoint) {
                    const { data: activeSeason } = await supabaseClient
                        .from('seasons')
                        .select('id')
                        .eq('is_active', true)
                        .limit(1)
                        .maybeSingle();

                    if (activeSeason) {
                        await supabaseClient
                            .from('season_points')
                            .insert({
                                wallet_address: userWallet,
                                season_id: activeSeason.id,
                                points: 1,
                                point_type: 'activity',
                                source: 'daily_play_' + gameName
                            });
                    }
                }
            } catch (e) {
                console.error('Season points write failed:', e);
                // Don't fail the whole submission over this.
            }
        }

        // Calculate level data for feedback display
        const newLevel  = typeof xpToLevel    === 'function' ? xpToLevel(newXpTotal)    : 1;
        const levelTitle = typeof getLevelTitle === 'function' ? getLevelTitle(newLevel)  : '';

        let progressPct = 0;
        const t = PROGRESSION_CONFIG.levelThresholds;
        for (let i = 0; i < t.length - 1; i++) {
            if (newLevel >= t[i].level && newLevel < t[i + 1].level) {
                progressPct = Math.min(
                    100,
                    Math.floor(((newXpTotal - t[i].xp) / (t[i + 1].xp - t[i].xp)) * 100)
                );
                break;
            }
        }

        console.log(`Score submitted. +${xpEarned} XP. Personal best: ${isPersonalBest}. Daily bonus: ${isDailyBonus}`);

        return {
            success:      true,
            xpEarned,
            isPersonalBest,
            pbAlreadyAwardedToday,
            isDailyBonus,
            dailyBonusXp: isDailyBonus ? PROGRESSION_CONFIG.xp.dailyBonus : 0,
            hitCap,
            sessionXpAllowed,
            level:        newLevel,
            levelTitle,
            xpTotal:      newXpTotal,
            progressPct
        };

    } catch (error) {
        console.error('Error submitting score:', error);
        return false;
    }
}

window.submitScore = submitScore;

// =================================================================================
// --- XP FEEDBACK DISPLAY ---
// Called from game pages after a successful score submission.
// Replaces the submission form with the XP earned panel.
// =================================================================================

function showXPFeedback(container, result) {
    // Differentiate: "Personal Best!" vs "Personal Best (no bonus — already earned today)"
    const pbRow = result.isPersonalBest
        ? (result.pbAlreadyAwardedToday
            ? `<div style="color:#aaa;font-size:0.8rem;margin-top:4px;">&#9733; Personal Best — bonus already earned today</div>`
            : `<div style="color:#ffcc00;font-size:0.8rem;margin-top:4px;">&#9733; Personal Best! +15 XP bonus</div>`)
        : '';

    const dailyRow = result.isDailyBonus
        ? `<div style="color:#55ff99;font-size:0.75rem;margin-top:3px;">Includes +${result.dailyBonusXp} first game of the day bonus</div>`
        : '';

    const capRow = result.hitCap
        ? `<div style="color:#ffcc00;font-size:0.75rem;margin-top:3px;">Daily session XP cap reached (score still submitted)</div>`
        : '';

    container.innerHTML = `
        <div style="text-align:center;padding:14px 0;">
            <div style="font-size:1.8rem;font-weight:700;color:#ff5555;letter-spacing:0.02em;">+${result.xpEarned} XP</div>
            ${pbRow}
            ${dailyRow}
            ${capRow}
            <div style="margin-top:12px;font-size:0.85rem;color:#aaa;">
                Lv.<span style="color:#ff5555;font-weight:600;">${result.level}</span>
                <span style="color:#ccc;margin-left:4px;">${result.levelTitle}</span>
            </div>
            <div style="width:180px;height:4px;background:rgba(255,255,255,0.1);border-radius:2px;margin:6px auto 3px;">
                <div style="width:${result.progressPct}%;height:100%;background:#ff5555;border-radius:2px;"></div>
            </div>
            <div style="font-size:0.7rem;color:#666;">
                ${result.xpTotal.toLocaleString()} XP total &middot; ${result.progressPct}% to next tier
            </div>
        </div>
    `;
}

window.showXPFeedback = showXPFeedback;

// =================================================================================
// --- TRIVIA CARD STATE (live countdown + LIVE/REVEAL badge on games.html) ---
// =================================================================================

let triviaCardTickerId = null;

async function initTriviaCardState() {
    const card = document.getElementById('trivia-game-card');
    if (!card) return;   // page rendered without the trivia card, nothing to do

    // Try to fetch the most recent trivia session. We avoid creating one
    // from this page — creation is trivia.html's job. We just read.
    let sessionInfo = null;
    try {
        const supabaseClient = window.getSupabaseClient();
        const { data } = await supabaseClient
            .from('trivia_sessions')
            .select('week_start, window_closes_at, reveal_ends_at')
            .order('week_start', { ascending: false })
            .limit(1)
            .maybeSingle();
        sessionInfo = data;
    } catch (err) {
        console.error('Trivia card state fetch failed:', err);
    }

    updateTriviaCardState(sessionInfo);

    // Tick every second so the countdown stays live. Update the session
    // info every 30s in case state transitions (window open → closed, etc).
    let tickCount = 0;
    triviaCardTickerId = setInterval(async () => {
        tickCount++;

        // Re-fetch session every 30 ticks (30s) to catch state transitions.
        if (tickCount % 30 === 0) {
            try {
                const supabaseClient = window.getSupabaseClient();
                const { data } = await supabaseClient
                    .from('trivia_sessions')
                    .select('week_start, window_closes_at, reveal_ends_at')
                    .order('week_start', { ascending: false })
                    .limit(1)
                    .maybeSingle();
                if (data) sessionInfo = data;
            } catch { /* ignore, keep previous */ }
        }

        updateTriviaCardState(sessionInfo);
    }, 1000);
}

function updateTriviaCardState(sessionInfo) {
    const badge    = document.getElementById('trivia-state-badge');
    const label    = document.getElementById('trivia-stat-label');
    const value    = document.getElementById('trivia-status');
    if (!badge || !label || !value) return;

    const now = new Date();

    // State resolution: which of the 4 states are we in?
    // 1. No session ever created, or last session is fully past reveal → countdown to next Thursday noon ET
    // 2. In live window (now < window_closes_at) → LIVE badge + "Closes in"
    // 3. In reveal period (window_closes_at <= now < reveal_ends_at) → REVEAL badge + "Results close in"
    // 4. Between reveal end and next Thursday → countdown to next Thursday noon ET

    let state;
    let target;   // Date we're counting toward

    if (!sessionInfo) {
        state  = 'countdown';
        target = nextThursdayNoonEastern();
    } else {
        const windowClosesAt = new Date(sessionInfo.window_closes_at);
        const revealEndsAt   = new Date(sessionInfo.reveal_ends_at);

        if (now < windowClosesAt) {
            state  = 'live';
            target = windowClosesAt;
        } else if (now < revealEndsAt) {
            state  = 'reveal';
            target = revealEndsAt;
        } else {
            state  = 'countdown';
            target = nextThursdayNoonEastern();
        }
    }

    // Render state.
    if (state === 'live') {
        badge.style.display    = 'inline-block';
        badge.style.background = '#ff3333';
        badge.style.color      = '#fff';
        badge.style.boxShadow  = '0 0 10px rgba(255, 51, 51, 0.6)';
        badge.style.animation  = 'triviaBadgePulse 1.2s ease-in-out infinite';
        badge.textContent      = '🔴 LIVE';
        label.textContent      = 'Closes in:';
        value.textContent      = formatCountdown(target - now);
        value.style.color      = '#ff5555';
    } else if (state === 'reveal') {
        badge.style.display    = 'inline-block';
        badge.style.background = '#ffcc00';
        badge.style.color      = '#000';
        badge.style.boxShadow  = '0 0 10px rgba(255, 204, 0, 0.5)';
        badge.style.animation  = '';
        badge.textContent      = '📊 REVEAL';
        label.textContent      = 'Results close:';
        value.textContent      = formatCountdown(target - now);
        value.style.color      = '#ffcc00';
    } else {
        badge.style.display    = 'none';
        badge.style.animation  = '';
        label.textContent      = 'Opens in:';
        value.textContent      = formatCountdown(target - now);
        value.style.color      = '#fff';
    }
}

function formatCountdown(ms) {
    if (ms <= 0) return '00:00:00';
    const totalSec = Math.floor(ms / 1000);
    const days  = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins  = Math.floor((totalSec % 3600) / 60);
    const secs  = totalSec % 60;
    const pad = n => String(n).padStart(2, '0');
    if (days > 0) return `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

function nextThursdayNoonEastern() {
    // Same logic as trivia.js — find next Thursday noon in America/New_York.
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric', month: 'numeric', day: 'numeric',
        weekday: 'short'
    });

    for (let offset = 0; offset <= 8; offset++) {
        const probe = new Date(now.getTime() + offset * 86400000);
        const parts = fmt.formatToParts(probe).reduce((acc, p) => {
            if (p.type !== 'literal') acc[p.type] = p.value;
            return acc;
        }, {});

        if (parts.weekday === 'Thu') {
            const y = parseInt(parts.year, 10);
            const m = parseInt(parts.month, 10);
            const d = parseInt(parts.day, 10);
            const asIfEDT = new Date(Date.UTC(y, m - 1, d, 16, 0, 0));
            const tzName = new Intl.DateTimeFormat('en-US', {
                timeZone: 'America/New_York',
                timeZoneName: 'short'
            }).formatToParts(asIfEDT).find(p => p.type === 'timeZoneName').value;
            const candidate = tzName === 'EST'
                ? new Date(asIfEDT.getTime() + 3600000)
                : asIfEDT;
            if (candidate > now) return candidate;
        }
    }
    return new Date(now.getTime() + 7 * 86400000);
}
