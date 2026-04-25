/* =============================================================================
   DEBT CLOCK CHALLENGE — Game Engine v1.0
   A rhythm-action game where you intercept the rising national debt.
   "Don't Ever Believe Them" as a playable experience.
   Vanilla JS · Canvas API · Web Audio API
   ============================================================================= */

// =============================================================================
// CONFIG
// =============================================================================

const CONFIG = {
    canvas: { width: 800, height: 600 },

    // Layout Y positions
    layout: {
        clockTop: 4,
        clockHeight: 52,
        hudY: 56,
        hudHeight: 24,
        laneTop: 84,
        interceptY: 500,
        hintsY: 540,
        tickerY: 570,
        tickerHeight: 28
    },

    timing: {
        perfect: 0.065,        // ±65ms desktop
        perfectMobile: 0.085,  // ±85ms on touch devices
        good: 0.155,           // ±155ms
        expire: 0.22           // removal grace
    },

    lives: { start: 4, max: 5 },

    streak: {
        // Consecutive perfects needed for each multiplier tier
        tiers: [
            { min: 0,  mult: 1 },
            { min: 3,  mult: 2 },
            { min: 6,  mult: 3 },
            { min: 10, mult: 4 },
            { min: 15, mult: 5 },
            { min: 20, mult: 7 },
            { min: 30, mult: 10 }
        ]
    },

    milestone: {
        height: 46,
        cornerRadius: 8
    },

    debt: {
        refDate: new Date('2025-01-01T00:00:00Z').getTime(),
        refValue: 36_500_000_000_000,
        ratePerMs: 100,          // $100 per ms = $100K per sec
        pushbackDecay: 0.965,
        surgeDecay: 0.945,
        perCitizen: 336_000_000,
        perTaxpayer: 152_000_000
    },

    freeze: { duration: 1.5 },
    shake: { hitIntensity: 7, hitDuration: 0.25 },
    hitStop: { perfectFrames: 3 },  // ~50ms freeze on Perfect hits

    flash: {
        perfect: { color: '#00ff88', alpha: 0.12 },
        good:    { color: '#ffffff', alpha: 0.06 },
        miss:    { color: '#ff0000', alpha: 0.2 },
        trap:    { color: '#3388ff', alpha: 0.25 },
        freeze:  { color: '#aa00ff', alpha: 0.3 },
        gameOver:{ color: '#ff0000', alpha: 0.5 },
        levelUp: { color: '#ff3333', alpha: 0.15 }
    },

    floatingText: {
        riseSpeed: 1.2,
        decayRate: 1.3,
        defaultLife: 1.0
    },

    fx: {
        perfectParticles: 20,
        goodParticles: 8,
        missParticles: 0,
        trapParticles: 15,
        levelUpParticles: 35,
        streakParticles: 30,
        freezeNoiseLines: 200,
        dangerPulseSpeed: 4,
        scoreSmoothing: 0.12,
        flashDecay: 0.88,
        streakBreakDuration: 1.2,
        streakTierDuration: 1.0,
        tickerSpeedScale: 0.05     // per level
    },

    audio: { master: 0.22 },

    levels: [
        { lanes: 1, interval: 3.0,  travel: 2.6, blue: 0,    black: 0,    dbl: 0,    speedMult: 1.0, threshold: 0 },
        { lanes: 2, interval: 2.2,  travel: 2.3, blue: 0.14, black: 0,    dbl: 0,    speedMult: 1.2, threshold: 500 },
        { lanes: 3, interval: 1.65, travel: 2.1, blue: 0.18, black: 0.07, dbl: 0.12, speedMult: 1.5, threshold: 1500 },
        { lanes: 3, interval: 1.35, travel: 1.85,blue: 0.22, black: 0.10, dbl: 0.18, speedMult: 1.8, threshold: 3500 },
        { lanes: 3, interval: 1.1,  travel: 1.65,blue: 0.25, black: 0.12, dbl: 0.24, speedMult: 2.0, threshold: 6500 },
        { lanes: 3, interval: 0.9,  travel: 1.45,blue: 0.28, black: 0.13, dbl: 0.30, speedMult: 2.3, threshold: 11000 },
        { lanes: 3, interval: 0.75, travel: 1.3, blue: 0.30, black: 0.14, dbl: 0.35, speedMult: 2.6, threshold: 17000 },
        { lanes: 3, interval: 0.63, travel: 1.15,blue: 0.32, black: 0.15, dbl: 0.40, speedMult: 3.0, threshold: 25000 }
    ],

    laneConfigs: {
        1: [{ label: 'FEDERAL', key: 'SPACE' }],
        2: [{ label: 'FEDERAL', key: 'A / ←' }, { label: 'CONSUMER', key: 'D / →' }],
        3: [{ label: 'FEDERAL', key: 'A / ←' }, { label: 'CONSUMER', key: 'S / ↓' }, { label: 'STUDENT', key: 'D / →' }]
    },

    particles: { max: 350 }
};

// =============================================================================
// CONTENT — Labels and headlines
// =============================================================================

const LABELS = {
    red: {
        FEDERAL:  ['$36T+ FEDERAL','DEFICIT: $1.8T','$890B INTEREST','SPENDING: $6.7T','$35.9T BONDS','DEBT/GDP: 123%','UNFUNDED: $72T','$1T IN 100 DAYS'],
        CONSUMER: ['$17T CONSUMER','CREDIT: $1.1T','AUTO: $1.6T','MORTGAGE: $12T','CARD DEBT ↑12%','HELOC: $380B','DELINQ: ↑18%','SAVINGS: ↓22%'],
        STUDENT:  ['$1.77T STUDENT','AVG: $37,000','DEFAULT: 11%','43M BORROWERS','INTEREST: 6.8%','UNPAID: $500B','GRAD DEBT: $82K','IBR BACKLOG: 4M']
    },
    blue: [
        'BAILOUT PACKAGE','STIMULUS BILL','QE ROUND 47','TRANSITORY',
        'SOFT LANDING ✓','DEBT SUSTAINABLE','TRUST THE PLAN','ECONOMY STRONG',
        'RECOVERY SOON','RATES JUST RIGHT','DEFICIT SHRINKING','GDP REVISED UP',
        'NOTHING TO SEE','UNDER CONTROL','JUST TEMPORARY','FULLY CONTAINED'
    ],
    black: [
        'FED INTERVENES','RATE RIGGING','PRINTER GO BRR',
        'EMERGENCY LEND','REPO OPS','YIELD CURVE CTRL',
        'SHADOW BANKING','LIQUIDITY INJECT','PLUNGE PROTECT'
    ]
};

const HEADLINES = [
    "FED CHAIR: 'WE HAVE THE TOOLS' — TOOLS: CTRL+P AND DENIAL",
    "$DEBT — DON'T EVER BELIEVE THEM",
    "TREASURY: 'DEBT IS JUST A NUMBER' — THE NUMBER: $36,000,000,000,000",
    "BREAKING: NATIONAL DEBT CLOCK RUNS OUT OF DIGITS AGAIN",
    "INFLATION 'TRANSITORY' — YEAR 4 UPDATE: STILL HERE",
    "MONEY PRINTER DEVELOPS SENTIENCE, REFUSES TO STOP",
    "ECONOMISTS: 'EVERYTHING IS FINE' — ECONOMISTS WRONG AGAIN",
    "DEBT CEILING RAISED FOR 79TH TIME — CEILING NOW DECORATIVE",
    "$DEBT TOKEN: THE ONLY HONEST THING LEFT",
    "CONGRESS APPROVES $2T BILL THEY DIDN'T READ",
    "FED BALANCE SHEET NOW VISIBLE FROM SPACE",
    "YOUR SHARE OF THE DEBT: $108,000 AND RISING",
    "BREAKING: GOVERNMENT DISCOVERS INFINITE MONEY GLITCH",
    "CBO FORECAST: WRONG AGAIN — DEBT HIGHER THAN PROJECTED",
    "FED ADDS 'HOPES AND PRAYERS' TO MONETARY POLICY TOOLKIT",
    "REPORT: 35% OF US DOLLARS CREATED IN LAST 4 YEARS",
    "INTEREST ON DEBT NOW EXCEEDS DEFENSE SPENDING"
];

