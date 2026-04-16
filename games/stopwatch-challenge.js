/* =============================================================================
   PRECISION STOP — Stopwatch Challenge
   Stop the clock at exactly 10.000 seconds to win 100,000 $DEBT.
   Server-authoritative timing. 3 attempts per wallet per day.
   ============================================================================= */

const StopwatchChallenge = {
    // --- Config ---
    WIN_MIN_MS: 9970,
    WIN_MAX_MS: 10030,
    NEAR_MIN_MS: 9900,
    NEAR_MAX_MS: 10100,
    MAX_ATTEMPTS: 3,
    get TOKEN_GATE() {
        return (typeof GATING_CONFIG !== 'undefined' && GATING_CONFIG.VERIFIED_HOLDER_MIN)
            ? GATING_CONFIG.VERIFIED_HOLDER_MIN
            : 250000;
    },

    // --- State ---
    supabase: null,
    walletAddress: null,
    profile: null,
    tokenBalance: 0,

    isRunning: false,
    attemptId: null,
    localStartTime: 0,
    animFrame: null,
    attemptsUsed: 0,

    // --- DOM refs ---
    dom: {},

    // ==========================================================================
    // INIT
    // ==========================================================================

    async init() {
        // Cache DOM
        this.dom = {
            gateWall: document.getElementById('gateWall'),
            gateMessage: document.getElementById('gateMessage'),
            gateBtn: document.getElementById('gateBtn'),
            challengeMain: document.getElementById('challengeMain'),
            display: document.getElementById('stopwatchDisplay'),
            actionBtn: document.getElementById('actionBtn'),
            attemptsDisplay: document.getElementById('attemptsDisplay'),
            resetNotice: document.getElementById('resetNotice'),
            resultPanel: document.getElementById('resultPanel'),
            resultElapsed: document.getElementById('resultElapsed'),
            resultDistance: document.getElementById('resultDistance'),
            resultVerdict: document.getElementById('resultVerdict'),
            winMessage: document.getElementById('winMessage'),
            leaderboardSection: document.getElementById('leaderboardSection'),
            leaderboardBody: document.getElementById('leaderboardBody'),
            flashOverlay: document.getElementById('flashOverlay')
        };

        // Button handler
        this.dom.actionBtn.addEventListener('click', () => this.handleAction());

        // Keyboard shortcut — space bar
        document.addEventListener('keydown', (e) => {
            if (e.key === ' ') {
                e.preventDefault();
                this.handleAction();
            }
        });

        // Re-check when user returns to tab (e.g. after profile creation)
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !this.dom.challengeMain.classList.contains('visible')) {
                this.checkAccess();
            }
        });

        // Poll for wallet address if not present yet (wallet manager may load async)
        if (!localStorage.getItem('walletAddress')) {
            let pollCount = 0;
            const poll = setInterval(() => {
                pollCount++;
                if (localStorage.getItem('walletAddress') || pollCount > 10) {
                    clearInterval(poll);
                    if (localStorage.getItem('walletAddress')) this.checkAccess();
                }
            }, 500);
        }

        // Gate check
        await this.checkAccess();
    },

    // ==========================================================================
    // ACCESS GATING
    // ==========================================================================

    async checkAccess() {
        this.walletAddress = localStorage.getItem('walletAddress');

        // No wallet
        if (!this.walletAddress) {
            this.showGate(
                '🔒',
                'Connect a wallet to access the Precision Stop challenge.',
                'Connect Wallet',
                () => document.getElementById('wallet-connect-btn')?.click()
            );
            return;
        }

        // Get supabase
        if (typeof window.getSupabaseClient !== 'function') {
            this.showGate('⚠️', 'Supabase unavailable. Try refreshing.');
            return;
        }
        this.supabase = window.getSupabaseClient();
        if (!this.supabase) {
            this.showGate('⚠️', 'Supabase unavailable. Try refreshing.');
            return;
        }

        // Check profile
        try {
            const { data: profile } = await this.supabase
                .from('profiles')
                .select('id, username, wallet_address')
                .eq('wallet_address', this.walletAddress)
                .single();

            if (!profile) {
                this.showGate(
                    '📝',
                    'Create a profile to access the Precision Stop challenge.',
                    'Create Profile',
                    () => { window.location.href = 'profile.html?user=' + this.walletAddress; }
                );
                return;
            }
            this.profile = profile;
        } catch (e) {
            this.showGate('⚠️', 'Could not load profile. Try refreshing.');
            return;
        }

        // Check token balance
        if (typeof window.fetchTokenBalance !== 'function') {
            this.showGate('⚠️', 'Balance check unavailable.');
            return;
        }

        try {
            this.tokenBalance = await this.fetchBalanceWithRetry();
        } catch (e) {
            this.tokenBalance = 0;
        }

        if (this.tokenBalance < this.TOKEN_GATE) {
            this.showGate(
                '💰',
                `Requires <span class="gate-highlight">${this.TOKEN_GATE.toLocaleString()} $DEBT</span> to play.<br>` +
                `Your balance: ${this.tokenBalance.toLocaleString()} $DEBT`
            );
            return;
        }

        // All gates passed — show challenge
        this.dom.gateWall.style.display = 'none';
        this.dom.challengeMain.classList.add('visible');
        this.dom.leaderboardSection.classList.add('visible');

        await this.loadAttemptsToday();
        await this.loadLeaderboard();
    },

    showGate(icon, message, btnText, btnAction) {
        this.dom.gateWall.querySelector('.gate-icon').textContent = icon;
        this.dom.gateMessage.innerHTML = message;
        if (btnText && btnAction) {
            this.dom.gateBtn.textContent = btnText;
            this.dom.gateBtn.style.display = 'inline-block';
            this.dom.gateBtn.onclick = btnAction;
        } else {
            this.dom.gateBtn.style.display = 'none';
        }
    },

    async fetchBalanceWithRetry(maxAttempts = 5, delayMs = 600) {
        for (let i = 0; i < maxAttempts; i++) {
            try {
                const bal = await window.fetchTokenBalance();
                if (bal > 0 || i === maxAttempts - 1) return bal;
            } catch (e) {
                if (i === maxAttempts - 1) return 0;
            }
            await new Promise(r => setTimeout(r, delayMs));
        }
        return 0;
    },

    // ==========================================================================
    // ATTEMPTS
    // ==========================================================================

    async loadAttemptsToday() {
        try {
            const today = new Date().toISOString().split('T')[0];
            const { data, error } = await this.supabase
                .from('stopwatch_attempts')
                .select('id')
                .eq('wallet_address', this.walletAddress)
                .eq('attempt_date', today);

            if (error) throw error;
            this.attemptsUsed = data ? data.length : 0;
        } catch (e) {
            console.error('Failed to load attempts:', e);
            this.attemptsUsed = 0;
        }

        this.updateAttemptsUI();
    },

    updateAttemptsUI() {
        const remaining = Math.max(0, this.MAX_ATTEMPTS - this.attemptsUsed);
        this.dom.attemptsDisplay.innerHTML =
            `<strong>${remaining}</strong> of ${this.MAX_ATTEMPTS} attempts remaining today`;

        if (remaining <= 0) {
            this.dom.actionBtn.disabled = true;
            this.dom.actionBtn.textContent = 'NO ATTEMPTS LEFT';
            this.dom.resetNotice.style.display = 'block';
        } else {
            this.dom.actionBtn.disabled = false;
            if (!this.isRunning) {
                this.dom.actionBtn.textContent = 'START';
                this.dom.actionBtn.classList.remove('stop-mode');
            }
            this.dom.resetNotice.style.display = 'none';
        }
    },

    // ==========================================================================
    // MAIN ACTION
    // ==========================================================================

    handleAction() {
        if (this.dom.actionBtn.disabled) return;

        if (!this.isRunning) {
            this.startAttempt();
        } else {
            this.stopAttempt();
        }
    },

    // --- START ---
    async startAttempt() {
        // Hide previous result
        this.dom.resultPanel.classList.remove('visible');
        this.dom.winMessage.classList.remove('visible');
        this.dom.display.className = 'stopwatch-display running';

        // Call server to start
        try {
            const { data, error } = await this.supabase.rpc('start_stopwatch_attempt', {
                p_wallet: this.walletAddress,
                p_profile_id: this.profile.id,
                p_player_name: this.profile.username
            });

            if (error) {
                if (error.message && error.message.includes('DAILY_LIMIT_REACHED')) {
                    this.attemptsUsed = this.MAX_ATTEMPTS;
                    this.updateAttemptsUI();
                    return;
                }
                throw error;
            }

            this.attemptId = data;
        } catch (e) {
            console.error('Failed to start attempt:', e);
            this.dom.display.className = 'stopwatch-display';
            return;
        }

        // Begin local visual timer
        this.isRunning = true;
        this.localStartTime = performance.now();
        this.dom.actionBtn.textContent = 'STOP';
        this.dom.actionBtn.classList.add('stop-mode');

        this.tick();
    },

    // --- Visual tick (display only — never used for scoring) ---
    tick() {
        if (!this.isRunning) return;

        const elapsed = (performance.now() - this.localStartTime) / 1000;
        this.dom.display.textContent = this.formatTime(elapsed);

        this.animFrame = requestAnimationFrame(() => this.tick());
    },

    // --- STOP ---
    async stopAttempt() {
        // Stop visual immediately
        this.isRunning = false;
        if (this.animFrame) cancelAnimationFrame(this.animFrame);

        this.dom.actionBtn.disabled = true;
        this.dom.actionBtn.textContent = 'CHECKING...';

        // Call server — server calculates elapsed time
        try {
            const { data, error } = await this.supabase.rpc('stop_stopwatch_attempt', {
                p_attempt_id: this.attemptId,
                p_wallet: this.walletAddress
            });

            if (error) throw error;

            const elapsedMs = data.elapsed_ms;
            const isWin = data.is_win;

            this.showResult(elapsedMs, isWin);
            this.attemptsUsed++;
            this.updateAttemptsUI();
            await this.loadLeaderboard();

        } catch (e) {
            console.error('Failed to stop attempt:', e);
            this.dom.actionBtn.disabled = false;
            this.dom.actionBtn.textContent = 'STOP';
            this.dom.actionBtn.classList.add('stop-mode');
        }
    },

    // ==========================================================================
    // RESULT DISPLAY
    // ==========================================================================

    showResult(elapsedMs, isWin) {
        const elapsedSec = elapsedMs / 1000;
        const distMs = Math.abs(elapsedMs - 10000);
        const isNear = !isWin && elapsedMs >= this.NEAR_MIN_MS && elapsedMs <= this.NEAR_MAX_MS;

        // Update display with server time
        this.dom.display.textContent = this.formatTime(elapsedSec);

        // Color the display
        if (isWin) {
            this.dom.display.className = 'stopwatch-display win';
        } else if (isNear) {
            this.dom.display.className = 'stopwatch-display near';
        } else {
            this.dom.display.className = 'stopwatch-display miss';
        }

        // Elapsed
        this.dom.resultElapsed.textContent = elapsedSec.toFixed(3) + 's';
        this.dom.resultElapsed.style.color = isWin ? '#33ff88' : isNear ? '#ffcc00' : '#ff5555';

        // Distance
        if (elapsedMs >= 10000) {
            this.dom.resultDistance.textContent = distMs + 'ms late';
        } else {
            this.dom.resultDistance.textContent = distMs + 'ms early';
        }

        // Verdict
        if (isWin) {
            this.dom.resultVerdict.textContent = '★ WIN ★';
            this.dom.resultVerdict.className = 'result-verdict win';
            this.dom.winMessage.classList.add('visible');
            this.flashScreen();
        } else if (isNear) {
            this.dom.resultVerdict.textContent = 'NEAR MISS';
            this.dom.resultVerdict.className = 'result-verdict near';
        } else {
            this.dom.resultVerdict.textContent = 'MISS';
            this.dom.resultVerdict.className = 'result-verdict miss';
        }

        this.dom.resultPanel.classList.add('visible');
    },

    flashScreen() {
        const el = this.dom.flashOverlay;
        el.classList.add('active');
        setTimeout(() => el.classList.remove('active'), 300);
        // Second pulse
        setTimeout(() => {
            el.classList.add('active');
            setTimeout(() => el.classList.remove('active'), 200);
        }, 400);
    },

    // ==========================================================================
    // LEADERBOARD
    // ==========================================================================

    async loadLeaderboard() {
        if (!this.supabase) return;

        try {
            const { data, error } = await this.supabase
                .from('stopwatch_leaderboard')
                .select('*')
                .limit(20);

            if (error) throw error;
            this.renderLeaderboard(data || []);
        } catch (e) {
            console.error('Leaderboard load failed:', e);
        }
    },

    renderLeaderboard(rows) {
        const body = this.dom.leaderboardBody;
        body.innerHTML = '';

        if (!rows.length) {
            body.innerHTML = '<tr><td colspan="5" style="color:#666;text-align:center;padding:20px;">No attempts yet — be the first!</td></tr>';
            return;
        }

        rows.forEach((row, i) => {
            const tr = document.createElement('tr');
            const isCurrent = row.wallet_address === this.walletAddress;
            if (isCurrent) tr.classList.add('current-user');

            tr.innerHTML = `
                <td class="rank">${i + 1}</td>
                <td>${this.escapeHtml(row.username || 'Anonymous')}</td>
                <td>${row.total_tries}</td>
                <td class="wins">${row.total_wins}</td>
                <td class="best-off">${row.best_ms_off}ms</td>
            `;
            body.appendChild(tr);
        });
    },

    // ==========================================================================
    // UTILITY
    // ==========================================================================

    formatTime(seconds) {
        const s = Math.max(0, seconds);
        const whole = Math.floor(s);
        const frac = Math.floor((s - whole) * 1000);
        return String(whole).padStart(2, '0') + '.' + String(frac).padStart(3, '0');
    },

    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
};

// =============================================================================
// BOOT
// =============================================================================

document.addEventListener('DOMContentLoaded', () => StopwatchChallenge.init());
