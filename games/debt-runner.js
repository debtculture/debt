/* =============================================================================
   DEBT RUNNER v3.0 — Side-Scrolling Endless Runner
   Run for your life as the system collapses. Jump the bills. Duck the propaganda.
   "Don't Ever Believe Them"
   Vanilla JS · Canvas API · Web Audio API
   ============================================================================= */

// =============================================================================
// CONFIG
// =============================================================================

const CONFIG = {
    canvas: { width: 800, height: 550 },

    player: {
        x: 150,                     // fixed horizontal position
        width: 40,
        height: 64,
        duckHeight: 36,             // height while ducking
        jumpForce: -820,            // px/sec (negative = up)
        gravity: 2400,              // px/sec²
        invincTime: 1.5,            // seconds after hit
        startLives: 3,
        maxLives: 5,
        hitboxInsetX: 0.18,         // 18% inset on each side for forgiveness
        hitboxInsetY: 0.12,
        trailLength: 6
    },

    ground: {
        y: 460,                     // top of ground line
        stripeWidth: 60,
        stripeGap: 30,
        stripeColor: '#ffffff22'
    },

    speed: {
        // World scroll speed in px/sec by phase
        byPhase: [320, 400, 490, 590, 700, 820],
        // Smooth interpolation between phase speeds takes this many seconds
        rampTime: 1.5
    },

    spawn: {
        // [minSec, maxSec] gap between obstacles per phase
        intervalByPhase: [
            [1.4, 2.1],
            [1.2, 1.8],
            [1.0, 1.6],
            [0.9, 1.4],
            [0.8, 1.2],
            [0.7, 1.05]
        ],
        // After an obstacle, chance to also spawn a token in the gap
        tokenChance: 0.55,
        // Chance that an obstacle is HIGH (duck) vs LOW (jump). Ramps up with phase.
        highChanceByPhase: [0.20, 0.28, 0.34, 0.40, 0.45, 0.50]
    },

    obstacles: {
        // LOW obstacles — sit on ground, must JUMP to clear
        low: [
            { name: 'TAX BILL',    w: 32, h: 38, color: '#cc2222', accent: '#ffaa44' },
            { name: 'SUBPOENA',    w: 28, h: 42, color: '#dddddd', accent: '#cc2222' },
            { name: 'AUDIT',       w: 42, h: 34, color: '#aa6622', accent: '#ffcc66' },
            { name: 'REPO NOTICE', w: 34, h: 40, color: '#882211', accent: '#ff5544' }
        ],
        // HIGH obstacles — float at head-height, must DUCK to pass under
        // gapBottom = ground.y - this many px (the duckable space below)
        high: [
            { name: 'BAILOUT', w: 96, h: 32, color: '#444466', accent: '#88aaff', gapBottom: 38 },
            { name: 'FED DRONE', w: 64, h: 36, color: '#222222', accent: '#aa44ff', gapBottom: 42 },
            { name: 'INFLATION', w: 80, h: 30, color: '#aa3333', accent: '#ffcc44', gapBottom: 36 }
        ]
    },

    token: {
        size: 24,
        spawnY: 380,                // floats just above jump-peak height
        bobAmount: 8,
        bobSpeed: 4,
        value: 50,
        magnetRange: 80
    },

    nearMiss: {
        margin: 12,                 // px of clearance considered "near miss"
        bonus: 30
    },

    streak: {
        // Consecutive obstacles dodged for each multiplier tier
        tiers: [
            { min: 0,  mult: 1 },
            { min: 5,  mult: 2 },
            { min: 12, mult: 3 },
            { min: 25, mult: 5 },
            { min: 50, mult: 10 }
        ]
    },

    scoring: {
        distancePerSec: 12,         // base distance score per second at phase 0
        dodgeBase: 10,              // points per obstacle dodged (× multiplier × phase factor)
        phaseMultiplier: [1, 1.2, 1.5, 1.8, 2.2, 2.6]
    },

    phases: [
        { name: 'DAY SHIFT',       score: 0,     skyTop: '#1a2540', skyBot: '#3a5070', ground: '#1a1a22', headline: '' },
        { name: 'RUSH HOUR',       score: 250,   skyTop: '#3a2515', skyBot: '#7a4520', ground: '#1a1510', headline: 'ECONOMY STILL FINE' },
        { name: 'DEBT NOTICE',     score: 800,   skyTop: '#5a1810', skyBot: '#993a18', ground: '#1a0e08', headline: 'NOTHING TO SEE HERE' },
        { name: 'AUDIT',           score: 2000,  skyTop: '#0a0a28', skyBot: '#1a1a48', ground: '#0a0a14', headline: 'THE FED IS WATCHING' },
        { name: 'FORECLOSURE',     score: 4500,  skyTop: '#2a0505', skyBot: '#500a0a', ground: '#0e0404', headline: 'MARKETS IN FREEFALL' },
        { name: 'SYSTEM COLLAPSE', score: 9000,  skyTop: '#080000', skyBot: '#220404', ground: '#080202', headline: 'DONT EVER BELIEVE THEM' }
    ],

    fx: {
        scoreSmoothing: 0.14,
        flashDecay: 0.86,
        hitParticles: 24,
        nearMissParticles: 8,
        tokenParticles: 10,
        phaseParticles: 30,
        comboParticles: 14,
        comboDisplayDur: 1.4,
        comboBreakDur: 0.8,
        levelUpDisplayDur: 2.0,
        nearMissFlashDur: 0.5,
        gameOverDelay: 500
    },

    flash: {
        hit:      { color: '#ff2222', alpha: 0.35 },
        nearMiss: { color: '#ffdd44', alpha: 0.08 },
        token:    { color: '#33ff88', alpha: 0.10 },
        phase:    { color: '#ffcc00', alpha: 0.12 },
        gameOver: { color: '#ff0000', alpha: 0.45 }
    },

    shake: { hitIntensity: 7, hitDuration: 0.28 },
    particles: { max: 320 },
    audio: { master: 0.22 }
};

// =============================================================================
// HAPTIC
// =============================================================================

const Haptic = {
    _supported: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
    tap()       { if (this._supported) navigator.vibrate(10); },
    hit()       { if (this._supported) navigator.vibrate([15, 30, 25]); },
    nearMiss()  { if (this._supported) navigator.vibrate(8); },
    token()     { if (this._supported) navigator.vibrate(6); },
    phase()     { if (this._supported) navigator.vibrate([20, 40, 20, 40, 30]); },
    gameOver()  { if (this._supported) navigator.vibrate([40, 50, 60]); }
};

