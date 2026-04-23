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
});

// =================================================================================
// --- HIGH SCORES (FROM SUPABASE) ---
// =================================================================================

async function loadHighScores() {
    try {
        const supabaseClient = window.getSupabaseClient();

        const { data: scores } = await supabaseClient
            .from('game_scores')
            .select('score, player_name, profiles(username)')
            .eq('game_name', 'matrix-dodger')
            .order('score', { ascending: false })
            .limit(1);

        if (scores && scores.length > 0) {
            const topScore = scores[0];
            const highScore = topScore.score;
            const playerName = topScore.profiles?.username || topScore.player_name || 'Anonymous';
            const matrixScoreEl = document.getElementById('matrix-high-score');
            if (matrixScoreEl) {
                matrixScoreEl.textContent = `${highScore.toLocaleString()} (${playerName})`;
            }
        } else {
            const matrixScoreEl = document.getElementById('matrix-high-score');
            if (matrixScoreEl) matrixScoreEl.textContent = '0';
        }

    } catch (error) {
        console.error('Error loading high scores:', error);
        const matrixHighScore = localStorage.getItem('matrixDodgerHighScore') || 0;
        const matrixScoreEl = document.getElementById('matrix-high-score');
        if (matrixScoreEl) matrixScoreEl.textContent = matrixHighScore;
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
            .select('id, username, lifetime_xp, last_game_xp_date')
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

        // Calculate XP earned
        let xpEarned = PROGRESSION_CONFIG.xp.gameSession +
            (isPersonalBest ? PROGRESSION_CONFIG.xp.personalBest : 0);

        // Daily first-game bonus — only once per calendar day
        const today = new Date().toISOString().split('T')[0];
        const isDailyBonus = profile.last_game_xp_date !== today;
        if (isDailyBonus) xpEarned += PROGRESSION_CONFIG.xp.dailyBonus;

        const newXpTotal = (profile.lifetime_xp || 0) + xpEarned;

        // Write XP and daily bonus date back to profile
        const profileUpdate = { lifetime_xp: newXpTotal };
        if (isDailyBonus) profileUpdate.last_game_xp_date = today;

        await supabaseClient
            .from('profiles')
            .update(profileUpdate)
            .eq('id', profile.id);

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
            isDailyBonus,
            dailyBonusXp: isDailyBonus ? PROGRESSION_CONFIG.xp.dailyBonus : 0,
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
    const pbRow = result.isPersonalBest
        ? `<div style="color:#ffcc00;font-size:0.8rem;margin-top:4px;">&#9733; Personal Best!</div>`
        : '';

    const dailyRow = result.isDailyBonus
        ? `<div style="color:#55ff99;font-size:0.75rem;margin-top:3px;">Includes +${result.dailyBonusXp} first game of the day bonus</div>`
        : '';

    container.innerHTML = `
        <div style="text-align:center;padding:14px 0;">
            <div style="font-size:1.8rem;font-weight:700;color:#ff5555;letter-spacing:0.02em;">+${result.xpEarned} XP</div>
            ${pbRow}
            ${dailyRow}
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
