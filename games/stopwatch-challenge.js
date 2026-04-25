/* =============================================================================
   PRECISION STOP — Stopwatch Challenge
   Stop the clock at exactly 10.000 seconds to win 100,000 $DEBT.
   Server-authoritative timing. 3 attempts per wallet per day.
   ============================================================================= */

const StopwatchChallenge = {
    // --- Config ---
    MAX_ATTEMPTS: 3,
    TOKEN_GATE: 500000,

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
            if (e.key !== ' ') return;
            // Don't hijack space when typing in inputs or contenteditable
            const tag = e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
            // Only act if challenge is active and button is usable
            if (!this.dom.challengeMain.classList.contains('visible')) return;
            if (this.dom.actionBtn.disabled) return;
            e.preventDefault();
            this.handleAction();
        });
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
            let bal = 0;
            for (let i = 0; i < 5; i++) {
                bal = await window.fetchTokenBalance();
                if (bal > 0) break;
                await new Promise(r => setTimeout(r, 600));
            }
            this.tokenBalance = bal;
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
        // Don't act if the gate hasn't passed (wallet/profile/balance not cleared)
        if (!this.dom.challengeMain.classList.contains('visible')) return;
        if (this.dom.actionBtn.disabled) return;

        if (!this.isRunning) {
            this.startAttempt();
        } else {
            this.stopAttempt();
        }
    },

    // --- START ---
    async startAttempt() {
        // Disable immediately to block double-click race
        this.dom.actionBtn.disabled = true;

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
            this.dom.actionBtn.disabled = false;
            return;
        }

        // Begin local visual timer
        this.isRunning = true;
        this.localStartTime = performance.now();
        this.dom.actionBtn.disabled = false;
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
            const rewardTier = data.reward_tier;
            const rewardAmount = data.reward_amount;
            const distanceMs = data.distance_ms;

            this.showResult(elapsedMs, isWin, rewardTier, rewardAmount, distanceMs);
            this.attemptsUsed++;
            this.updateAttemptsUI();
            await this.loadLeaderboard();

        } catch (e) {
            console.error('Failed to stop attempt:', e);
            this.dom.actionBtn.disabled = false;
            this.dom.actionBtn.textContent = 'START';
            this.dom.actionBtn.classList.remove('stop-mode');
            this.attemptId = null;
            this.loadAttemptsToday();
        }
    },

    // ==========================================================================
    // RESULT DISPLAY
    // ==========================================================================

    showResult(elapsedMs, isWin, rewardTier, rewardAmount, distanceMs) {
        const elapsedSec = elapsedMs / 1000;
        const dist = distanceMs !== undefined ? distanceMs : Math.abs(elapsedMs - 10000);
        const tier = rewardTier || 'miss';

        // Update display with server time
        this.dom.display.textContent = this.formatTime(elapsedSec);

        // Color the display by tier
        if (tier === 'gold') {
            this.dom.display.className = 'stopwatch-display win';
        } else if (tier === 'silver') {
            this.dom.display.className = 'stopwatch-display near';
        } else if (tier === 'bronze') {
            this.dom.display.className = 'stopwatch-display near';
        } else {
            this.dom.display.className = 'stopwatch-display miss';
        }

        // Elapsed
        this.dom.resultElapsed.textContent = elapsedSec.toFixed(3) + 's';
        this.dom.resultElapsed.style.color = tier === 'gold' ? '#33ff88'
            : tier === 'silver' ? '#ffcc00'
            : tier === 'bronze' ? '#ff9944'
            : '#ff5555';

        // Distance
        const direction = elapsedMs >= 10000 ? 'ms late' : 'ms early';
        this.dom.resultDistance.textContent = dist + direction;

        // Verdict and win message
        this.dom.winMessage.classList.remove('visible');

        if (tier === 'gold') {
            this.dom.resultVerdict.textContent = '★ PERFECT ★';
            this.dom.resultVerdict.className = 'result-verdict win';
            this.dom.winMessage.innerHTML = `
                <div class="win-amount">🎉 YOU WIN ${rewardAmount ? rewardAmount.toLocaleString() : '100,000'} $DEBT! 🎉</div>
                <div class="win-claim">Your prize will be manually distributed Sundays. No action needed — it will be sent to your connected wallet.</div>
            `;
            this.dom.winMessage.classList.add('visible');
            this.flashScreen();
        } else if (tier === 'silver') {
            this.dom.resultVerdict.textContent = '✦ SILVER — ' + (rewardAmount ? rewardAmount.toLocaleString() : '25,000') + ' $DEBT';
            this.dom.resultVerdict.className = 'result-verdict near';
            this.dom.winMessage.innerHTML = `
                <div class="win-amount" style="color:#ffcc00;">+${rewardAmount ? rewardAmount.toLocaleString() : '25,000'} $DEBT</div>
                <div class="win-claim">Silver tier prize — distributed Sundays to your connected wallet.</div>
            `;
            this.dom.winMessage.classList.add('visible');
        } else if (tier === 'bronze') {
            this.dom.resultVerdict.textContent = '◆ BRONZE — ' + (rewardAmount ? rewardAmount.toLocaleString() : '10,000') + ' $DEBT';
            this.dom.resultVerdict.className = 'result-verdict near';
            this.dom.winMessage.innerHTML = `
                <div class="win-amount" style="color:#ff9944;">+${rewardAmount ? rewardAmount.toLocaleString() : '10,000'} $DEBT</div>
                <div class="win-claim">Bronze tier prize — distributed Sundays to your connected wallet.</div>
            `;
            this.dom.winMessage.classList.add('visible');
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