// =============================================================================
// AUDIO
// =============================================================================

const Audio = {
    ctx: null,
    enabled: true,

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
        for (let i = 0; i < d.length; i++) {
            d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
        }
        const s = this.ctx.createBufferSource();
        const g = this.ctx.createGain();
        s.buffer = buf;
        g.gain.value = vol * CONFIG.audio.master;
        s.connect(g).connect(this.ctx.destination);
        s.start();
    },

    play(sound) {
        if (!this.ctx || !this.enabled) return;
        switch (sound) {
            case 'jump':
                this.tone(440, 0.06, 'sine', 0.15);
                this.tone(660, 0.08, 'sine', 0.12, 0.04);
                break;
            case 'duck':
                this.tone(220, 0.08, 'sine', 0.12);
                break;
            case 'hit':
                this.noise(0.18, 0.4);
                this.tone(90, 0.25, 'square', 0.2);
                break;
            case 'token':
                this.tone(880, 0.05, 'sine', 0.14);
                this.tone(1320, 0.08, 'sine', 0.12, 0.03);
                break;
            case 'nearMiss':
                this.tone(1100, 0.04, 'sine', 0.14);
                this.tone(1600, 0.05, 'sine', 0.10, 0.02);
                break;
            case 'phaseUp':
                this.tone(523, 0.1, 'sine', 0.16);
                this.tone(659, 0.1, 'sine', 0.16, 0.08);
                this.tone(784, 0.12, 'sine', 0.18, 0.16);
                this.tone(1047, 0.2, 'sine', 0.20, 0.24);
                break;
            case 'comboBreak':
                this.tone(280, 0.12, 'sawtooth', 0.10);
                this.tone(180, 0.15, 'sawtooth', 0.08, 0.06);
                break;
            case 'comboTier':
                this.tone(880, 0.06, 'sine', 0.14);
                this.tone(1100, 0.08, 'sine', 0.14, 0.05);
                this.tone(1320, 0.1, 'sine', 0.16, 0.10);
                break;
            case 'gameOver':
                this.tone(440, 0.3, 'sawtooth', 0.12);
                this.tone(349, 0.3, 'sawtooth', 0.12, 0.25);
                this.tone(261, 0.5, 'sawtooth', 0.15, 0.5);
                break;
            case 'start':
                this.tone(523, 0.06, 'sine', 0.12);
                this.tone(659, 0.06, 'sine', 0.12, 0.06);
                this.tone(784, 0.12, 'sine', 0.15, 0.12);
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
            const speed = (cfg.speed || 120) * (0.4 + Math.random() * 0.7);
            this.pool.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1,
                decay: 1 / ((cfg.life || 0.5) * 60),
                size: cfg.size || 3,
                color: cfg.color || '#ff5555',
                gravity: cfg.gravity || 0,
                shape: cfg.shape || 'rect'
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
            if (p.shape === 'circle') {
                ctx.beginPath();
                ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
            }
        }
        ctx.globalAlpha = 1;
    }

    clear() { this.pool.length = 0; }
}

// =============================================================================
// INPUT
// =============================================================================

const Input = {
    jumpQueued: false,
    duckHeld: false,
    isMobile: false,
    _touchIds: { duck: null },

    init() {
        this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

        document.addEventListener('keydown', (e) => {
            const k = e.key.toLowerCase();
            if (k === 'p' || k === 'escape') {
                e.preventDefault();
                if (Game.state.running) Game.togglePause();
                return;
            }
            if (!Game.state.running || Game.state.paused) return;
            if (k === ' ' || k === 'arrowup' || k === 'w') {
                e.preventDefault();
                this.jumpQueued = true;
            }
            if (k === 's' || k === 'arrowdown' || k === 'shift') {
                e.preventDefault();
                this.duckHeld = true;
            }
        });

        document.addEventListener('keyup', (e) => {
            const k = e.key.toLowerCase();
            if (k === 's' || k === 'arrowdown' || k === 'shift') {
                this.duckHeld = false;
            }
        });

        // Bind touch on canvas after Game.canvas exists
        setTimeout(() => {
            if (!Game.canvas) return;
            Game.canvas.addEventListener('touchstart', (e) => {
                if (!Game.state.running || Game.state.paused) return;
                e.preventDefault();
                for (const t of e.changedTouches) {
                    const rect = Game.canvas.getBoundingClientRect();
                    const yRatio = (t.clientY - rect.top) / rect.height;
                    if (yRatio < 0.55) {
                        this.jumpQueued = true;
                    } else {
                        this.duckHeld = true;
                        this._touchIds.duck = t.identifier;
                    }
                }
            }, { passive: false });

            Game.canvas.addEventListener('touchend', (e) => {
                for (const t of e.changedTouches) {
                    if (t.identifier === this._touchIds.duck) {
                        this.duckHeld = false;
                        this._touchIds.duck = null;
                    }
                }
            }, { passive: false });

            Game.canvas.addEventListener('touchcancel', () => {
                this.duckHeld = false;
                this._touchIds.duck = null;
            }, { passive: false });

            // Mouse fallback for desktop testing
            Game.canvas.addEventListener('mousedown', (e) => {
                if (!Game.state.running || Game.state.paused) return;
                e.preventDefault();
                const rect = Game.canvas.getBoundingClientRect();
                const yRatio = (e.clientY - rect.top) / rect.height;
                if (yRatio < 0.55) this.jumpQueued = true;
                else this.duckHeld = true;
            });

            Game.canvas.addEventListener('mouseup', () => {
                this.duckHeld = false;
            });

            Game.canvas.addEventListener('mouseleave', () => {
                this.duckHeld = false;
            });
        }, 0);
    },

    consumeJump() {
        const j = this.jumpQueued;
        this.jumpQueued = false;
        return j;
    },

    reset() {
        this.jumpQueued = false;
        this.duckHeld = false;
        this._touchIds.duck = null;
    }
};

// =============================================================================
// PARALLAX BACKGROUND
// =============================================================================

