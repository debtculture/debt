/* =============================================================================
   THURSDAY TRIVIA — PAGE LOGIC
   Version: 1.0

   High-level flow:
     1. On page load, call get_or_create_current_trivia_session() RPC.
     2. Compute which state to display based on now() vs window_closes_at
        and reveal_ends_at:
          - window open: show "ready to play" or "already played" state
          - reveal active: show correct answers, player's score, weekly leaderboard
          - neither: show countdown to next Thursday
     3. Gameplay is entirely client-side animation; scoring happens server-side
        inside submit_trivia_attempt() which refuses to trust the client.
   ============================================================================= */


// =============================================================================
// STATE
// =============================================================================

const QUESTION_TIME_SECONDS = 15;
const NEXT_WINDOW_CHECK_MS = 30000;   // how often to re-check state on idle pages

let currentSessionId = null;
let currentSession   = null;   // { week_start, window_closes_at, reveal_ends_at, season_id, ... }

let questions         = [];    // [{q_position, question_id, question_text, option_a..d}]
let currentQIndex     = 0;
let playerAnswers     = [];    // [{question_id, selected: 'A'|'B'|'C'|'D'|null}]
let questionTickerId  = null;
let countdownTickerId = null;
let stateTickerId     = null;  // re-checks whether state has transitioned
let playInProgress    = false;


// =============================================================================
// INITIALIZATION
// =============================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await window.initWallet();

    // Re-render when the wallet state changes (connect, disconnect, account switch).
    window.addEventListener('walletConnected', () => {
        if (!playInProgress) renderMainState();
    });
    window.addEventListener('walletDisconnected', () => {
        if (!playInProgress) renderMainState();
    });

    try {
        await initializeTriviaSession();
    } catch (err) {
        renderError(err);
        return;
    }

    await renderMainState();
    loadSeasonLeaderboard();
});

async function initializeTriviaSession() {
    const supabaseClient = window.getSupabaseClient();
    const { data, error } = await supabaseClient.rpc('get_or_create_current_trivia_session');

    if (error) {
        // Most likely: question bank is empty / not enough unused questions.
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('not enough') || msg.includes('no active season')) {
            currentSessionId = null;
            currentSession   = null;
            return;
        }
        throw error;
    }

    // NULL means "no session should exist right now" (we're past the most
    // recent reveal period, waiting for next Thursday).
    if (data == null) {
        currentSessionId = null;
        currentSession   = null;
        return;
    }

    currentSessionId = data;

    const { data: sessionRow, error: sessionErr } = await supabaseClient
        .from('trivia_sessions')
        .select('id, week_start, window_closes_at, reveal_ends_at, season_id')
        .eq('id', currentSessionId)
        .single();

    if (sessionErr) throw sessionErr;
    currentSession = sessionRow;
}


// =============================================================================
// STATE ROUTING
// =============================================================================

async function renderMainState() {
    // If no session exists (empty question bank or between weeks), show the
    // countdown to next Thursday — same view as the normal "between sessions" state.
    if (!currentSession) {
        renderCountdownToNext();
        return;
    }

    const now             = new Date();
    const windowClosesAt  = new Date(currentSession.window_closes_at);
    const revealEndsAt    = new Date(currentSession.reveal_ends_at);

    if (now < windowClosesAt) {
        await renderWindowOpen();
    } else if (now < revealEndsAt) {
        await renderReveal();
    } else {
        renderCountdownToNext();
    }
}