// Lane label keys for red milestone generation
const LANE_NAMES = ['FEDERAL', 'CONSUMER', 'STUDENT'];

// =============================================================================
// HAPTIC FEEDBACK — Mobile only, silently skipped on desktop/iOS
// =============================================================================

const Haptic = {
    _supported: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
    tap(ms = 10)  { if (this._supported) navigator.vibrate(ms); },
    hit()         { if (this._supported) navigator.vibrate([15, 30, 25]); },
    perfect()     { if (this._supported) navigator.vibrate([5, 20, 15]); },
    freeze()      { if (this._supported) navigator.vibrate([50, 30, 50, 30, 50]); },
    levelUp()     { if (this._supported) navigator.vibrate([20, 40, 20, 40, 30]); },
    gameOver()    { if (this._supported) navigator.vibrate([40, 50, 60]); }
};

// =============================================================================
// AUDIO ENGINE
// =============================================================================

const Audio = {
    ctx: null,
    enabled: true,
    tickGain: null,
    droneOsc: null,
    droneGain: null,

    init() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) { this.enabled = false; }
    },

    resume() {
        if (this.ctx?.state === 'suspended') this.ctx.resume();
    },

    tone(freq, dur, type, vol, delay = 0) {
        if (!this.ctx || !this.enabled) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(vol * CONFIG.audio.master, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(this.ctx.destination);
        o.start(t);
        o.stop(t + dur + 0.01);
    },

    noise(dur, vol) {
        if (!this.ctx || !this.enabled) return;
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, sr * dur, sr);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
        const s = this.ctx.createBufferSource();
        const g = this.ctx.createGain();
        s.buffer = buf;
        g.gain.value = vol * CONFIG.audio.master;
        s.connect(g).connect(this.ctx.destination);
        s.start();
    },

    // Clock tick — louder as level increases
    tick(intensity = 0.5) {
        this.tone(800, 0.02, 'square', 0.06 * intensity);
        this.tone(1200, 0.01, 'sine', 0.04 * intensity, 0.005);
    },

    play(sound, streak) {
        if (!this.ctx || !this.enabled) return;
        const s = streak || 0;
        switch (sound) {
            case 'perfect':
                this.tone(600 + s * 20, 0.08, 'sine', 0.2);
                this.tone(900 + s * 20, 0.1, 'sine', 0.15, 0.04);
                this.tone(1200 + s * 20, 0.12, 'sine', 0.12, 0.08);
                break;
            case 'good':
                this.tone(500, 0.08, 'sine', 0.15);
                this.tone(700, 0.08, 'sine', 0.1, 0.04);
                break;
            case 'miss':
                this.noise(0.12, 0.3);
                this.tone(80, 0.25, 'square', 0.2);
                break;
            case 'trap':
                this.tone(200, 0.2, 'sawtooth', 0.18);
                this.tone(150, 0.15, 'sawtooth', 0.15, 0.05);
                this.noise(0.1, 0.2);
                break;
            case 'freeze':
                this.noise(0.5, 0.4);
                this.tone(60, 0.5, 'square', 0.15);
                break;
            case 'levelUp':
                this.tone(523, 0.1, 'sine', 0.18);
                this.tone(659, 0.1, 'sine', 0.18, 0.1);
                this.tone(784, 0.1, 'sine', 0.18, 0.2);
                this.tone(1047, 0.2, 'sine', 0.22, 0.3);
                break;
            case 'streakMilestone':
                this.tone(880, 0.06, 'sine', 0.15);
                this.tone(1100, 0.06, 'sine', 0.15, 0.05);
                this.tone(1320, 0.1, 'sine', 0.18, 0.1);
                break;
            case 'gameOver':
                this.tone(440, 0.3, 'sawtooth', 0.12);
                this.tone(349, 0.3, 'sawtooth', 0.12, 0.25);
                this.tone(261, 0.5, 'sawtooth', 0.15, 0.5);
                break;
            case 'start':
                this.tone(523, 0.06, 'sine', 0.12);
                this.tone(659, 0.06, 'sine', 0.12, 0.07);
                this.tone(784, 0.12, 'sine', 0.15, 0.14);
                break;
        }
    }
};

// =============================================================================
// PARTICLES
// =============================================================================

class Particles {
    constructor(max) { this.pool = []; this.max = max; }

    emit(x, y, count, cfg) {
        for (let i = 0; i < count && this.pool.length < this.max; i++) {
            const angle = cfg.angle != null
                ? cfg.angle + (Math.random() - 0.5) * (cfg.spread || Math.PI)
                : Math.random() * Math.PI * 2;
            const speed = (cfg.speed || 120) * (0.4 + Math.random() * 0.6);
            this.pool.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1, decay: 1 / ((cfg.life || 0.5) * 60),
                size: cfg.size || 3,
                color: cfg.color || '#ff3333',
                gravity: cfg.gravity || 0
            });
        }
    }

    update() {
        for (let i = this.pool.length - 1; i >= 0; i--) {
            const p = this.pool[i];
            p.vy += p.gravity;
            p.x += p.vx / 60;
            p.y += p.vy / 60;
            p.life -= p.decay;
            if (p.life <= 0) {
                this.pool[i] = this.pool[this.pool.length - 1];
                this.pool.pop();
            }
        }
    }

    draw(ctx) {
        for (const p of this.pool) {
            const a = Math.max(0, p.life);
            const s = p.size * (0.3 + a * 0.7);
            ctx.globalAlpha = a * 0.85;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
    }

    clear() { this.pool.length = 0; }
}

// =============================================================================
// INPUT
// =============================================================================

const Input = {
    _queue: [],  // Queue of lane presses to process

    init() {
        // Keyboard
        document.addEventListener('keydown', (e) => {
            const k = e.key.toLowerCase();
            if (k === 'p' || k === 'escape') {
                e.preventDefault();
                if (Game.state.running) Game.togglePause();
                return;
            }
            if (!Game.state.running || Game.state.paused) return;

            const lane = this._keyToLane(k);
            if (lane !== -1) {
                e.preventDefault();
                this._queue.push(lane);
            }
        });

        // Touch / click on canvas
        const handler = (e) => {
            // #3: Prevent double-registration from mobile lane buttons
            if (e.target && e.target.classList && e.target.classList.contains('lane-btn')) return;
            if (!Game.state.running || Game.state.paused) return;
            e.preventDefault();
            const rect = Game.canvas.getBoundingClientRect();
            const touch = e.touches ? e.touches[0] : e;
            const x = (touch.clientX - rect.left) / rect.width * CONFIG.canvas.width;
            const numLanes = Game._getLevelConfig().lanes;
            const lane = Math.min(numLanes - 1, Math.floor(x / (CONFIG.canvas.width / numLanes)));
            this._queue.push(lane);
        };

        // Bind after Game.canvas exists (called from Game.init)
        setTimeout(() => {
            if (Game.canvas) {
                Game.canvas.addEventListener('touchstart', handler, { passive: false });
                Game.canvas.addEventListener('mousedown', handler);
            }
        }, 0);
    },

    _keyToLane(k) {
        const n = Game._getLevelConfig().lanes;
        if (n === 1) {
            if ('asd '.includes(k) || k === 'arrowleft' || k === 'arrowdown' || k === 'arrowright') return 0;
        } else if (n === 2) {
            if (k === 'a' || k === 'arrowleft') return 0;
            if (k === 'd' || k === 'arrowright') return 1;
            if (k === 's' || k === 'arrowdown' || k === ' ') return this._closestLane(2);
        } else {
            if (k === 'a' || k === 'arrowleft') return 0;
            if (k === 's' || k === 'arrowdown' || k === ' ') return 1;
            if (k === 'd' || k === 'arrowright') return 2;
        }
        return -1;
    },

    _closestLane(numLanes) {
        // Find lane with milestone closest to intercept
        let best = 0, bestDist = Infinity;
        for (const m of Game.milestones) {
            if (m.hit || m.missed) continue;
            const dist = Math.abs(m.targetTime - Game.state.gameTime);
            if (dist < bestDist) { bestDist = dist; best = m.lane; }
        }
        return best;
    },

    flush() {
        const q = this._queue;
        this._queue = [];
        return q;
    }
};