const Bg = {
    farOffset: 0,    // distant skyline
    midOffset: 0,    // mid buildings
    groundOffset: 0, // ground stripes
    skyline: [],     // pre-generated silhouette points

    init() {
        // Pre-generate distant skyline silhouette (200 segments wide)
        this.skyline = [];
        for (let i = 0; i < 200; i++) {
            this.skyline.push({
                x: i * 24,
                w: 18 + Math.random() * 14,
                h: 30 + Math.random() * 80
            });
        }
    },

    update(worldSpeed) {
        const dt = 1 / 60;
        this.farOffset    += worldSpeed * dt * 0.08;
        this.midOffset    += worldSpeed * dt * 0.30;
        this.groundOffset += worldSpeed * dt;

        const W = CONFIG.canvas.width;
        if (this.farOffset > W * 4)    this.farOffset    -= W * 4;
        if (this.midOffset > W * 2)    this.midOffset    -= W * 2;
        if (this.groundOffset > 1000)  this.groundOffset -= 1000;
    },

    draw(ctx, phase) {
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        const groundY = CONFIG.ground.y;
        const ph = CONFIG.phases[Math.min(phase, CONFIG.phases.length - 1)];

        // Sky gradient
        const grad = ctx.createLinearGradient(0, 0, 0, groundY);
        grad.addColorStop(0, ph.skyTop);
        grad.addColorStop(1, ph.skyBot);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, groundY);

        // Distant skyline
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        const skyLen = this.skyline.length * 24;
        for (let pass = 0; pass < 2; pass++) {
            const baseX = -((this.farOffset) % skyLen) + pass * skyLen;
            for (const b of this.skyline) {
                const x = baseX + b.x;
                if (x + b.w < 0 || x > W) continue;
                ctx.fillRect(x, groundY - b.h, b.w, b.h);
            }
        }

        // Mid signs (red glow rectangles, like billboards)
        ctx.fillStyle = 'rgba(80, 10, 10, 0.35)';
        for (let i = 0; i < 8; i++) {
            const seed = i * 137;
            const x = ((-this.midOffset + seed) % (W * 2)) - 100;
            if (x < -120 || x > W) continue;
            const y = groundY - 130 - (i % 3) * 18;
            ctx.fillRect(x, y, 70, 30);
            ctx.fillStyle = '#ff333344';
            ctx.fillRect(x + 4, y + 4, 62, 22);
            ctx.fillStyle = 'rgba(80, 10, 10, 0.35)';
        }

        // Ground
        ctx.fillStyle = ph.ground;
        ctx.fillRect(0, groundY, W, H - groundY);

        // Ground stripes (fast scroll = world speed)
        const sw = CONFIG.ground.stripeWidth;
        const sg = CONFIG.ground.stripeGap;
        const stripePeriod = sw + sg;
        const startX = -((this.groundOffset) % stripePeriod);
        ctx.fillStyle = CONFIG.ground.stripeColor;
        for (let x = startX; x < W; x += stripePeriod) {
            ctx.fillRect(x, groundY + 8, sw, 4);
        }

        // Top edge of ground (highlight line)
        ctx.fillStyle = 'rgba(255, 80, 80, 0.20)';
        ctx.fillRect(0, groundY, W, 2);
    }
};

// =============================================================================
// GAME
// =============================================================================