async function renderWindowOpen() {
    stopQuestionTicker();
    hideQuestionCard();
    hideRevealPanel();

    const wallet = localStorage.getItem('walletAddress');

    if (!wallet) {
        renderConnectPrompt();
        startStateTicker();
        return;
    }

    // Token gate — server-verified tier (Task 4), 2-minute cache.
    const tierData = await window.verifyAccessTier();
    const balance  = tierData?.access_tier_balance || 0;
    const minReq   = (typeof GATING_CONFIG !== 'undefined' && GATING_CONFIG.GAME_SCORE_SUBMIT_MIN) || 100000;

    if (!window.hasAccessTier('Initiate')) {
        renderTokenGatePrompt(balance, minReq);
        startStateTicker();
        return;
    }

    // Already played?
    const supabaseClient = window.getSupabaseClient();
    const { data: hasPlayed } = await supabaseClient.rpc('has_trivia_attempt', {
        p_session_id: currentSessionId,
        p_wallet_address: wallet
    });

    if (hasPlayed) {
        renderAlreadyPlayed();
        startStateTicker();
        return;
    }

    renderReadyToPlay();
    startStateTicker();
}


// =============================================================================
// RENDERERS — IDLE / GATED STATES
// =============================================================================

function renderConnectPrompt() {
    const panel = document.getElementById('trivia-main-panel');
    panel.classList.remove('idle');
    const minReq = (typeof GATING_CONFIG !== 'undefined' && GATING_CONFIG.GAME_SCORE_SUBMIT_MIN) || 100000;
    panel.innerHTML = `
        <div class="trivia-state-title">🔴 TRIVIA IS LIVE</div>
        <p class="trivia-state-subtitle">
            Connect your wallet to join this week's 10-question gauntlet.
            <span class="tiny">Requires ${minReq.toLocaleString()} $DEBT (Initiate rank) &middot; Window closes ${formatLocalTime(currentSession.window_closes_at)}</span>
        </p>
        <button class="trivia-start-btn" onclick="document.getElementById('wallet-connect-btn')?.click()">
            Connect Wallet
        </button>
    `;
}

function renderTokenGatePrompt(balance, minReq) {
    const panel = document.getElementById('trivia-main-panel');
    panel.classList.remove('idle');
    panel.innerHTML = `
        <div class="trivia-state-title">Trivia is LIVE</div>
        <p class="trivia-state-subtitle">
            Playing Thursday Trivia requires <strong style="color:#ff5555;">${minReq.toLocaleString()} $DEBT</strong>
            (Initiate rank or higher).
            <span class="tiny">Your current balance: ${Math.floor(balance).toLocaleString()} $DEBT</span>
        </p>
        <a class="trivia-start-btn"
           href="https://raydium.io/swap/?inputMint=So11111111111111111111111111111111111111112&outputMint=9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump"
           target="_blank" rel="noopener noreferrer">
            Get $DEBT
        </a>
    `;
}

function renderAlreadyPlayed() {
    const panel = document.getElementById('trivia-main-panel');
    panel.classList.remove('idle');
    const revealOpensAt = currentSession.window_closes_at;
    panel.innerHTML = `
        <div class="trivia-state-title">✓ Answers Locked In</div>
        <p class="trivia-state-subtitle">
            You've submitted this week's attempt. Your score stays hidden until the reveal.
        </p>
        <div class="trivia-countdown-wrap" id="trivia-countdown-wrap"></div>
        <p class="trivia-window-note">
            Reveal opens <strong>${formatLocalTime(revealOpensAt)}</strong>
        </p>
        <div class="trivia-xp-awarded">+${(typeof PROGRESSION_CONFIG !== 'undefined' ? PROGRESSION_CONFIG.xp.triviaParticipation : 75)} XP earned for participating</div>
    `;
    startCountdownTo(revealOpensAt);
}

function renderReadyToPlay() {
    const panel = document.getElementById('trivia-main-panel');
    panel.classList.remove('idle');
    panel.innerHTML = `
        <div class="trivia-state-title">🔴 THURSDAY TRIVIA IS LIVE</div>
        <p class="trivia-state-subtitle">
            10 questions. 15 seconds each. No skipping. One attempt per wallet.
        </p>
        <div class="trivia-countdown-wrap" id="trivia-countdown-wrap"></div>
        <p class="trivia-window-note">
            Window closes <strong>${formatLocalTime(currentSession.window_closes_at)}</strong>
        </p>
        <button class="trivia-start-btn" id="trivia-start-btn">Start Trivia</button>
    `;
    startCountdownTo(currentSession.window_closes_at);
    document.getElementById('trivia-start-btn').addEventListener('click', startGameplay);
}