// =============================================================================
// OFFSCREEN EFFECTS — Pre-rendered for performance
// =============================================================================

const Effects = {
    scanlines: null,
    vignette: null,

    init(w, h) {
        // Scanlines
        const sc = document.createElement('canvas');
        sc.width = w; sc.height = h;
        const sCtx = sc.getContext('2d');
        sCtx.fillStyle = 'rgba(0,0,0,0.12)';
        for (let y = 0; y < h; y += 3) {
            sCtx.fillRect(0, y, w, 1);
        }
        this.scanlines = sc;

        // Vignette
        const vc = document.createElement('canvas');
        vc.width = w; vc.height = h;
        const vCtx = vc.getContext('2d');
        const grad = vCtx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.75);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.55)');
        vCtx.fillStyle = grad;
        vCtx.fillRect(0, 0, w, h);
        this.vignette = vc;
    }
};

// =============================================================================
// MAIN GAME
// =============================================================================

const Game = {
    canvas: null,
    ctx: null,
    particles: new Particles(CONFIG.particles.max),

    // --- State ---
    state: {
        running: false,
        paused: false,
        gameTime: 0,
        ticks: 0,
        score: 0,
        displayScore: 0,
        level: 1,
        lives: 4,
        streak: 0,
        multiplier: 1,
        bestStreak: 0,
        highScore: 0,
        interceptedDollars: 0,
        totalHits: 0,
        perfectHits: 0,

        spawnTimer: 0,
        levelUpTimer: 0,
        levelUpDisplay: 0,
        freezeTimer: 0,
        debtPushback: 0,
        debtSurge: 0,
        dangerPulse: 0,     // For last-life visual effect
        tickTimer: 0,        // Clock tick audio timer
        laneFlash: [0, 0, 0],
        hitStopFrames: 0,
        streakBreakDisplay: 0,
        streakBreakText: '',
        streakTierDisplay: 0,
        streakTierText: '',
        isMobile: false
    },

    milestones: [],
    floatingTexts: [],

    shake: { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 },
    flashAlpha: 0,
    flashColor: '#ffffff',

    // Ticker state
    ticker: { offset: 0, text: '', speed: 40 },

    // ==========================================================================
    // INIT
    // ==========================================================================

    init() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = CONFIG.canvas.width;
        this.canvas.height = CONFIG.canvas.height;

        try { this.state.highScore = parseInt(localStorage.getItem('debtClockHighScore')) || 0; } catch (e) { this.state.highScore = 0; }

        Audio.init();
        Input.init();
        Effects.init(CONFIG.canvas.width, CONFIG.canvas.height);

        // Build ticker text
        this.ticker.text = HEADLINES.join('    ★    ');

        // Buttons
        document.getElementById('startBtn')?.addEventListener('click', () => this.start());
        document.getElementById('restartBtn')?.addEventListener('click', () => this.restart());
        document.getElementById('pauseBtn')?.addEventListener('click', () => this.togglePause());
        document.getElementById('pauseBtnMobile')?.addEventListener('click', () => this.togglePause());

        window.addEventListener('resize', () => this._resizeDisplay());
        this._resizeDisplay();

        // Auto-pause when tab becomes hidden
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.state.running && !this.state.paused) {
                this.togglePause();
            }
        });

        // Start render loop
        this._lastTime = 0;
        this._accumulator = 0;
        requestAnimationFrame((t) => this._loop(t));
    },

    _resizeDisplay() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const ratio = CONFIG.canvas.width / CONFIG.canvas.height;
        if (vw <= 768 || (vh <= 500 && vw <= 1024)) {
            const maxW = vw - 12;
            const maxH = vh * (vh <= 500 ? 0.75 : 0.58);
            let dw = maxW, dh = dw / ratio;
            if (dh > maxH) { dh = maxH; dw = dh * ratio; }
            this.canvas.style.width = dw + 'px';
            this.canvas.style.height = dh + 'px';
        } else {
            this.canvas.style.width = '';
            this.canvas.style.height = '';
        }
    },

    // ==========================================================================
    // GAME CONTROL
    // ==========================================================================

    start() {
        document.getElementById('startScreen').style.display = 'none';
        document.getElementById('pauseBtn').style.display = 'block';

        Audio.resume();
        Audio.play('start');

        const s = this.state;
        s.running = true;
        s.paused = false;
        s.gameTime = 0;
        s.ticks = 0;
        s.score = 0;
        s.displayScore = 0;
        s.level = 1;
        s.lives = CONFIG.lives.start;
        s.streak = 0;
        s.multiplier = 1;
        s.bestStreak = 0;
        s.interceptedDollars = 0;
        s.totalHits = 0;
        s.perfectHits = 0;
        s.spawnTimer = 1.5; // Brief delay before first milestone
        s.levelUpTimer = 0;
        s.levelUpDisplay = 0;
        s.freezeTimer = 0;
        s.debtPushback = 0;
        s.debtSurge = 0;
        s.dangerPulse = 0;
        s.tickTimer = 0;
        s.laneFlash = [0, 0, 0];
        s.hitStopFrames = 0;
        s.streakBreakDisplay = 0;
        s.streakBreakText = '';
        s.streakTierDisplay = 0;
        s.streakTierText = '';
        s.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

        this.milestones = [];
        this.floatingTexts = [];
        this.particles.clear();
        this.shake = { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 };
        this.flashAlpha = 0;

        Input.flush();
        this._updateMobileLanes();
    },

    restart() {
        document.getElementById('gameOverScreen').classList.remove('active');
        this.start();
    },

    togglePause() {
        if (!this.state.running) return;
        this.state.paused = !this.state.paused;
        if (!this.state.paused) Audio.resume();
        const text = this.state.paused ? '▶ RESUME' : '⏸ PAUSE';
        const pb = document.getElementById('pauseBtn');
        const pm = document.getElementById('pauseBtnMobile');
        if (pb) pb.textContent = text;
        if (pm) pm.textContent = text;
    },

    endGame() {
        if (!this.state.running) return;
        this.state.running = false;
        document.getElementById('pauseBtn').style.display = 'none';
        Audio.play('gameOver');
        Haptic.gameOver();
        this.flashAlpha = CONFIG.flash.gameOver.alpha;
        this.flashColor = CONFIG.flash.gameOver.color;

        if (this.state.score > this.state.highScore) {
            this.state.highScore = this.state.score;
            try { localStorage.setItem('debtClockHighScore', this.state.highScore); } catch (e) {}
            document.getElementById('highScoreNotice').textContent = '🏆 NEW HIGH SCORE! 🏆';
            document.getElementById('highScoreNotice').classList.add('active');
        } else {
            document.getElementById('highScoreNotice').classList.remove('active');
        }

        document.getElementById('finalScore').textContent = this.state.score.toLocaleString();
        document.getElementById('finalLevel').textContent = this.state.level;

        // Vanity stats
        const intercepted = this.state.interceptedDollars;
        const timeStr = this._formatTimePushedBack(intercepted);
        document.getElementById('finalIntercepted').textContent = this._formatDollarsShort(intercepted);
        document.getElementById('finalTimePushed').textContent = timeStr;
        document.getElementById('finalPerfects').textContent =
            this.state.totalHits > 0
                ? Math.round(this.state.perfectHits / this.state.totalHits * 100) + '%'
                : '0%';
        document.getElementById('finalBestStreak').textContent = this.state.bestStreak;

        // Calculate peak multiplier from best streak
        let peakMult = 1;
        for (const t of CONFIG.streak.tiers) {
            if (this.state.bestStreak >= t.min) peakMult = t.mult;
        }
        document.getElementById('finalMultDisplay').textContent = peakMult;

        setTimeout(() => {
            document.getElementById('gameOverScreen').classList.add('active');
            setupScoreSubmissionUI(this.state.score);
        }, 700);
    },

    _formatDollarsShort(d) {
        if (d >= 1e12) return '$' + (d / 1e12).toFixed(1) + ' TRILLION';
        if (d >= 1e9)  return '$' + (d / 1e9).toFixed(1) + ' BILLION';
        if (d >= 1e6)  return '$' + (d / 1e6).toFixed(0) + ' MILLION';
        return '$' + d.toLocaleString();
    },

    _formatTimePushedBack(dollars) {
        const seconds = dollars / 100_000; // $100K/sec rate
        if (seconds >= 86400) return (seconds / 86400).toFixed(1) + ' days';
        if (seconds >= 3600) return (seconds / 3600).toFixed(1) + ' hours';
        if (seconds >= 60)   return (seconds / 60).toFixed(0) + ' minutes';
        return Math.round(seconds) + ' seconds';
    },

    // ==========================================================================
    // LEVEL CONFIG
    // ==========================================================================

    _getLevelConfig() {
        const lvls = CONFIG.levels;
        const l = this.state.level;
        if (l <= lvls.length) return lvls[l - 1];
        // Scale past max defined level
        const base = lvls[lvls.length - 1];
        const extra = l - lvls.length;
        return {
            lanes: 3,
            interval: Math.max(0.35, base.interval - extra * 0.03),
            travel: Math.max(0.8, base.travel - extra * 0.04),
            blue: Math.min(0.38, base.blue + extra * 0.01),
            black: Math.min(0.18, base.black + extra * 0.005),
            dbl: Math.min(0.50, base.dbl + extra * 0.02),
            speedMult: base.speedMult + extra * 0.2,
            threshold: base.threshold + extra * 10000
        };
    },

    _getLanePositions() {
        const n = this._getLevelConfig().lanes;
        const W = CONFIG.canvas.width;
        const margin = 50;
        const gap = 12;
        const totalWidth = W - margin * 2;
        const laneW = (totalWidth - (n - 1) * gap) / n;
        const positions = [];
        for (let i = 0; i < n; i++) {
            positions.push({
                x: margin + i * (laneW + gap),
                width: laneW,
                cx: margin + i * (laneW + gap) + laneW / 2
            });
        }
        return positions;
    },

    // ==========================================================================
    // GAME LOOP — Fixed timestep
    // ==========================================================================

    _loop(now) {
        requestAnimationFrame((t) => this._loop(t));

        if (this.state.running && !this.state.paused) {
            let dt = (now - this._lastTime) / 1000;
            if (dt > 0.25) dt = 0.25;
            this._accumulator += dt;

            const STEP = 1 / 60;
            while (this._accumulator >= STEP) {
                // Hit-stop: skip physics but still consume time
                if (this.state.hitStopFrames > 0) {
                    this.state.hitStopFrames--;
                    this._accumulator -= STEP;
                    this.state.ticks++;
                    continue;
                }
                this._update();
                this._accumulator -= STEP;
                this.state.ticks++;
            }
        }
        this._lastTime = now;

        // Always update visual-only systems
        if (!this.state.paused) this.particles.update();
        this.ticker.offset -= (this.ticker.speed * (1 + this.state.level * CONFIG.fx.tickerSpeedScale)) / 60;

        this._render();
    },

    // ==========================================================================
    // UPDATE (fixed 60/sec)
    // ==========================================================================

    _update() {
        const DT = 1 / 60;
        const s = this.state;
        s.gameTime += DT;

        // Process input queue
        const presses = Input.flush();
        for (const lane of presses) {
            this._onLanePress(lane);
        }

        // Spawn
        this._spawnMilestones(DT);

        // Check for passed milestones (misses)
        this._checkExpired();

        // Level progression
        this._checkLevelUp();

        // Timers
        s.freezeTimer = Math.max(0, s.freezeTimer - DT);
        s.levelUpTimer = Math.max(0, s.levelUpTimer - DT);
        if (s.levelUpDisplay > 0) s.levelUpDisplay -= DT;
        if (s.streakBreakDisplay > 0) s.streakBreakDisplay -= DT;
        if (s.streakTierDisplay > 0) s.streakTierDisplay -= DT;
        s.debtPushback *= CONFIG.debt.pushbackDecay;
        s.debtSurge *= CONFIG.debt.surgeDecay;
        if (s.debtPushback < 1000) s.debtPushback = 0;
        if (s.debtSurge < 1000) s.debtSurge = 0;

        // Lane flash decay
        for (let i = 0; i < 3; i++) {
            if (s.laneFlash[i] > 0) s.laneFlash[i] = Math.max(0, s.laneFlash[i] - DT * 4);
        }

        // Shake
        if (this.shake.timer > 0) {
            this.shake.timer -= DT;
            const p = this.shake.timer / this.shake.duration;
            const ci = this.shake.intensity * p;
            this.shake.x = (Math.random() - 0.5) * ci * 2;
            this.shake.y = (Math.random() - 0.5) * ci * 2;
        } else {
            this.shake.x = 0;
            this.shake.y = 0;
        }

        // Smooth score display
        if (s.displayScore < s.score) {
            s.displayScore += Math.ceil((s.score - s.displayScore) * CONFIG.fx.scoreSmoothing);
        }

        // Floating texts
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y -= CONFIG.floatingText.riseSpeed;
            ft.life -= DT * CONFIG.floatingText.decayRate;
            if (ft.life <= 0) this.floatingTexts.splice(i, 1);
        }

        // Danger pulse
        if (s.lives === 1) {
            s.dangerPulse += DT * CONFIG.fx.dangerPulseSpeed;
        } else {
            s.dangerPulse = 0;
        }

        // Clock tick audio
        s.tickTimer -= DT;
        if (s.tickTimer <= 0) {
            const intensity = 0.4 + (s.level / 10) * 0.6;
            Audio.tick(Math.min(1, intensity));
            s.tickTimer = Math.max(0.3, 1.0 - s.level * 0.07);
        }
    },

    // --- Spawning ---
    _spawnMilestones(dt) {
        const s = this.state;
        if (s.levelUpTimer > 0) return; // No spawning during level transition

        const cfg = this._getLevelConfig();
        s.spawnTimer -= dt;
        if (s.spawnTimer > 0) return;

        s.spawnTimer = cfg.interval * (0.85 + Math.random() * 0.3);

        // Determine how many to spawn
        let count = 1;
        if (cfg.lanes >= 2 && Math.random() < cfg.dbl) {
            count = Math.min(cfg.lanes, 2);
        }

        const usedLanes = new Set();
        for (let c = 0; c < count; c++) {
            // Pick random unused lane
            let lane;
            let attempts = 0;
            do {
                lane = Math.floor(Math.random() * cfg.lanes);
                attempts++;
            } while (usedLanes.has(lane) && attempts < 10);
            usedLanes.add(lane);

            // Determine type
            const roll = Math.random();
            let type = 'red';
            if (roll < cfg.black) type = 'black';
            else if (roll < cfg.black + cfg.blue) type = 'blue';

            // Pick label
            let label;
            if (type === 'red') {
                const laneName = LANE_NAMES[lane] || 'FEDERAL';
                const pool = LABELS.red[laneName] || LABELS.red.FEDERAL;
                label = pool[Math.floor(Math.random() * pool.length)];
            } else if (type === 'blue') {
                label = LABELS.blue[Math.floor(Math.random() * LABELS.blue.length)];
            } else {
                label = LABELS.black[Math.floor(Math.random() * LABELS.black.length)];
            }

            this.milestones.push({
                lane,
                type,
                label,
                targetTime: s.gameTime + cfg.travel,
                hit: false,
                missed: false
            });
        }
    },

    // --- Lane Press ---
    _onLanePress(laneIndex) {
        const s = this.state;
        if (s.freezeTimer > 0) return; // Frozen!

        s.laneFlash[laneIndex] = 1;

        // Find closest milestone in this lane within timing window
        let best = null, bestDiff = Infinity;
        for (const m of this.milestones) {
            if (m.hit || m.missed || m.lane !== laneIndex) continue;
            const diff = Math.abs(s.gameTime - m.targetTime);
            if (diff < bestDiff && diff <= CONFIG.timing.good) {
                bestDiff = diff;
                best = m;
            }
        }

        // #2: Whiff feedback — visual tap confirmation when no milestone in range
        if (!best) {
            const lanes = this._getLanePositions();
            const lp = lanes[laneIndex];
            if (!lp) return;
            this.floatingTexts.push({
                x: lp.cx, y: CONFIG.layout.interceptY - 20,
                text: '—', color: '#ff333366', life: 0.35
            });
            return;
        }

        // #1: Asymmetric timing — full window for early presses, tight window for late
        const isLate = s.gameTime > best.targetTime;
        const cutoff = isLate ? (s.isMobile ? 0.095 : 0.08) : CONFIG.timing.good;
        if (bestDiff > cutoff) {
            // Outside late window — treat as whiff
            const lanes = this._getLanePositions();
            const lp = lanes[laneIndex];
            if (!lp) return;
            this.floatingTexts.push({
                x: lp.cx, y: CONFIG.layout.interceptY - 20,
                text: '—', color: '#ff333366', life: 0.35
            });
            return;
        }

        best.hit = true;
        const lanes = this._getLanePositions();
        const lp = lanes[laneIndex];

        // --- TRAP: Blue (propaganda) ---
        if (best.type === 'blue') {
            // Streak break feedback
            if (s.multiplier > 1) {
                s.streakBreakDisplay = CONFIG.fx.streakBreakDuration;
                s.streakBreakText = '×' + s.multiplier + ' → ×1 STREAK LOST';
            }
            s.lives--;
            s.streak = 0;
            s.multiplier = 1;
            Audio.play('trap');
            Haptic.hit();
            this._triggerShake(5, 0.2);
            this.flashAlpha = CONFIG.flash.trap.alpha;
            this.flashColor = CONFIG.flash.trap.color;
            this.floatingTexts.push({
                x: lp.cx, y: CONFIG.layout.interceptY - 20,
                text: 'LIES!', color: '#3388ff', life: CONFIG.floatingText.defaultLife
            });
            this.particles.emit(lp.cx, CONFIG.layout.interceptY, CONFIG.fx.trapParticles, {
                color: '#3388ff', speed: 150, life: 0.5, size: 4
            });
            s.debtSurge += 300_000_000;
            if (s.lives <= 0) setTimeout(() => this.endGame(), 300);
            return;
        }

        // --- TRAP: Black (Fed intervention) ---
        if (best.type === 'black') {
            if (s.multiplier > 1) {
                s.streakBreakDisplay = CONFIG.fx.streakBreakDuration;
                s.streakBreakText = '×' + s.multiplier + ' → ×1 STREAK LOST';
            }
            s.freezeTimer = CONFIG.freeze.duration;
            s.streak = 0;
            s.multiplier = 1;
            Audio.play('freeze');
            Haptic.freeze();
            this.flashAlpha = CONFIG.flash.freeze.alpha;
            this.flashColor = CONFIG.flash.freeze.color;
            this.floatingTexts.push({
                x: lp.cx, y: CONFIG.layout.interceptY - 20,
                text: 'FROZEN!', color: '#ffffff', life: 1.5
            });
            return;
        }

        // --- RED: Score! ---
        s.totalHits++;
        const speedMult = this._getLevelConfig().speedMult;
        const perfectWindow = s.isMobile ? CONFIG.timing.perfectMobile : CONFIG.timing.perfect;

        if (bestDiff <= perfectWindow) {
            // PERFECT — frame freeze + big feedback
            const pts = Math.round(100 * s.multiplier * speedMult);
            s.score += pts;
            s.streak++;
            if (s.streak > s.bestStreak) s.bestStreak = s.streak;
            s.perfectHits++;
            s.hitStopFrames = CONFIG.hitStop.perfectFrames;
            this._updateMultiplier();

            const interceptAmt = (200 + s.level * 50) * 1_000_000;
            s.interceptedDollars += interceptAmt;
            s.debtPushback += interceptAmt;

            Audio.play('perfect', s.streak);
            Haptic.perfect();
            this.flashAlpha = CONFIG.flash.perfect.alpha;
            this.flashColor = CONFIG.flash.perfect.color;

            this.floatingTexts.push({
                x: lp.cx, y: CONFIG.layout.interceptY - 20,
                text: 'PERFECT! +' + pts, color: '#ffcc00', life: CONFIG.floatingText.defaultLife
            });
            this.particles.emit(lp.cx, CONFIG.layout.interceptY, CONFIG.fx.perfectParticles, {
                color: '#ffcc00', speed: 180, life: 0.6, size: 4, angle: -Math.PI / 2, spread: Math.PI * 0.6
            });
        } else {
            // GOOD
            const pts = Math.round(50 * speedMult);
            s.score += pts;
            // Streak maintained but not advanced
            const interceptAmt = (100 + s.level * 25) * 1_000_000;
            s.interceptedDollars += interceptAmt;
            s.debtPushback += interceptAmt * 0.5;

            Audio.play('good');
            this.flashAlpha = CONFIG.flash.good.alpha;
            this.flashColor = CONFIG.flash.good.color;
            this.floatingTexts.push({
                x: lp.cx, y: CONFIG.layout.interceptY - 20,
                text: 'GOOD +' + pts, color: '#ffffff', life: 0.8
            });
            this.particles.emit(lp.cx, CONFIG.layout.interceptY, CONFIG.fx.goodParticles, {
                color: '#ffffff', speed: 100, life: 0.4, size: 3, angle: -Math.PI / 2, spread: Math.PI * 0.4
            });
        }
    },

    // --- Check Expired (passed milestones) ---
    _checkExpired() {
        const s = this.state;
        for (let i = this.milestones.length - 1; i >= 0; i--) {
            const m = this.milestones[i];
            if (m.hit || m.missed) {
                // Remove after visual grace period
                if (s.gameTime - m.targetTime > CONFIG.timing.expire + 0.3) {
                    this.milestones.splice(i, 1);
                }
                continue;
            }

            const elapsed = s.gameTime - m.targetTime;
            if (elapsed > CONFIG.timing.expire) {
                m.missed = true;

                if (m.type === 'red') {
                    // Red milestone passed — MISS (lose life unless frozen)
                    if (s.freezeTimer <= 0) {
                        // Streak break feedback
                        if (s.multiplier > 1) {
                            s.streakBreakDisplay = CONFIG.fx.streakBreakDuration;
                            s.streakBreakText = '×' + s.multiplier + ' → ×1 STREAK LOST';
                        }
                        s.lives--;
                        s.streak = 0;
                        s.multiplier = 1;
                        Audio.play('miss');
                        this._triggerShake(CONFIG.shake.hitIntensity, CONFIG.shake.hitDuration);
                        this.flashAlpha = CONFIG.flash.miss.alpha;
                        this.flashColor = CONFIG.flash.miss.color;
                        s.debtSurge += 500_000_000;

                        const lanes = this._getLanePositions();
                        if (lanes[m.lane]) {
                            this.floatingTexts.push({
                                x: lanes[m.lane].cx, y: CONFIG.layout.interceptY + 10,
                                text: 'MISS!', color: '#ff3333', life: 0.8
                            });
                        }

                        if (s.lives <= 0) setTimeout(() => this.endGame(), 300);
                    }
                }
                // Blue/black that pass without being hit: no penalty (correct behavior)
            }
        }
    },

    // --- Multiplier ---
    _updateMultiplier() {
        const oldMult = this.state.multiplier;
        let mult = 1;
        for (const t of CONFIG.streak.tiers) {
            if (this.state.streak >= t.min) mult = t.mult;
        }
        this.state.multiplier = mult;

        if (mult > oldMult && mult >= 3) {
            // Streak tier announcement
            this.state.streakTierDisplay = CONFIG.fx.streakTierDuration;
            this.state.streakTierText = '×' + mult + ' STREAK!';

            if (mult >= 5) {
                Audio.play('streakMilestone');
                this.particles.emit(CONFIG.canvas.width / 2, CONFIG.canvas.height / 2, CONFIG.fx.streakParticles, {
                    color: '#ffcc00', speed: 200, life: 0.8, size: 5
                });
            }
        }
    },

    // --- Level Up ---
    _checkLevelUp() {
        const s = this.state;
        const lvls = CONFIG.levels;
        let newLevel = s.level;
        for (let i = lvls.length - 1; i >= 0; i--) {
            if (s.score >= lvls[i].threshold) { newLevel = i + 1; break; }
        }
        // Check beyond defined levels
        if (newLevel >= lvls.length) {
            const lastThreshold = lvls[lvls.length - 1].threshold;
            const extra = Math.floor((s.score - lastThreshold) / 10000);
            newLevel = lvls.length + extra;
        }

        if (newLevel > s.level) {
            s.level = newLevel;
            s.levelUpDisplay = 2.0;
            s.levelUpTimer = 1.2; // Brief spawn pause
            Audio.play('levelUp');
            Haptic.levelUp();
            this.particles.emit(CONFIG.canvas.width / 2, CONFIG.canvas.height / 2, CONFIG.fx.levelUpParticles, {
                color: '#ff3333', speed: 180, life: 0.9, size: 4
            });
            this._updateMobileLanes();
        }
    },

    // --- Shake ---
    _triggerShake(intensity, duration) {
        this.shake.intensity = intensity;
        this.shake.duration = duration;
        this.shake.timer = duration;
    },

    // ==========================================================================
    // RENDER
    // ==========================================================================

    _render() {
        const ctx = this.ctx;
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        const L = CONFIG.layout;

        // Background
        ctx.fillStyle = '#06080c';
        ctx.fillRect(0, 0, W, H);

        // Scanlines
        ctx.drawImage(Effects.scanlines, 0, 0);

        ctx.save();
        ctx.translate(this.shake.x, this.shake.y);

        // Lanes
        this._drawLanes(ctx);

        // Milestones
        this._drawMilestones(ctx);

        // Intercept line
        this._drawInterceptLine(ctx);

        // Floating texts
        this._drawFloatingTexts(ctx);

        // Particles
        this.particles.draw(ctx);

        ctx.restore();

        // Debt clock
        this._drawDebtClock(ctx);

        // HUD
        this._drawHUD(ctx);

        // Key hints
        this._drawKeyHints(ctx);

        // Ticker
        this._drawTicker(ctx);

        // Vignette
        ctx.drawImage(Effects.vignette, 0, 0);

        // Danger vignette (last life)
        if (this.state.dangerPulse > 0) {
            const pulse = Math.sin(this.state.dangerPulse) * 0.5 + 0.5;
            ctx.fillStyle = `rgba(255, 0, 0, ${0.05 + pulse * 0.08})`;
            ctx.fillRect(0, 0, W, H);
        }

        // Screen flash
        if (this.flashAlpha > 0) {
            ctx.fillStyle = this.flashColor;
            ctx.globalAlpha = this.flashAlpha;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            this.flashAlpha *= CONFIG.fx.flashDecay;
            if (this.flashAlpha < 0.005) this.flashAlpha = 0;
        }

        // Freeze overlay
        if (this.state.freezeTimer > 0) {
            this._drawFreezeOverlay(ctx);
        }

        // Level up display
        if (this.state.levelUpDisplay > 0) {
            this._drawLevelUpOverlay(ctx);
        }

        // Streak tier announcement
        if (this.state.streakTierDisplay > 0) {
            ctx.globalAlpha = Math.min(1, this.state.streakTierDisplay * 2);
            ctx.font = 'bold 24px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffcc00';
            ctx.shadowColor = '#ffcc00';
            ctx.shadowBlur = 12;
            ctx.fillText(this.state.streakTierText, W / 2, H * 0.32);
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
        }

        // Streak break display
        if (this.state.streakBreakDisplay > 0) {
            ctx.globalAlpha = Math.min(1, this.state.streakBreakDisplay);
            ctx.font = 'bold 20px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ff4444';
            ctx.fillText(this.state.streakBreakText, W / 2, H * 0.62);
            ctx.globalAlpha = 1;
        }

        // Pause overlay
        if (this.state.paused && this.state.running) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 44px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('PAUSED', W / 2, H / 2 - 20);
            ctx.font = '16px "Inter", sans-serif';
            ctx.fillStyle = '#aaa';
            ctx.fillText('Press P or tap Resume', W / 2, H / 2 + 22);
        }
    },

    // --- Draw Lanes ---
    _drawLanes(ctx) {
        const lanes = this._getLanePositions();
        const L = CONFIG.layout;

        for (let i = 0; i < lanes.length; i++) {
            const lp = lanes[i];
            const flash = this.state.laneFlash[i] || 0;

            // Lane background
            ctx.fillStyle = `rgba(255, 40, 40, ${0.03 + flash * 0.08})`;
            ctx.fillRect(lp.x, L.laneTop, lp.width, L.interceptY - L.laneTop + 40);

            // Lane borders
            ctx.strokeStyle = `rgba(255, 50, 50, ${0.12 + flash * 0.25})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(lp.x, L.laneTop, lp.width, L.interceptY - L.laneTop + 40);

            // Lane label at top
            ctx.font = 'bold 11px "Inter", sans-serif';
            ctx.fillStyle = `rgba(255, 100, 100, ${0.5 + flash * 0.3})`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            const cfg = CONFIG.laneConfigs[lanes.length];
            if (cfg && cfg[i]) {
                ctx.fillText(cfg[i].label, lp.cx, L.laneTop + 4);
            }
        }
    },

    // --- Draw Milestones ---
    _drawMilestones(ctx) {
        const lanes = this._getLanePositions();
        const L = CONFIG.layout;
        const cfg = this._getLevelConfig();
        const travel = L.interceptY - L.laneTop;

        for (const m of this.milestones) {
            const timeUntil = m.targetTime - this.state.gameTime;
            const progress = 1 - (timeUntil / cfg.travel);
            const y = L.laneTop + progress * travel;

            // Skip if out of view
            if (y < L.laneTop - CONFIG.milestone.height || y > L.interceptY + 60) continue;

            const lp = lanes[m.lane];
            if (!lp) continue;

            const mW = lp.width - 16;
            const mH = CONFIG.milestone.height;
            const mx = lp.cx - mW / 2;
            const my = y - mH / 2;

            // Visual feedback for hit/missed
            let alpha = 1;
            if (m.hit || m.missed) {
                const since = this.state.gameTime - m.targetTime;
                alpha = Math.max(0, 1 - since * 4);
            }
            ctx.globalAlpha = alpha;

            // Timing proximity — intensify glow as milestone approaches intercept
            const timeDiff = Math.abs(this.state.gameTime - m.targetTime);
            const inGoodWindow = !m.hit && !m.missed && timeDiff <= CONFIG.timing.good;
            const perfectWindow = this.state.isMobile ? CONFIG.timing.perfectMobile : CONFIG.timing.perfect;
            const inPerfectWindow = !m.hit && !m.missed && timeDiff <= perfectWindow;
            const proximityGlow = inGoodWindow ? (1 - timeDiff / CONFIG.timing.good) : 0;

            // Card background + glow
            const r = CONFIG.milestone.cornerRadius;
            const baseBlur = 10 + proximityGlow * 16;
            if (m.type === 'red') {
                ctx.shadowColor = '#ff3333';
                ctx.shadowBlur = baseBlur;
                ctx.fillStyle = m.hit ? '#1a3320' : (inPerfectWindow ? '#4a1515' : '#3a1111');
            } else if (m.type === 'blue') {
                ctx.shadowColor = '#3388ff';
                ctx.shadowBlur = baseBlur;
                ctx.fillStyle = m.hit ? '#331111' : '#0d1a33';
            } else { // black — darker, more ominous
                ctx.shadowColor = '#550066';
                ctx.shadowBlur = 4 + proximityGlow * 8;
                ctx.fillStyle = m.hit ? '#110018' : '#050508';
                if (!m.hit && Math.random() < 0.1) {
                    ctx.fillStyle = '#0c0514';
                }
            }

            // Rounded rect
            this._roundRect(ctx, mx, my, mW, mH, r);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Border
            ctx.strokeStyle = m.type === 'red' ? '#ff4444'
                            : m.type === 'blue' ? '#4499ff'
                            : '#440066';
            ctx.lineWidth = 1.5 + proximityGlow * 1.5;
            this._roundRect(ctx, mx, my, mW, mH, r);
            ctx.stroke();

            // Type indicator stripe at left
            ctx.fillStyle = m.type === 'red' ? '#ff3333'
                          : m.type === 'blue' ? '#3388ff'
                          : '#330055';
            ctx.fillRect(mx, my + 4, 4, mH - 8);

            // Label text
            ctx.font = 'bold 13px "Courier New", monospace';
            ctx.fillStyle = m.type === 'red' ? '#ffcccc'
                          : m.type === 'blue' ? '#aaccff'
                          : '#9966aa';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Truncate if needed
            let label = m.label;
            ctx.fillText(label, lp.cx, my + mH / 2);

            ctx.globalAlpha = 1;
        }
    },

    // --- Intercept Line ---
    _drawInterceptLine(ctx) {
        const L = CONFIG.layout;
        const W = CONFIG.canvas.width;
        const y = L.interceptY;

        // Check if any milestone is in timing window
        let closestProximity = 0;
        for (const m of this.milestones) {
            if (m.hit || m.missed) continue;
            const diff = Math.abs(this.state.gameTime - m.targetTime);
            if (diff <= CONFIG.timing.good) {
                const prox = 1 - diff / CONFIG.timing.good;
                if (prox > closestProximity) closestProximity = prox;
            }
        }

        // Timing zone glow — intensifies when milestones are in range
        const zoneH = 30;
        const baseGlow = 0.06 + closestProximity * 0.12;
        const peakGlow = 0.12 + closestProximity * 0.2;
        const grad = ctx.createLinearGradient(0, y - zoneH, 0, y + zoneH);
        grad.addColorStop(0, 'rgba(255, 50, 50, 0)');
        grad.addColorStop(0.4, `rgba(255, 50, 50, ${baseGlow})`);
        grad.addColorStop(0.5, `rgba(255, 50, 50, ${peakGlow})`);
        grad.addColorStop(0.6, `rgba(255, 50, 50, ${baseGlow})`);
        grad.addColorStop(1, 'rgba(255, 50, 50, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(40, y - zoneH, W - 80, zoneH * 2);

        // Line — pulses brighter when milestones are close
        const pulse = 0.6 + Math.sin(this.state.ticks * 0.05) * 0.4;
        const lineAlpha = 0.5 + pulse * 0.3 + closestProximity * 0.2;
        ctx.strokeStyle = `rgba(255, 60, 60, ${Math.min(1, lineAlpha)})`;
        ctx.lineWidth = 2 + closestProximity * 1.5;
        ctx.shadowColor = '#ff3333';
        ctx.shadowBlur = 8 * pulse + closestProximity * 12;
        ctx.beginPath();
        ctx.moveTo(40, y);
        ctx.lineTo(W - 40, y);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // #4: Perfect zone tick marks — fixed target reference per lane
        const lanes = this._getLanePositions();
        ctx.strokeStyle = 'rgba(255, 220, 0, 0.35)';
        ctx.lineWidth = 2;
        for (const lp of lanes) {
            ctx.beginPath();
            ctx.moveTo(lp.cx, y - 5);
            ctx.lineTo(lp.cx, y + 5);
            ctx.stroke();
        }
    },
    _drawDebtClock(ctx) {
        const L = CONFIG.layout;
        const W = CONFIG.canvas.width;
        const s = this.state;

        // Background bar
        ctx.fillStyle = 'rgba(20, 0, 0, 0.85)';
        ctx.fillRect(0, L.clockTop, W, L.clockHeight);
        ctx.strokeStyle = 'rgba(255, 50, 50, 0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, L.clockTop + L.clockHeight);
        ctx.lineTo(W, L.clockTop + L.clockHeight);
        ctx.stroke();

        // Calculate debt
        const realDebt = CONFIG.debt.refValue + (Date.now() - CONFIG.debt.refDate) * CONFIG.debt.ratePerMs;
        const displayDebt = realDebt + s.debtSurge - s.debtPushback;
        const formatted = '$' + Math.floor(Math.max(0, displayDebt)).toLocaleString('en-US');

        // Main number
        const clockPulse = s.debtSurge > 10000 ? 1.2 : (s.debtPushback > 10000 ? 0.6 : 1);
        ctx.font = 'bold 28px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = s.debtPushback > 1_000_000 ? '#44ff88' : '#ff3333';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 6 * clockPulse;
        ctx.fillText(formatted, W / 2, L.clockTop + 22);
        ctx.shadowBlur = 0;

        // Sub-stats
        const perCitizen = Math.floor(displayDebt / CONFIG.debt.perCitizen).toLocaleString('en-US');
        const perTaxpayer = Math.floor(displayDebt / CONFIG.debt.perTaxpayer).toLocaleString('en-US');
        ctx.font = '10px "Courier New", monospace';
        ctx.fillStyle = '#ff666688';
        ctx.fillText(`Per Citizen: $${perCitizen}   |   Per Taxpayer: $${perTaxpayer}`, W / 2, L.clockTop + 43);

        // Label
        ctx.font = 'bold 9px "Inter", sans-serif';
        ctx.fillStyle = '#ff444466';
        ctx.textAlign = 'left';
        ctx.fillText('US NATIONAL DEBT', 12, L.clockTop + 16);
        ctx.textAlign = 'right';
        ctx.fillText('REAL-TIME', W - 12, L.clockTop + 16);
    },

    // --- HUD ---
    _drawHUD(ctx) {
        const L = CONFIG.layout;
        const W = CONFIG.canvas.width;
        const s = this.state;
        const y = L.hudY + L.hudHeight / 2;

        ctx.fillStyle = 'rgba(6, 8, 12, 0.8)';
        ctx.fillRect(0, L.hudY, W, L.hudHeight);

        // Score (left)
        ctx.font = 'bold 13px "Inter", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('SCORE: ' + s.displayScore.toLocaleString(), 14, y);

        // High score (below score text)
        if (s.highScore > 0) {
            const beating = s.score >= s.highScore && s.score > 0;
            ctx.font = '9px "Inter", sans-serif';
            ctx.fillStyle = beating ? '#ffcc00' : '#ffffff35';
            ctx.fillText(beating ? '★ NEW BEST' : 'HI: ' + s.highScore.toLocaleString(), 14, y + 10);
        }

        // Lives (center)
        ctx.textAlign = 'center';
        const hearts = '❤️'.repeat(Math.max(0, s.lives));
        ctx.font = '13px sans-serif';
        ctx.fillText(hearts || '💀', W / 2 - 30, y);

        // Streak (center-right)
        if (s.multiplier > 1) {
            ctx.font = 'bold 14px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc00';
            ctx.textAlign = 'center';
            ctx.fillText('×' + s.multiplier, W / 2 + 50, y);

            ctx.font = '10px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc0088';
            ctx.fillText(s.streak + ' streak', W / 2 + 50, y + 10);
        }

        // Level (right)
        ctx.font = 'bold 12px "Inter", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ff6666';
        ctx.fillText('LVL ' + s.level, W - 14, y);
    },

    // --- Key Hints ---
    _drawKeyHints(ctx) {
        const lanes = this._getLanePositions();
        const cfg = CONFIG.laneConfigs[lanes.length];
        const y = CONFIG.layout.hintsY;

        ctx.font = '10px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ff555544';

        for (let i = 0; i < lanes.length; i++) {
            const hint = cfg?.[i]?.key || '';
            ctx.fillText(hint, lanes[i].cx, y);
        }

        // Mobile hint
        if ('ontouchstart' in window) {
            ctx.fillText('TAP LANE TO INTERCEPT', CONFIG.canvas.width / 2, y + 14);
        }
    },

    // --- Ticker ---
    _drawTicker(ctx) {
        const L = CONFIG.layout;
        const W = CONFIG.canvas.width;

        // Background
        ctx.fillStyle = 'rgba(30, 0, 0, 0.9)';
        ctx.fillRect(0, L.tickerY, W, L.tickerHeight);

        // Top line
        ctx.strokeStyle = '#ff333344';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, L.tickerY);
        ctx.lineTo(W, L.tickerY);
        ctx.stroke();

        // Text
        ctx.font = 'bold 11px "Courier New", monospace';
        ctx.fillStyle = '#ff5555';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        // Clip to ticker area
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, L.tickerY, W, L.tickerHeight);
        ctx.clip();

        const textWidth = ctx.measureText(this.ticker.text).width;
        let tx = this.ticker.offset % (textWidth + W);
        if (tx > 0) tx -= (textWidth + W);

        ctx.fillText(this.ticker.text, W + tx, L.tickerY + L.tickerHeight / 2);
        // Draw a second copy for seamless loop
        ctx.fillText(this.ticker.text, W + tx + textWidth + 100, L.tickerY + L.tickerHeight / 2);

        ctx.restore();
    },

    // --- Floating Texts ---
    _drawFloatingTexts(ctx) {
        for (const ft of this.floatingTexts) {
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.font = 'bold 18px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
        }
        ctx.globalAlpha = 1;
    },

    // --- Freeze Overlay ---
    _drawFreezeOverlay(ctx) {
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;

        // Static noise
        ctx.globalAlpha = 0.08;
        for (let i = 0; i < CONFIG.fx.freezeNoiseLines; i++) {
            const v = Math.random() > 0.5 ? 255 : 0;
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.fillRect(
                Math.random() * W,
                Math.random() * H,
                3 + Math.random() * 8,
                1 + Math.random() * 3
            );
        }
        ctx.globalAlpha = 1;

        // Overlay
        ctx.fillStyle = 'rgba(100, 0, 180, 0.15)';
        ctx.fillRect(0, 0, W, H);

        // Text
        ctx.font = 'bold 32px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#aa00ff';
        ctx.shadowBlur = 20;
        ctx.fillText('SYSTEM FROZEN', W / 2, H / 2 - 10);
        ctx.font = '16px "Courier New", monospace';
        ctx.fillStyle = '#ccaaff';
        ctx.fillText(this.state.freezeTimer.toFixed(1) + 's', W / 2, H / 2 + 18);
        ctx.shadowBlur = 0;
    },

    // --- Level Up Overlay ---
    _drawLevelUpOverlay(ctx) {
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        const progress = this.state.levelUpDisplay / 2.0;
        const alpha = Math.min(1, this.state.levelUpDisplay * 1.5);

        ctx.globalAlpha = alpha;
        ctx.font = 'bold 48px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ff3333';
        ctx.shadowColor = '#ff3333';
        ctx.shadowBlur = 20;
        ctx.fillText('LEVEL ' + this.state.level, W / 2, H * 0.38);
        ctx.shadowBlur = 0;
        ctx.font = '14px "Inter", sans-serif';
        ctx.fillStyle = '#ff8888';
        ctx.fillText("DON'T EVER BELIEVE THEM", W / 2, H * 0.38 + 32);
        ctx.globalAlpha = 1;
    },

    // --- Mobile Lane Buttons ---
    _updateMobileLanes() {
        const container = document.getElementById('mobileLaneBtns');
        if (!container) return;
        const cfg = this._getLevelConfig();
        const laneCfg = CONFIG.laneConfigs[cfg.lanes] || CONFIG.laneConfigs[1];
        container.innerHTML = '';
        for (let i = 0; i < laneCfg.length; i++) {
            const btn = document.createElement('button');
            btn.className = 'lane-btn';
            btn.innerHTML = `INTERCEPT<span class="lane-label">${laneCfg[i].label}</span>`;
            const lane = i;
            const handler = (e) => {
                e.preventDefault();
                if (this.state.running && !this.state.paused) {
                    Input._queue.push(lane);
                }
            };
            btn.addEventListener('touchstart', handler, { passive: false });
            btn.addEventListener('mousedown', handler);
            container.appendChild(btn);
        }
    },

    // --- Utility ---
    _roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }
};

// =============================================================================
// SCORE SUBMISSION — Preserved pattern from site architecture
// =============================================================================

async function setupScoreSubmissionUI(finalScore) {
    const container = document.getElementById('scoreSubmitContainer');
    if (!container) return;

    // Guard: wallet address
    const walletAddress = localStorage.getItem('walletAddress');
    if (!walletAddress) {
        container.innerHTML = `
            <div class="score-gate-message">
                <p style="color:#888;font-size:0.95rem;margin-bottom:10px;">🔒 Connect a wallet to submit scores</p>
                <button class="game-btn" onclick="document.getElementById('wallet-connect-btn')?.click()" style="padding:10px 20px;font-size:0.9rem;">
                    Connect Wallet
                </button>
            </div>`;
        return;
    }

    // Guard: check external functions exist before calling
    if (typeof window.getSupabaseClient !== 'function') {
        container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
        return;
    }

    try {
        const supabaseClient = window.getSupabaseClient();
        if (!supabaseClient) {
            container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
            return;
        }

        const { data: profile } = await supabaseClient
            .from('profiles').select('id, username').eq('wallet_address', walletAddress).single();

        if (!profile) {
            container.innerHTML = `
                <div class="score-gate-message">
                    <p style="color:#888;font-size:0.95rem;margin-bottom:10px;">📝 Create a profile to submit scores</p>
                    <button class="game-btn" onclick="window.location.href='profile.html?user='+localStorage.getItem('walletAddress')" style="padding:10px 20px;font-size:0.9rem;">
                        Create Profile
                    </button>
                </div>`;
            return;
        }

        // Guard: balance check
        if (typeof window.fetchTokenBalance !== 'function') {
            container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Balance check unavailable</p>`;
            return;
        }

        const balance = await window.fetchTokenBalance();
        const minBalance = (typeof GATING_CONFIG !== 'undefined' && GATING_CONFIG.GAME_SCORE_SUBMIT_MIN) || 0;
        if (balance < minBalance) {
            container.innerHTML = `
                <div class="score-gate-message">
                    <p style="color:#ff5555;font-size:0.95rem;">⚠️ Requires ${minBalance.toLocaleString()} $DEBT</p>
                    <p style="color:#666;font-size:0.85rem;">Balance: ${balance.toLocaleString()} $DEBT</p>
                </div>`;
            return;
        }

        container.innerHTML = `
            <div class="score-submit-form">
                <button class="game-btn submit-score-btn" id="submitScoreBtn">📊 Submit Score to Leaderboard</button>
                <p class="submit-status" id="submitStatus"></p>
            </div>`;

        const btn = document.getElementById('submitScoreBtn');
        const status = document.getElementById('submitStatus');
        btn.onclick = async () => {
            btn.disabled = true;
            btn.textContent = 'Submitting...';
            status.textContent = '';
            try {
                if (typeof window.submitScore !== 'function') {
                    throw new Error('submitScore not available');
                }
                const result = await window.submitScore('debt-clock-racer', finalScore);

                if (result && result.success) {
                    btn.textContent = '✅ Score Submitted';
                    if (typeof window.showXPFeedback === 'function') {
                        window.showXPFeedback(container, result);
                    } else {
                        status.textContent = '✅ Score submitted!';
                        status.className = 'submit-status success';
                    }
                } else {
                    status.textContent = '❌ Failed to submit score';
                    status.className = 'submit-status error';
                    btn.disabled = false;
                    btn.textContent = '📊 Try Again';
                }
            } catch (err) {
                console.error('Submit error:', err);
                status.textContent = '❌ Submission error';
                status.className = 'submit-status error';
                btn.disabled = false;
                btn.textContent = '📊 Try Again';
            }
        };
    } catch (err) {
        console.error('Score submission UI error:', err);
        container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
    }
}

// =============================================================================
// BOOT
// =============================================================================

document.addEventListener('DOMContentLoaded', () => Game.init());