const Game = {
    canvas: null,
    ctx: null,
    particles: new Particles(CONFIG.particles.max),

    state: {
        running: false,
        paused: false,
        gameTime: 0,
        ticks: 0,
        score: 0,
        displayScore: 0,
        distance: 0,             // px traveled
        lives: 3,
        phase: 0,
        prevPhase: 0,
        worldSpeed: 320,
        targetSpeed: 320,
        spawnTimer: 0,
        invinc: 0,
        streak: 0,
        bestStreak: 0,
        peakMultiplier: 1,
        multiplier: 1,
        totalTokens: 0,
        obstaclesDodged: 0,
        nearMissCount: 0,
        closestPx: 999,
        highScore: 0,
        comboDisplayTimer: 0,
        comboBreakTimer: 0,
        comboBreakText: '',
        levelUpTimer: 0,
        nearMissFlash: 0,
        flashAlpha: 0,
        flashColor: '#ffffff',
        phaseHeadline: '',
        phaseHeadlineTimer: 0,
        gameOverScheduled: false
    },

    player: {
        y: 0,
        velocityY: 0,
        isOnGround: true,
        isDucking: false,
        trail: [],
        runFrame: 0
    },

    obstacles: [],
    tokens: [],
    floatingTexts: [],

    shake: { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 },

    // ==========================================================================
    // INIT
    // ==========================================================================

    init() {
        this.canvas = document.getElementById('gameCanvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = CONFIG.canvas.width;
        this.canvas.height = CONFIG.canvas.height;

        try {
            this.state.highScore = parseInt(localStorage.getItem('debtRunnerHighScore')) || 0;
        } catch (e) {
            this.state.highScore = 0;
        }

        Audio.init();
        Input.init();
        Bg.init();

        // Reset player to ground
        this.player.y = CONFIG.ground.y - CONFIG.player.height;
        this.player.velocityY = 0;
        this.player.isOnGround = true;

        // Buttons
        document.getElementById('startBtn')?.addEventListener('click', () => this.start());
        document.getElementById('restartBtn')?.addEventListener('click', () => this.restart());
        document.getElementById('pauseBtn')?.addEventListener('click', () => this.togglePause());
        document.getElementById('pauseBtnMobile')?.addEventListener('click', () => this.togglePause());

        window.addEventListener('resize', () => this._resize());
        this._resize();

        // Auto-pause on tab hide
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

    _resize() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const ratio = CONFIG.canvas.width / CONFIG.canvas.height;
        if (vw <= 768 || (vh <= 500 && vw <= 1024)) {
            const maxW = vw - 12;
            const maxH = vh * (vh <= 500 ? 0.78 : 0.60);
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
    // CONTROL
    // ==========================================================================

    start() {
        const startEl = document.getElementById('startScreen');
        if (startEl) startEl.style.display = 'none';
        const pauseEl = document.getElementById('pauseBtn');
        if (pauseEl) pauseEl.style.display = 'block';

        Audio.resume();
        Audio.play('start');

        const s = this.state;
        s.running = true;
        s.paused = false;
        s.gameTime = 0;
        s.ticks = 0;
        s.score = 0;
        s.displayScore = 0;
        s.distance = 0;
        s.lives = CONFIG.player.startLives;
        s.phase = 0;
        s.prevPhase = 0;
        s.worldSpeed = CONFIG.speed.byPhase[0];
        s.targetSpeed = CONFIG.speed.byPhase[0];
        s.spawnTimer = 1.0;
        s.invinc = 0;
        s.streak = 0;
        s.bestStreak = 0;
        s.peakMultiplier = 1;
        s.multiplier = 1;
        s.totalTokens = 0;
        s.obstaclesDodged = 0;
        s.nearMissCount = 0;
        s.closestPx = 999;
        s.comboDisplayTimer = 0;
        s.comboBreakTimer = 0;
        s.comboBreakText = '';
        s.levelUpTimer = 0;
        s.nearMissFlash = 0;
        s.flashAlpha = 0;
        s.phaseHeadline = '';
        s.phaseHeadlineTimer = 0;
        s.gameOverScheduled = false;

        this.player.y = CONFIG.ground.y - CONFIG.player.height;
        this.player.velocityY = 0;
        this.player.isOnGround = true;
        this.player.isDucking = false;
        this.player.trail = [];
        this.player.runFrame = 0;

        this.obstacles = [];
        this.tokens = [];
        this.floatingTexts = [];
        this.particles.clear();
        this.shake = { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 };

        Input.reset();
    },

    restart() {
        const goEl = document.getElementById('gameOverScreen');
        if (goEl) goEl.classList.remove('active');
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
        this.state.gameOverScheduled = false;

        const pauseEl = document.getElementById('pauseBtn');
        if (pauseEl) pauseEl.style.display = 'none';

        Audio.play('gameOver');
        Haptic.gameOver();
        this.state.flashAlpha = CONFIG.flash.gameOver.alpha;
        this.state.flashColor = CONFIG.flash.gameOver.color;

        const s = this.state;
        if (s.score > s.highScore) {
            s.highScore = s.score;
            try { localStorage.setItem('debtRunnerHighScore', s.highScore); } catch (e) {}
            const hsn = document.getElementById('highScoreNotice');
            if (hsn) {
                hsn.textContent = '🏆 NEW HIGH SCORE! 🏆';
                hsn.classList.add('active');
            }
        } else {
            const hsn = document.getElementById('highScoreNotice');
            if (hsn) hsn.classList.remove('active');
        }

        // Populate final-stats DOM (preserved IDs from original)
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        set('finalScore', s.score.toLocaleString());
        set('finalPhase', CONFIG.phases[Math.min(s.phase, CONFIG.phases.length - 1)].name);
        set('finalDistance', Math.floor(s.distance).toLocaleString());
        set('finalTokens', s.totalTokens);
        set('finalDodged', s.obstaclesDodged);
        // closestPx → ms (time-to-impact at current world speed)
        if (s.closestPx < 999 && s.worldSpeed > 0) {
            set('finalClosest', Math.round(s.closestPx / s.worldSpeed * 1000) + 'ms');
        } else {
            set('finalClosest', '—');
        }
        set('finalNearMisses', s.nearMissCount);
        set('finalPeakMult', '×' + s.peakMultiplier);

        // Vanity: debt dodged (each obstacle = $250M dodged)
        const dd = s.obstaclesDodged * 250_000_000;
        set('finalDebtDodged',
            dd >= 1e12 ? '$' + (dd / 1e12).toFixed(1) + 'T' :
            dd >= 1e9  ? '$' + (dd / 1e9).toFixed(1) + 'B' :
            '$' + (dd / 1e6).toFixed(0) + 'M');

        // "Almost" message
        const almostEl = document.getElementById('almostMessage');
        if (almostEl) {
            let msg = '';
            const nextIdx = Math.min(s.phase + 1, CONFIG.phases.length - 1);
            if (nextIdx > s.phase) {
                const nextScore = CONFIG.phases[nextIdx].score;
                const prevScore = CONFIG.phases[s.phase].score;
                const progress = (s.score - prevScore) / (nextScore - prevScore);
                if (progress >= 0.6) {
                    msg = '🔥 ' + (nextScore - s.score).toLocaleString() + ' points from ' +
                        CONFIG.phases[nextIdx].name + ' — you were so close';
                }
            } else {
                msg = '💀 You reached SYSTEM COLLAPSE — respect';
            }
            almostEl.textContent = msg;
        }

        setTimeout(() => {
            const goEl = document.getElementById('gameOverScreen');
            if (goEl) goEl.classList.add('active');
            setupScoreSubmissionUI(s.score);
        }, CONFIG.fx.gameOverDelay);
    },

    // ==========================================================================
    // MAIN LOOP — fixed timestep
    // ==========================================================================

    _loop(now) {
        requestAnimationFrame((t) => this._loop(t));

        if (this.state.running && !this.state.paused) {
            let dt = (now - this._lastTime) / 1000;
            if (dt > 0.25) dt = 0.25;
            this._accumulator += dt;

            const STEP = 1 / 60;
            while (this._accumulator >= STEP) {
                this._update(STEP);
                this._accumulator -= STEP;
                this.state.ticks++;
            }
        }
        this._lastTime = now;

        // Always update visual systems (background continues animating on menus)
        if (!this.state.paused) {
            this.particles.update();
            Bg.update(this.state.running ? this.state.worldSpeed : 200);
        }

        this._render();
    },

    // ==========================================================================
    // UPDATE
    // ==========================================================================

    _update(dt) {
        const s = this.state;
        s.gameTime += dt;

        this._updateSpeed(dt);
        this._updatePlayer(dt);
        this._updateObstacles(dt);
        this._updateTokens(dt);
        this._spawn(dt);
        this._checkCollisions();
        this._updateScore(dt);
        this._checkPhase();
        this._updateTimers(dt);
        this._updateShake(dt);
    },

    _updateSpeed(dt) {
        const s = this.state;
        const targetIdx = Math.min(s.phase, CONFIG.speed.byPhase.length - 1);
        s.targetSpeed = CONFIG.speed.byPhase[targetIdx];
        // Smooth interpolation
        const k = Math.min(1, dt / CONFIG.speed.rampTime);
        s.worldSpeed += (s.targetSpeed - s.worldSpeed) * k;
    },

    _updatePlayer(dt) {
        const p = this.player;
        const s = this.state;
        const groundTop = CONFIG.ground.y;

        // Jump input — only when on ground and not ducking
        if (Input.consumeJump() && p.isOnGround && !p.isDucking) {
            p.velocityY = CONFIG.player.jumpForce;
            p.isOnGround = false;
            Audio.play('jump');
            Haptic.tap();
        }

        // Ducking — only on ground
        const wasDucking = p.isDucking;
        p.isDucking = Input.duckHeld && p.isOnGround;
        if (p.isDucking && !wasDucking) {
            Audio.play('duck');
        }

        // Gravity
        if (!p.isOnGround) {
            p.velocityY += CONFIG.player.gravity * dt;
            p.y += p.velocityY * dt;

            const restingY = groundTop - CONFIG.player.height;
            if (p.y >= restingY) {
                p.y = restingY;
                p.velocityY = 0;
                p.isOnGround = true;
            }
        } else {
            // Snap to ground (covers ducking shrink)
            p.y = groundTop - CONFIG.player.height;
        }

        // Run animation cycle
        p.runFrame += dt * 12;

        // Trail (only mid-jump for visual flair)
        if (!p.isOnGround) {
            p.trail.unshift({ x: CONFIG.player.x, y: p.y });
            if (p.trail.length > CONFIG.player.trailLength) p.trail.pop();
        } else if (p.trail.length > 0) {
            p.trail.pop();
        }
    },

    _hitbox() {
        const p = this.player;
        const groundTop = CONFIG.ground.y;
        const w = CONFIG.player.width;
        let h, y;
        if (p.isDucking) {
            h = CONFIG.player.duckHeight;
            y = groundTop - h;
        } else {
            h = CONFIG.player.height;
            y = p.y;
        }
        const insetX = w * CONFIG.player.hitboxInsetX;
        const insetY = h * CONFIG.player.hitboxInsetY;
        return {
            x: CONFIG.player.x + insetX,
            y: y + insetY,
            w: w - insetX * 2,
            h: h - insetY * 2,
            // Visual bounds (no inset) for closest-px tracking
            visX: CONFIG.player.x,
            visY: y,
            visW: w,
            visH: h
        };
    },

    _updateObstacles(dt) {
        const s = this.state;
        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const o = this.obstacles[i];
            o.x -= s.worldSpeed * dt;

            // Track closest approach (visual bounds vs visual obstacle bounds)
            if (!o.scored && !o.hit) {
                const hb = this._hitbox();
                // Check if obstacle is overlapping vertically with player visual
                const yOverlap = !(o.y + o.h < hb.visY || o.y > hb.visY + hb.visH);
                if (yOverlap) {
                    // Horizontal distance between bboxes
                    let xDist = Math.max(0,
                        Math.max(hb.visX - (o.x + o.w), o.x - (hb.visX + hb.visW)));
                    if (xDist < s.closestPx && xDist >= 0) {
                        // Only update closest when obstacle is in front of or overlapping player
                        if (o.x + o.w > hb.visX - 50) {
                            s.closestPx = xDist;
                        }
                    }
                }
            }

            // Score when obstacle fully passes the player
            if (!o.scored && (o.x + o.w) < CONFIG.player.x) {
                o.scored = true;
                this._onDodge(o);
            }

            // Remove off-screen
            if (o.x + o.w < -50) {
                this.obstacles.splice(i, 1);
            }
        }
    },

    _updateTokens(dt) {
        const s = this.state;
        const hb = this._hitbox();
        const playerCx = hb.visX + hb.visW / 2;
        const playerCy = hb.visY + hb.visH / 2;

        for (let i = this.tokens.length - 1; i >= 0; i--) {
            const tk = this.tokens[i];
            tk.x -= s.worldSpeed * dt;
            tk.bobPhase += dt * CONFIG.token.bobSpeed;

            // Off-screen
            if (tk.x + CONFIG.token.size < -20) {
                this.tokens.splice(i, 1);
                continue;
            }

            const tkY = tk.baseY + Math.sin(tk.bobPhase) * CONFIG.token.bobAmount;
            const tkCx = tk.x + CONFIG.token.size / 2;
            const tkCy = tkY + CONFIG.token.size / 2;

            // Collision check (circle-rect)
            const dx = Math.max(hb.x - tkCx, 0, tkCx - (hb.x + hb.w));
            const dy = Math.max(hb.y - tkCy, 0, tkCy - (hb.y + hb.h));
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < CONFIG.token.size / 2) {
                this.tokens.splice(i, 1);
                this._collectToken(tkCx, tkCy);
            }
        }
    },

    _spawn(dt) {
        const s = this.state;
        s.spawnTimer -= dt;
        if (s.spawnTimer > 0) return;

        const phaseIdx = Math.min(s.phase, CONFIG.spawn.intervalByPhase.length - 1);
        const [minI, maxI] = CONFIG.spawn.intervalByPhase[phaseIdx];
        s.spawnTimer = minI + Math.random() * (maxI - minI);

        // Decide LOW vs HIGH
        const highChance = CONFIG.spawn.highChanceByPhase[phaseIdx];
        const isHigh = Math.random() < highChance;

        const W = CONFIG.canvas.width;
        const groundY = CONFIG.ground.y;

        if (isHigh) {
            const pool = CONFIG.obstacles.high;
            const def = pool[Math.floor(Math.random() * pool.length)];
            this.obstacles.push({
                type: 'high',
                name: def.name,
                x: W + 10,
                y: groundY - def.gapBottom - def.h,
                w: def.w,
                h: def.h,
                color: def.color,
                accent: def.accent,
                scored: false,
                hit: false
            });
        } else {
            const pool = CONFIG.obstacles.low;
            const def = pool[Math.floor(Math.random() * pool.length)];
            this.obstacles.push({
                type: 'low',
                name: def.name,
                x: W + 10,
                y: groundY - def.h,
                w: def.w,
                h: def.h,
                color: def.color,
                accent: def.accent,
                scored: false,
                hit: false
            });
        }

        // Maybe spawn a token in the gap (after the next obstacle)
        if (Math.random() < CONFIG.spawn.tokenChance) {
            const tokenDelay = (minI + Math.random() * (maxI - minI)) * 0.5;
            const tokenX = W + 10 + s.worldSpeed * tokenDelay;
            this.tokens.push({
                x: tokenX,
                baseY: CONFIG.token.spawnY,
                bobPhase: Math.random() * Math.PI * 2
            });
        }
    },

    _checkCollisions() {
        const s = this.state;
        if (s.invinc > 0) return;

        const hb = this._hitbox();
        for (const o of this.obstacles) {
            if (o.hit || o.scored) continue;
            // Tight AABB
            if (hb.x < o.x + o.w &&
                hb.x + hb.w > o.x &&
                hb.y < o.y + o.h &&
                hb.y + hb.h > o.y) {
                o.hit = true;
                this._onHit(o);
                return; // one hit per frame
            }
        }
    },

    _onHit(obstacle) {
        const s = this.state;
        s.lives = Math.max(0, s.lives - 1);
        s.invinc = CONFIG.player.invincTime;

        // Streak break feedback
        if (s.streak > 0 && s.multiplier > 1) {
            s.comboBreakTimer = CONFIG.fx.comboBreakDur;
            s.comboBreakText = '×' + s.multiplier + ' STREAK LOST';
            Audio.play('comboBreak');
        }
        s.streak = 0;
        s.multiplier = 1;

        Audio.play('hit');
        Haptic.hit();
        this._triggerShake(CONFIG.shake.hitIntensity, CONFIG.shake.hitDuration);
        s.flashAlpha = CONFIG.flash.hit.alpha;
        s.flashColor = CONFIG.flash.hit.color;

        const hb = this._hitbox();
        this.particles.emit(
            hb.visX + hb.visW / 2,
            hb.visY + hb.visH / 2,
            CONFIG.fx.hitParticles,
            { color: '#ff3333', speed: 200, life: 0.5, size: 4 }
        );

        if (s.lives <= 0 && !s.gameOverScheduled) {
            s.gameOverScheduled = true;
            setTimeout(() => this.endGame(), CONFIG.fx.gameOverDelay);
        }
    },

    _onDodge(obstacle) {
        const s = this.state;
        s.streak++;
        if (s.streak > s.bestStreak) s.bestStreak = s.streak;
        s.obstaclesDodged++;
        this._updateMultiplier();

        // Award dodge points
        const phaseFactor = CONFIG.scoring.phaseMultiplier[Math.min(s.phase, CONFIG.scoring.phaseMultiplier.length - 1)];
        const pts = Math.round(CONFIG.scoring.dodgeBase * s.multiplier * phaseFactor);
        s.score += pts;

        // Was it a near miss? Compare visual bounds
        const hb = this._hitbox();
        const xGap = Math.max(0, hb.visX - (obstacle.x + obstacle.w));
        const yOverlap = !(obstacle.y + obstacle.h < hb.visY || obstacle.y > hb.visY + hb.visH);
        // For high obstacles, "near miss" = tight clearance overhead/below while passing under
        let nearMiss = false;
        if (obstacle.type === 'high') {
            const headRoom = hb.visY - (obstacle.y + obstacle.h);
            if (headRoom >= 0 && headRoom <= CONFIG.nearMiss.margin) nearMiss = true;
        } else {
            // Low obstacle: cleared by jumping. Near miss if feet were close to top of obstacle.
            const clearance = obstacle.y - (hb.visY + hb.visH);
            if (clearance >= 0 && clearance <= CONFIG.nearMiss.margin) nearMiss = true;
        }

        if (nearMiss) {
            const bonus = CONFIG.nearMiss.bonus * s.multiplier;
            s.score += bonus;
            s.nearMissCount++;
            s.nearMissFlash = CONFIG.fx.nearMissFlashDur;
            s.flashAlpha = CONFIG.flash.nearMiss.alpha;
            s.flashColor = CONFIG.flash.nearMiss.color;
            Audio.play('nearMiss');
            Haptic.nearMiss();
            this.floatingTexts.push({
                x: hb.visX + hb.visW / 2,
                y: hb.visY - 16,
                text: 'NEAR MISS +' + bonus,
                color: '#ffdd44',
                life: 0.8
            });
            this.particles.emit(
                hb.visX + hb.visW / 2,
                hb.visY,
                CONFIG.fx.nearMissParticles,
                { color: '#ffdd44', speed: 140, life: 0.4, size: 3, shape: 'circle' }
            );
        }
    },

    _updateMultiplier() {
        const s = this.state;
        const old = s.multiplier;
        let mult = 1;
        for (const t of CONFIG.streak.tiers) {
            if (s.streak >= t.min) mult = t.mult;
        }
        s.multiplier = mult;
        if (mult > s.peakMultiplier) s.peakMultiplier = mult;

        if (mult > old) {
            s.comboDisplayTimer = CONFIG.fx.comboDisplayDur;
            Audio.play('comboTier');
            this.particles.emit(
                CONFIG.canvas.width / 2,
                CONFIG.canvas.height / 2,
                CONFIG.fx.comboParticles,
                { color: '#ffcc00', speed: 180, life: 0.7, size: 4 }
            );
        }
    },

    _collectToken(cx, cy) {
        const s = this.state;
        const phaseFactor = CONFIG.scoring.phaseMultiplier[Math.min(s.phase, CONFIG.scoring.phaseMultiplier.length - 1)];
        const pts = Math.round(CONFIG.token.value * phaseFactor);
        s.score += pts;
        s.totalTokens++;

        Audio.play('token');
        Haptic.token();
        s.flashAlpha = CONFIG.flash.token.alpha;
        s.flashColor = CONFIG.flash.token.color;

        this.floatingTexts.push({
            x: cx, y: cy - 10,
            text: '+' + pts,
            color: '#33ff88',
            life: 0.7
        });
        this.particles.emit(cx, cy, CONFIG.fx.tokenParticles, {
            color: '#33ff88', speed: 120, life: 0.5, size: 3, shape: 'circle'
        });
    },

    _updateScore(dt) {
        const s = this.state;
        const phaseFactor = CONFIG.scoring.phaseMultiplier[Math.min(s.phase, CONFIG.scoring.phaseMultiplier.length - 1)];
        s.score += CONFIG.scoring.distancePerSec * phaseFactor * dt;
        s.distance += s.worldSpeed * dt / 10; // arbitrary distance unit

        // Smooth display
        if (s.displayScore < s.score) {
            s.displayScore += Math.ceil((s.score - s.displayScore) * CONFIG.fx.scoreSmoothing);
        }
    },

    _checkPhase() {
        const s = this.state;
        let newPhase = s.phase;
        for (let i = CONFIG.phases.length - 1; i >= 0; i--) {
            if (s.score >= CONFIG.phases[i].score) { newPhase = i; break; }
        }
        if (newPhase > s.phase) {
            s.phase = newPhase;
            s.levelUpTimer = CONFIG.fx.levelUpDisplayDur;
            const ph = CONFIG.phases[newPhase];
            if (ph.headline) {
                s.phaseHeadline = ph.headline;
                s.phaseHeadlineTimer = 2.5;
            }
            Audio.play('phaseUp');
            Haptic.phase();
            s.flashAlpha = CONFIG.flash.phase.alpha;
            s.flashColor = CONFIG.flash.phase.color;
            this.particles.emit(
                CONFIG.canvas.width / 2,
                CONFIG.canvas.height / 2,
                CONFIG.fx.phaseParticles,
                { color: '#ffcc00', speed: 200, life: 0.9, size: 4 }
            );
        }
    },

    _updateTimers(dt) {
        const s = this.state;
        if (s.invinc > 0) s.invinc = Math.max(0, s.invinc - dt);
        if (s.comboDisplayTimer > 0) s.comboDisplayTimer = Math.max(0, s.comboDisplayTimer - dt);
        if (s.comboBreakTimer > 0) s.comboBreakTimer = Math.max(0, s.comboBreakTimer - dt);
        if (s.levelUpTimer > 0) s.levelUpTimer = Math.max(0, s.levelUpTimer - dt);
        if (s.nearMissFlash > 0) s.nearMissFlash = Math.max(0, s.nearMissFlash - dt);
        if (s.phaseHeadlineTimer > 0) s.phaseHeadlineTimer = Math.max(0, s.phaseHeadlineTimer - dt);

        // Floating texts
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y -= 1;
            ft.life -= dt * 1.4;
            if (ft.life <= 0) this.floatingTexts.splice(i, 1);
        }
    },

    _updateShake(dt) {
        if (this.shake.timer > 0) {
            this.shake.timer -= dt;
            const p = Math.max(0, this.shake.timer / this.shake.duration);
            const ci = this.shake.intensity * p;
            this.shake.x = (Math.random() - 0.5) * ci * 2;
            this.shake.y = (Math.random() - 0.5) * ci * 2;
        } else {
            this.shake.x = 0;
            this.shake.y = 0;
        }
    },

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

        // Background (always renders, even on menu)
        Bg.draw(ctx, this.state.phase);

        // Apply shake to game-world layer
        ctx.save();
        ctx.translate(this.shake.x, this.shake.y);

        // Tokens (behind player so player can occlude during pickup)
        this._drawTokens(ctx);

        // Obstacles
        this._drawObstacles(ctx);

        // Player
        if (this.state.running || this.state.paused) this._drawPlayer(ctx);

        // Particles
        this.particles.draw(ctx);

        ctx.restore();

        // Floating texts (overlay layer, no shake)
        this._drawFloatingTexts(ctx);

        // HUD
        if (this.state.running || this.state.paused) this._drawHUD(ctx);

        // Phase / combo overlays
        if (this.state.levelUpTimer > 0) this._drawLevelUpOverlay(ctx);
        if (this.state.phaseHeadlineTimer > 0) this._drawPhaseHeadline(ctx);
        if (this.state.comboBreakTimer > 0) this._drawComboBreak(ctx);
        if (this.state.nearMissFlash > 0) this._drawNearMissText(ctx);

        // Screen flash
        if (this.state.flashAlpha > 0) {
            ctx.fillStyle = this.state.flashColor;
            ctx.globalAlpha = this.state.flashAlpha;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            this.state.flashAlpha *= CONFIG.fx.flashDecay;
            if (this.state.flashAlpha < 0.005) this.state.flashAlpha = 0;
        }

        // Pause overlay
        if (this.state.paused && this.state.running) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 44px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('PAUSED', W / 2, H / 2 - 18);
            ctx.font = '16px "Inter", sans-serif';
            ctx.fillStyle = '#aaaaaa';
            ctx.fillText('Press P or tap Resume', W / 2, H / 2 + 22);
        }
    },

    _drawPlayer(ctx) {
        const p = this.player;
        const s = this.state;
        const x = CONFIG.player.x;

        let h, y;
        if (p.isDucking) {
            h = CONFIG.player.duckHeight;
            y = CONFIG.ground.y - h;
        } else {
            h = CONFIG.player.height;
            y = p.y;
        }
        const w = CONFIG.player.width;

        // Invincibility blink
        if (s.invinc > 0) {
            if (Math.floor(s.ticks / 4) % 2 === 0) return;
        }

        // Trail (jumping only)
        for (let i = 0; i < p.trail.length; i++) {
            const t = p.trail[i];
            const a = (1 - i / p.trail.length) * 0.20;
            ctx.globalAlpha = a;
            ctx.fillStyle = '#ff5555';
            ctx.fillRect(t.x + 4, t.y + 4, w - 8, CONFIG.player.height - 8);
        }
        ctx.globalAlpha = 1;

        // Body — angular runner silhouette
        ctx.fillStyle = '#ff5555';
        // Torso
        ctx.fillRect(x + 6, y + h * 0.20, w - 12, h * 0.55);
        // Head
        ctx.fillStyle = '#ff7777';
        ctx.fillRect(x + 10, y, w - 20, h * 0.22);
        // Hood/stripe accent
        ctx.fillStyle = '#cc2222';
        ctx.fillRect(x + 10, y, w - 20, h * 0.07);

        // Legs animate via runFrame
        const legPhase = Math.sin(p.runFrame) * 0.5;
        ctx.fillStyle = '#cc2222';
        if (p.isOnGround && !p.isDucking) {
            // Running legs
            const legW = 8;
            const legH = h * 0.25;
            const legY = y + h - legH;
            ctx.fillRect(x + 8 + legPhase * 4, legY, legW, legH);
            ctx.fillRect(x + w - 16 - legPhase * 4, legY, legW, legH);
        } else if (!p.isOnGround) {
            // Jump legs (tucked)
            ctx.fillRect(x + 10, y + h - 18, 8, 18);
            ctx.fillRect(x + w - 18, y + h - 14, 8, 14);
        } else {
            // Ducking legs (extended forward)
            ctx.fillRect(x + 10, y + h - 14, w - 20, 14);
        }

        // Glow outline
        ctx.strokeStyle = 'rgba(255, 100, 100, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 6, y, w - 12, h);
    },

    _drawObstacles(ctx) {
        for (const o of this.obstacles) {
            // Body
            ctx.fillStyle = o.color;
            ctx.fillRect(o.x, o.y, o.w, o.h);

            // Accent bar
            ctx.fillStyle = o.accent;
            if (o.type === 'low') {
                ctx.fillRect(o.x, o.y, o.w, 4);
            } else {
                ctx.fillRect(o.x, o.y + o.h - 4, o.w, 4);
            }

            // Label (only if obstacle is wide enough and on-screen)
            if (o.w >= 40 && o.x < CONFIG.canvas.width && o.x + o.w > 0) {
                ctx.fillStyle = '#ffffffcc';
                ctx.font = 'bold 9px "Courier New", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(o.name, o.x + o.w / 2, o.y + o.h / 2);
            }

            // Shadow on ground (low obstacles only)
            if (o.type === 'low') {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
                ctx.fillRect(o.x - 2, CONFIG.ground.y, o.w + 4, 3);
            }
        }
    },

    _drawTokens(ctx) {
        for (const tk of this.tokens) {
            const y = tk.baseY + Math.sin(tk.bobPhase) * CONFIG.token.bobAmount;
            const cx = tk.x + CONFIG.token.size / 2;
            const cy = y + CONFIG.token.size / 2;
            const r = CONFIG.token.size / 2;

            // Glow
            ctx.shadowColor = '#33ff88';
            ctx.shadowBlur = 10;
            ctx.fillStyle = '#33ff88';
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Inner
            ctx.fillStyle = '#1a4a30';
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
            ctx.fill();

            // $ symbol
            ctx.fillStyle = '#aaffcc';
            ctx.font = 'bold 14px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', cx, cy + 1);
        }
    },

    _drawFloatingTexts(ctx) {
        for (const ft of this.floatingTexts) {
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.font = 'bold 14px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
        }
        ctx.globalAlpha = 1;
    },

    _drawHUD(ctx) {
        const W = CONFIG.canvas.width;
        const s = this.state;

        // Top HUD strip
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(0, 0, W, 36);

        // Score (left)
        ctx.font = 'bold 14px "Inter", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('SCORE: ' + Math.floor(s.displayScore).toLocaleString(), 12, 18);

        // High score below
        if (s.highScore > 0) {
            const beating = s.score >= s.highScore && s.score > 0;
            ctx.font = '10px "Inter", sans-serif';
            ctx.fillStyle = beating ? '#ffcc00' : '#ffffff44';
            ctx.fillText(beating ? '★ NEW BEST' : 'HI: ' + s.highScore.toLocaleString(), 12, 30);
        }

        // Lives (center)
        ctx.textAlign = 'center';
        ctx.font = '14px sans-serif';
        const livesClamped = Math.max(0, s.lives);
        const hearts = '❤️'.repeat(livesClamped);
        ctx.fillText(hearts || '💀', W / 2 - 50, 18);

        // Multiplier
        if (s.multiplier > 1) {
            ctx.font = 'bold 16px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc00';
            ctx.fillText('×' + s.multiplier, W / 2 + 50, 18);
            if (s.comboDisplayTimer > 0) {
                ctx.font = '10px "Inter", sans-serif';
                ctx.fillStyle = '#ffcc00aa';
                ctx.fillText(s.streak + ' streak', W / 2 + 50, 30);
            }
        }

        // Phase (right)
        ctx.font = 'bold 12px "Inter", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ff6666';
        const ph = CONFIG.phases[Math.min(s.phase, CONFIG.phases.length - 1)];
        ctx.fillText(ph.name, W - 12, 12);

        ctx.font = '10px "Inter", sans-serif';
        ctx.fillStyle = '#ffffff66';
        ctx.fillText('DIST ' + Math.floor(s.distance), W - 12, 26);

        // Mobile control hint at bottom edge of canvas
        if (Input.isMobile && s.gameTime < 6) {
            ctx.font = '11px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, 1 - s.gameTime / 6) * 0.6 + ')';
            ctx.fillText('TAP TOP = JUMP   ·   HOLD BOTTOM = DUCK', W / 2, CONFIG.canvas.height - 14);
        } else if (!Input.isMobile && s.gameTime < 5) {
            ctx.font = '11px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, 1 - s.gameTime / 5) * 0.6 + ')';
            ctx.fillText('SPACE / W / ↑  JUMP    ·    S / ↓ / SHIFT  DUCK', W / 2, CONFIG.canvas.height - 14);
        }
    },

    _drawLevelUpOverlay(ctx) {
        const s = this.state;
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        const progress = s.levelUpTimer / CONFIG.fx.levelUpDisplayDur;
        const alpha = Math.min(1, s.levelUpTimer * 1.5);
        const ph = CONFIG.phases[Math.min(s.phase, CONFIG.phases.length - 1)];

        ctx.globalAlpha = alpha;
        ctx.font = 'bold 44px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffcc00';
        ctx.shadowColor = '#ffcc00';
        ctx.shadowBlur = 20;
        ctx.fillText(ph.name, W / 2, H * 0.35);
        ctx.shadowBlur = 0;
        ctx.font = '13px "Inter", sans-serif';
        ctx.fillStyle = '#ff8888';
        ctx.fillText("DON'T EVER BELIEVE THEM", W / 2, H * 0.35 + 28);
        ctx.globalAlpha = 1;
    },

    _drawPhaseHeadline(ctx) {
        const s = this.state;
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        ctx.globalAlpha = Math.min(1, s.phaseHeadlineTimer);
        ctx.font = 'bold 16px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ff5555';
        ctx.fillText(s.phaseHeadline, W / 2, H * 0.55);
        ctx.globalAlpha = 1;
    },

    _drawComboBreak(ctx) {
        const s = this.state;
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        ctx.globalAlpha = Math.min(1, s.comboBreakTimer * 1.3);
        ctx.font = 'bold 18px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ff4444';
        ctx.fillText(s.comboBreakText, W / 2, H * 0.62);
        ctx.globalAlpha = 1;
    },

    _drawNearMissText(ctx) {
        const s = this.state;
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        ctx.globalAlpha = Math.min(1, s.nearMissFlash * 1.6);
        ctx.font = 'bold 18px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffdd44';
        ctx.fillText('NEAR MISS!', W / 2, H * 0.25);
        ctx.globalAlpha = 1;
    }
};

// =============================================================================
// SCORE SUBMISSION UI — Same pattern as other games (slug: 'debt-runner')
// =============================================================================

async function setupScoreSubmissionUI(finalScore) {
    const container = document.getElementById('scoreSubmitContainer');
    if (!container) return;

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

    if (typeof window.getSupabaseClient !== 'function') {
        container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
        return;
    }

    try {
        const sb = window.getSupabaseClient();
        if (!sb) {
            container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
            return;
        }

        const { data: profile } = await sb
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
                <button class="game-btn submit-score-btn" id="submitScoreBtn">📊 Submit Score</button>
                <p class="submit-status" id="submitStatus"></p>
            </div>`;

        const btn = document.getElementById('submitScoreBtn');
        const status = document.getElementById('submitStatus');
        btn.onclick = async () => {
            btn.disabled = true;
            btn.textContent = 'Submitting...';
            status.textContent = '';
            try {
                if (typeof window.submitScore !== 'function') throw new Error('unavailable');
                const result = await window.submitScore('debt-runner', finalScore);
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