function renderCountdownToNext() {
    stopStateTicker();
    hideQuestionCard();
    hideRevealPanel();
    hideWeeklyLeaderboard();

    const nextThursdayNoon = nextThursdayNoonEastern();
    const panel = document.getElementById('trivia-main-panel');
    panel.classList.add('idle');

    panel.innerHTML = `
        <div class="trivia-state-title muted">Next Trivia</div>
        <p class="trivia-state-subtitle">
            Thursday Trivia opens every Thursday at <strong>noon Eastern</strong> and runs for 24 hours.
        </p>
        <div class="trivia-countdown-wrap" id="trivia-countdown-wrap"></div>
        <p class="trivia-window-note">
            Opens <strong>${formatLocalTime(nextThursdayNoon.toISOString())}</strong>
        </p>
        <div id="trivia-countdown-wallet-section"></div>
    `;

    startCountdownTo(nextThursdayNoon.toISOString(), async () => {
        try {
            await initializeTriviaSession();
            await renderMainState();
        } catch {
            // swallow; next periodic check will retry
        }
    });

    // Fill the wallet gate info asynchronously (fetchTokenBalance may be slow on first call).
    fillCountdownWalletSection();

    startStateTicker();
}

async function fillCountdownWalletSection() {
    const section = document.getElementById('trivia-countdown-wallet-section');
    if (!section) return;

    const wallet = localStorage.getItem('walletAddress');
    const minReq = (typeof GATING_CONFIG !== 'undefined' && GATING_CONFIG.GAME_SCORE_SUBMIT_MIN) || 100000;

    if (!wallet) {
        section.innerHTML = `
            <p class="trivia-window-note">
                Requires <strong>${minReq.toLocaleString()} $DEBT</strong> (Initiate rank) to play
            </p>
            <button class="trivia-start-btn" onclick="document.getElementById('wallet-connect-btn')?.click()">
                Connect Wallet
            </button>
        `;
        return;
    }

    const tierData = await window.verifyAccessTier();
    const balance  = tierData?.access_tier_balance || 0;

    if (!window.hasAccessTier('Initiate')) {
        section.innerHTML = `
            <p class="trivia-window-note">
                Need <strong>${minReq.toLocaleString()} $DEBT</strong> to play.
                You have ${Math.floor(balance).toLocaleString()}.
            </p>
            <a class="trivia-start-btn"
               href="https://raydium.io/swap/?inputMint=So11111111111111111111111111111111111111112&outputMint=9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump"
               target="_blank" rel="noopener noreferrer">Get $DEBT</a>
        `;
    } else {
        section.innerHTML = `
            <p class="trivia-window-note" style="color:#55ff99;">
                ✓ You're ready. See you Thursday.
            </p>
        `;
    }
}

function renderNoSessionAvailable() {
    const panel = document.getElementById('trivia-main-panel');
    panel.classList.add('idle');
    panel.innerHTML = `
        <div class="trivia-state-title muted">No Session Available</div>
        <p class="trivia-state-subtitle">
            The trivia question bank is being refilled. Check back soon.
        </p>
    `;
}

function renderError(err) {
    console.error('Trivia error:', err);
    const panel = document.getElementById('trivia-main-panel');
    panel.classList.add('idle');
    panel.innerHTML = `
        <div class="trivia-state-title muted">Something went wrong</div>
        <p class="trivia-state-subtitle">
            Failed to load the trivia session. Please refresh the page.
        </p>
    `;
}


// =============================================================================
// GAMEPLAY
// =============================================================================

async function startGameplay() {
    playInProgress = true;
    stopCountdown();
    stopStateTicker();

    const btn = document.getElementById('trivia-start-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Loading...'; }

    const supabaseClient = window.getSupabaseClient();
    const { data, error } = await supabaseClient.rpc('get_trivia_questions_for_session', {
        p_session_id: currentSessionId
    });

    if (error || !Array.isArray(data) || data.length === 0) {
        playInProgress = false;
        renderError(error || new Error('No questions returned'));
        return;
    }

    questions     = data.sort((a, b) => a.q_position - b.q_position);
    playerAnswers = questions.map(q => ({ question_id: q.question_id, selected: null }));
    currentQIndex = 0;

    // Swap from main panel to question card.
    document.getElementById('trivia-main-panel').style.display = 'none';
    document.getElementById('trivia-question-card').style.display = 'block';

    showQuestion(0);
}

function showQuestion(index) {
    currentQIndex = index;
    const q = questions[index];
    const total = questions.length;

    document.getElementById('trivia-qc-progress').textContent =
        `Question ${index + 1} of ${total}`;

    document.getElementById('trivia-qc-question').textContent = q.question_text;

    const optsContainer = document.getElementById('trivia-qc-options');
    optsContainer.innerHTML = '';
    ['A', 'B', 'C', 'D'].forEach(letter => {
        const btn = document.createElement('button');
        btn.className = 'trivia-option-btn';
        btn.dataset.letter = letter;
        btn.type = 'button';
        btn.innerHTML = `
            <span class="trivia-option-letter">${letter}</span>
            <span class="trivia-option-text">${escapeHTML(q['option_' + letter.toLowerCase()])}</span>
        `;
        btn.addEventListener('click', () => selectAnswer(letter));
        optsContainer.appendChild(btn);
    });

    startQuestionTicker();
}

function startQuestionTicker() {
    stopQuestionTicker();
    let timeLeft = QUESTION_TIME_SECONDS * 10;  // tenths of a second for smooth bar

    const timerEl   = document.getElementById('trivia-qc-timer');
    const barEl     = document.getElementById('trivia-qc-timer-bar');
    timerEl.textContent = QUESTION_TIME_SECONDS;
    timerEl.classList.remove('warning', 'danger');
    barEl.classList.remove('warning', 'danger');
    barEl.style.width = '100%';

    questionTickerId = setInterval(() => {
        timeLeft--;

        const seconds = Math.ceil(timeLeft / 10);
        timerEl.textContent = Math.max(0, seconds);
        barEl.style.width = (timeLeft / (QUESTION_TIME_SECONDS * 10) * 100) + '%';

        if (seconds <= 3) {
            timerEl.classList.remove('warning');
            timerEl.classList.add('danger');
            barEl.classList.remove('warning');
            barEl.classList.add('danger');
        } else if (seconds <= 7) {
            timerEl.classList.add('warning');
            barEl.classList.add('warning');
        }

        if (timeLeft <= 0) {
            stopQuestionTicker();
            handleTimeout();
        }
    }, 100);
}

function stopQuestionTicker() {
    if (questionTickerId) {
        clearInterval(questionTickerId);
        questionTickerId = null;
    }
}

function selectAnswer(letter) {
    stopQuestionTicker();
    playerAnswers[currentQIndex].selected = letter;

    // Visual feedback: highlight chosen, disable others for 500ms, then advance.
    document.querySelectorAll('.trivia-option-btn').forEach(btn => {
        btn.disabled = true;
        if (btn.dataset.letter === letter) btn.classList.add('selected');
    });

    setTimeout(advance, 500);
}

function handleTimeout() {
    playerAnswers[currentQIndex].selected = null;   // unanswered = 0 points
    document.querySelectorAll('.trivia-option-btn').forEach(btn => {
        btn.disabled = true;
        btn.classList.add('timeout');
    });
    setTimeout(advance, 650);
}

async function advance() {
    const nextIndex = currentQIndex + 1;
    if (nextIndex >= questions.length) {
        await submitAttempt();
        return;
    }
    showQuestion(nextIndex);
}

async function submitAttempt() {
    document.getElementById('trivia-qc-question').textContent = 'Submitting answers...';
    document.getElementById('trivia-qc-options').innerHTML = '';
    document.getElementById('trivia-qc-timer').textContent = '';

    const supabaseClient = window.getSupabaseClient();
    const wallet = localStorage.getItem('walletAddress');

    const { data, error } = await supabaseClient.rpc('submit_trivia_attempt', {
        p_session_id: currentSessionId,
        p_wallet_address: wallet,
        p_answers: playerAnswers
    });

    playInProgress = false;

    if (error) {
        document.getElementById('trivia-qc-question').textContent =
            'Failed to submit: ' + (error.message || 'unknown error');
        return;
    }

    // Back to main panel showing "already played" state.
    document.getElementById('trivia-question-card').style.display = 'none';
    document.getElementById('trivia-main-panel').style.display = '';
    renderAlreadyPlayed();
    startStateTicker();
}


// =============================================================================
// REVEAL
// =============================================================================

async function renderReveal() {
    stopQuestionTicker();
    hideQuestionCard();

    const panel      = document.getElementById('trivia-main-panel');
    const wallet     = localStorage.getItem('walletAddress');
    const supabaseClient = window.getSupabaseClient();

    // Build the reveal header + body.
    let reveal;
    try {
        const { data, error } = await supabaseClient.rpc('claim_trivia_reveal', {
            p_session_id: currentSessionId,
            p_wallet_address: wallet || ''
        });
        if (error) throw error;
        reveal = data;
    } catch (err) {
        renderError(err);
        return;
    }

    // Main-panel header now shows a simple status (reveal-panel holds the detail).
    panel.classList.add('idle');
    panel.innerHTML = `
        <div class="trivia-state-title muted">Reveal Period</div>
        <p class="trivia-state-subtitle">
            The answers are in. The next Thursday Trivia opens soon.
            <span class="tiny">Reveal closes ${formatLocalTime(reveal.reveal_ends_at)}</span>
        </p>
        <div class="trivia-countdown-wrap" id="trivia-countdown-wrap"></div>
    `;
    startCountdownTo(reveal.reveal_ends_at, async () => {
        await initializeTriviaSession();
        await renderMainState();
    });

    // Reveal body.
    const revealPanel = document.getElementById('trivia-reveal-panel');
    revealPanel.style.display = 'block';

    const revealHeader = document.getElementById('trivia-reveal-header');

    // Show connect-wallet prompt for disconnected visitors
    if (!wallet) {
        revealHeader.innerHTML = `
            <div class="trivia-reveal-score-label">Reveal Period</div>
            <div class="trivia-reveal-window-note" style="margin-top:12px;">
                Connect your wallet to see your score, earn XP, and compete on the season leaderboard.
            </div>
            <button
                onclick="if(typeof openWalletModal==='function') openWalletModal();"
                style="margin-top:16px;padding:10px 20px;background:#ff3b3b;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">
               Connect Wallet
            </button>
            <div class="trivia-reveal-window-note" style="margin-top:16px;">
                Correct answers highlighted in green below.
            </div>
       `;
    } else if (reveal.played) {
        const bonus = reveal.bonus_xp_awarded || 0;
        const total = reveal.total_trivia_xp || 10;
        revealHeader.innerHTML = `
            <div class="trivia-reveal-score-label">Your Score</div>
            <div class="trivia-reveal-score">${reveal.score} / 10</div>
            <div class="trivia-reveal-bonus">
                +${total} XP earned
                ${bonus > 0 ? ` &middot; +${bonus} bonus just credited` : ''}
            </div>
            <div class="trivia-reveal-window-note">
                Correct answers highlighted in green below.
            </div>
        `;
    } else {
        revealHeader.innerHTML = `
            <div class="trivia-reveal-score-label">You didn't play this week</div>
            <div class="trivia-reveal-window-note">
                Review the correct answers below. Come back next Thursday.
            </div>
        `;
    }

    // Build per-question review.
    const playerAnswersMap = {};
    if (reveal.played && Array.isArray(reveal.answers)) {
        reveal.answers.forEach(a => { playerAnswersMap[a.question_id] = a.selected; });
    }

    const qContainer = document.getElementById('trivia-reveal-questions');
    qContainer.innerHTML = reveal.questions.map((q, idx) => {
        const playerLetter = playerAnswersMap[q.question_id] || null;
        return renderRevealQuestion(q, idx + 1, playerLetter, reveal.played);
    }).join('');

    // Leaderboards — weekly visible during reveal.
    loadSeasonLeaderboard();
    loadWeeklyLeaderboard();

    startStateTicker();
}

function renderRevealQuestion(q, displayNumber, playerLetter, played) {
    const letters = ['A', 'B', 'C', 'D'];
    const correct = (q.correct_answer || '').toUpperCase();

    const optionsHtml = letters.map(letter => {
        const text = q['option_' + letter.toLowerCase()];
        const isCorrect = letter === correct;
        const isPlayer  = played && playerLetter === letter;

        let classes = 'trivia-reveal-option';
        let marker  = '';

        if (isCorrect) {
            classes += ' correct';
            if (played && isPlayer) {
                marker = '<span class="trivia-reveal-marker you-got-it">✓ you got it</span>';
            } else {
                marker = '<span class="trivia-reveal-marker correct">correct</span>';
            }
        } else if (isPlayer) {
            classes += ' player-wrong';
            marker = '<span class="trivia-reveal-marker you-missed">✗ your answer</span>';
        }

        return `
            <div class="${classes}">
                <span class="trivia-option-letter">${letter}</span>
                <span class="trivia-option-text">${escapeHTML(text)}</span>
                ${marker}
            </div>
        `;
    }).join('');

    const skippedMarker = played && !playerLetter
        ? `<div style="color:#888;font-size:0.85rem;margin-top:10px;">⚠ You did not answer this question</div>`
        : '';

    return `
        <div class="trivia-reveal-q">
            <div class="trivia-reveal-q-number">Question ${displayNumber}</div>
            <div class="trivia-reveal-q-text">${escapeHTML(q.question_text)}</div>
            <div class="trivia-reveal-options">${optionsHtml}</div>
            ${skippedMarker}
        </div>
    `;
}


// =============================================================================
// LEADERBOARDS
// =============================================================================

async function loadSeasonLeaderboard() {
    const body = document.getElementById('season-leaderboard-body');
    body.innerHTML = '<div class="leaderboard-loading"><p>Loading standings...</p></div>';

    try {
        const supabaseClient = window.getSupabaseClient();
        const { data, error } = await supabaseClient.rpc('get_trivia_leaderboards', {
            p_session_id: null,
            p_season_id: null
        });
        if (error) throw error;

        const rows = (data && data.seasonal) || [];
        renderSeasonLeaderboard(rows);
    } catch (err) {
        console.error('Season leaderboard error:', err);
        body.innerHTML = `<div class="leaderboard-empty"><p>Leaderboard unavailable.</p></div>`;
    }
}

function renderSeasonLeaderboard(rows) {
    const body = document.getElementById('season-leaderboard-body');
    if (!rows.length) {
        body.innerHTML = `<div class="leaderboard-empty"><p>No scores yet this season. Be first.</p></div>`;
        return;
    }

    body.innerHTML = rows.map((row, index) => {
        const rank = index + 1;
        const rankDisplay = rank === 1 ? '🥇 1' : rank === 2 ? '🥈 2' : rank === 3 ? '🥉 3' : rank;
        const rankClass = rank <= 3 ? `rank-${rank}` : '';
        const level = (typeof xpToLevel === 'function') ? xpToLevel(row.lifetime_xp || 0) : null;
        const badge = level ? `<span class="lb-level-badge">Lv.${level}</span>` : '';
        const name = `<a href="../profile.html?user=${row.wallet_address}" style="color:inherit;text-decoration:none;">${escapeHTML(row.username || 'Anonymous')}</a>`;

        return `
            <div class="trivia-lb-row ${rankClass}">
                <div class="rank-col">${rankDisplay}</div>
                <div class="player-col">${name} ${badge}</div>
                <div class="trivia-lb-weeks-col">${row.weeks_played || 0}</div>
                <div class="score-col">${row.total_score || 0}</div>
            </div>
        `;
    }).join('');
}

async function loadWeeklyLeaderboard() {
    const section = document.getElementById('weekly-leaderboard-section');
    const body    = document.getElementById('weekly-leaderboard-body');
    section.style.display = 'block';
    body.innerHTML = '<div class="leaderboard-loading"><p>Loading scores...</p></div>';

    try {
        const supabaseClient = window.getSupabaseClient();
        const { data, error } = await supabaseClient.rpc('get_trivia_leaderboards', {
            p_session_id: currentSessionId,
            p_season_id: null
        });
        if (error) throw error;

        const rows = (data && data.weekly) || [];
        renderWeeklyLeaderboard(rows);
    } catch (err) {
        console.error('Weekly leaderboard error:', err);
        body.innerHTML = `<div class="leaderboard-empty"><p>Leaderboard unavailable.</p></div>`;
    }
}

function renderWeeklyLeaderboard(rows) {
    const body = document.getElementById('weekly-leaderboard-body');
    if (!rows.length) {
        body.innerHTML = `<div class="leaderboard-empty"><p>No one played this week.</p></div>`;
        return;
    }

    body.innerHTML = rows.map((row, index) => {
        const rank = index + 1;
        const rankDisplay = rank === 1 ? '🥇 1' : rank === 2 ? '🥈 2' : rank === 3 ? '🥉 3' : rank;
        const rankClass = rank <= 3 ? `rank-${rank}` : '';
        const level = (typeof xpToLevel === 'function') ? xpToLevel(row.lifetime_xp || 0) : null;
        const badge = level ? `<span class="lb-level-badge">Lv.${level}</span>` : '';
        const name = `<a href="../profile.html?user=${row.wallet_address}" style="color:inherit;text-decoration:none;">${escapeHTML(row.username || 'Anonymous')}</a>`;

        return `
            <div class="leaderboard-row ${rankClass}">
                <div class="rank-col">${rankDisplay}</div>
                <div class="player-col">${name} ${badge}</div>
                <div class="score-col">${row.score} / 10</div>
            </div>
        `;
    }).join('');
}


// =============================================================================
// COUNTDOWN & STATE TICKERS
// =============================================================================

function startCountdownTo(targetISOString, onZeroCallback) {
    stopCountdown();
    const target = new Date(targetISOString).getTime();

    const render = () => {
        const wrap = document.getElementById('trivia-countdown-wrap');
        if (!wrap) { stopCountdown(); return; }

        const remainingMs = target - Date.now();

        if (remainingMs <= 0) {
            stopCountdown();
            wrap.innerHTML = buildCountdownUnits(0, 0, 0, 0);
            if (typeof onZeroCallback === 'function') onZeroCallback();
            return;
        }

        const totalSec = Math.floor(remainingMs / 1000);
        const days  = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const mins  = Math.floor((totalSec % 3600) / 60);
        const secs  = totalSec % 60;
        wrap.innerHTML = buildCountdownUnits(days, hours, mins, secs);
    };

    render();
    countdownTickerId = setInterval(render, 1000);
}

function buildCountdownUnits(days, hours, mins, secs) {
    const pad = n => String(n).padStart(2, '0');
    const parts = [];
    if (days > 0) parts.push(`<div class="trivia-countdown-unit"><div class="trivia-countdown-number">${days}</div><div class="trivia-countdown-label">Days</div></div>`);
    parts.push(`<div class="trivia-countdown-unit"><div class="trivia-countdown-number">${pad(hours)}</div><div class="trivia-countdown-label">Hours</div></div>`);
    parts.push(`<div class="trivia-countdown-unit"><div class="trivia-countdown-number">${pad(mins)}</div><div class="trivia-countdown-label">Minutes</div></div>`);
    parts.push(`<div class="trivia-countdown-unit"><div class="trivia-countdown-number">${pad(secs)}</div><div class="trivia-countdown-label">Seconds</div></div>`);
    return parts.join('');
}

function stopCountdown() {
    if (countdownTickerId) { clearInterval(countdownTickerId); countdownTickerId = null; }
}

// Periodically re-check state (handles window-close and reveal-end transitions
// without requiring the user to refresh).
function startStateTicker() {
    stopStateTicker();
    stateTickerId = setInterval(async () => {
        if (playInProgress) return;
        try {
            // If we don't yet have a session (empty bank at first load), retry
            // creating one — the admin may have just seeded questions.
            if (!currentSessionId) {
                await initializeTriviaSession();
            } else {
                // Cheap re-fetch of current session just to read its timestamps.
                const supabaseClient = window.getSupabaseClient();
                const { data } = await supabaseClient
                    .from('trivia_sessions')
                    .select('id, week_start, window_closes_at, reveal_ends_at, season_id')
                    .eq('id', currentSessionId)
                    .single();
                if (data) currentSession = data;
            }
            await renderMainState();
        } catch {
            // ignore; try again next tick
        }
    }, NEXT_WINDOW_CHECK_MS);
}

function stopStateTicker() {
    if (stateTickerId) { clearInterval(stateTickerId); stateTickerId = null; }
}


// =============================================================================
// HELPERS
// =============================================================================

function nextThursdayNoonEastern() {
    // Returns the Date representing the next Thursday 12:00 noon in
    // America/New_York that is strictly AFTER now. Handles EST/EDT correctly
    // by asking the browser's Intl API what the zone rendering is.
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric', month: 'numeric', day: 'numeric',
        weekday: 'short', hour: 'numeric', hour12: false
    });

    // Walk forward up to 8 days looking for a Thursday in Eastern whose
    // noon is still in the future.
    for (let offset = 0; offset <= 8; offset++) {
        const probe = new Date(now.getTime() + offset * 86400000);
        const parts = fmt.formatToParts(probe).reduce((acc, p) => {
            if (p.type !== 'literal') acc[p.type] = p.value;
            return acc;
        }, {});

        if (parts.weekday === 'Thu') {
            const candidate = easternNoonOf(
                parseInt(parts.year, 10),
                parseInt(parts.month, 10),
                parseInt(parts.day, 10)
            );
            if (candidate > now) return candidate;
            // else: today is Thursday but past noon; continue loop
        }
    }
    // Shouldn't happen, but return a week from now as a safety fallback.
    return new Date(now.getTime() + 7 * 86400000);
}

// Given Y/M/D as a date in America/New_York, return the Date object for
// noon Eastern on that date (handles EST vs EDT).
function easternNoonOf(year, month, day) {
    // Start by assuming EDT (UTC−4): 12pm EDT = 16:00 UTC.
    const asIfEDT = new Date(Date.UTC(year, month - 1, day, 16, 0, 0));

    // Ask the Intl API what zone Eastern was actually in at that moment.
    const tzName = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        timeZoneName: 'short'
    }).formatToParts(asIfEDT).find(p => p.type === 'timeZoneName').value;

    if (tzName === 'EST') {
        // EST is UTC−5, so 12pm EST = 17:00 UTC (one hour later than our guess).
        return new Date(asIfEDT.getTime() + 3600000);
    }
    return asIfEDT;
}

function formatLocalTime(isoString) {
    const d = new Date(isoString);
    const opts = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' };
    return d.toLocaleString(undefined, opts);
}

function hideQuestionCard() {
    const card = document.getElementById('trivia-question-card');
    if (card) card.style.display = 'none';
}

function hideRevealPanel() {
    const panel = document.getElementById('trivia-reveal-panel');
    if (panel) panel.style.display = 'none';
}

function hideWeeklyLeaderboard() {
    const sec = document.getElementById('weekly-leaderboard-section');
    if (sec) sec.style.display = 'none';
}

function escapeHTML(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[c]));
}
