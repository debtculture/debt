/* =============================================================================
   MATRIX DODGER — Game Engine v2.0
   A premium, modern dodging game built on the $DEBT / "Don't Ever Believe Them" brand.
   Vanilla JS · Canvas API · Web Audio API
   ============================================================================= */

// =============================================================================
// CONFIG — Single source of truth for all tuning values
// =============================================================================

const CONFIG = {
    canvas: { width: 800, height: 600 },

    player: {
        width: 32,
        height: 44,
        speed: 360,            // px/sec
        jumpVelocity: -700,    // px/sec (negative = up)
        gravity: 2400,         // px/sec²
        color: '#ff5555',
        trailLength: 8,
        invincibilityTime: 1.5 // seconds after hit
    },

    code: {
        charWidth: 22,
        charHeight: 26,
        fontSize: 20,
        chars: '01$DEBT'.split(''),
        glowColor: '#ff5555',
        speedVariance: 0.25    // ±25% of base speed
    },

    difficulty: {
        //         speed(px/s) spawnInterval(s) minCol maxCol diagonalChance
        1:  { speed: 120, interval: 1.8,  minCol: 1, maxCol: 1, diagonal: 0    },
        2:  { speed: 145, interval: 1.6,  minCol: 1, maxCol: 2, diagonal: 0    },
        3:  { speed: 170, interval: 1.4,  minCol: 1, maxCol: 2, diagonal: 0    },
        4:  { speed: 195, interval: 1.25, minCol: 1, maxCol: 3, diagonal: 0.1  },
        5:  { speed: 220, interval: 1.1,  minCol: 2, maxCol: 3, diagonal: 0.15 },
        6:  { speed: 250, interval: 1.0,  minCol: 2, maxCol: 3, diagonal: 0.2  },
        7:  { speed: 280, interval: 0.9,  minCol: 2, maxCol: 4, diagonal: 0.25 },
        8:  { speed: 310, interval: 0.8,  minCol: 2, maxCol: 4, diagonal: 0.3  },
        9:  { speed: 345, interval: 0.72, minCol: 3, maxCol: 5, diagonal: 0.35 },
        10: { speed: 380, interval: 0.65, minCol: 3, maxCol: 5, diagonal: 0.4  }
    },

    // Score needed to reach each level (index = level - 1)
    levelThresholds: [0, 100, 250, 500, 1000, 2000, 3500, 5500, 8000, 11000],

    combo: {
        tiers: [
            { min: 0,  mult: 1 },
            { min: 5,  mult: 2 },
            { min: 15, mult: 3 },
            { min: 30, mult: 5 },
            { min: 40, mult: 7 },
            { min: 50, mult: 10 }
        ]
    },

    nearMiss: {
        margin: 14,       // px — how close counts as near miss
        bonusPoints: 20
    },

    heart: {
        firstLevel: 3,
        interval: 2,      // every N levels
        speed: 130,        // px/sec
        size: 24
    },

    shield: {
        firstLevel: 4,
        interval: 3,      // every N levels after first
        speed: 110,
        size: 20
    },

    particles: { max: 300 },

    shake: {
        hitIntensity: 8,
        hitDuration: 0.3   // seconds
    },

    levelUp: {
        slowDuration: 0.8, // seconds of slow-mo
        slowScale: 0.3     // timescale during slow-mo
    },

    audio: { masterVolume: 0.25 },

    flash: {
        hit:      { color: '#ff0000', alpha: 0.3 },
        nearMiss: { color: '#ffdd44', alpha: 0.07 },
        gameOver: { color: '#ff0000', alpha: 0.4 },
        heart:    { color: '#ff6b9d', alpha: 0 },
        levelUp:  { color: '#ffcc00', alpha: 0.08 },
        decay: 0.88
    },

    fx: {
        hitParticles: 25,
        nearMissParticles: 8,
        splashParticles: 3,
        heartParticles: 20,
        levelUpParticles: 40,
        scoreSmoothing: 0.15,
        nearMissFlashDuration: 0.6,
        comboDisplayDuration: 1.5,
        levelUpDisplayDuration: 1.8,
        livesFlashDuration: 0.5,
        levelRingSpeed: 6,
        levelRingDecay: 0.015,
        charCycleChance: 0.02,
        gameOverDelay: 400,
        comboBreakDuration: 0.8,
        shieldParticles: 15,
        shieldBreakParticles: 20
    },

    // Named phases for milestone moments
    phases: [
        { level: 1,  name: 'INITIALIZATION',   headline: '' },
        { level: 3,  name: 'SYSTEM BREACH',     headline: 'THE CODE IS WATCHING' },
        { level: 5,  name: 'FIREWALL DOWN',     headline: 'DONT EVER BELIEVE THEM' },
        { level: 7,  name: 'DEEP STATE',        headline: 'THEY CANT STOP THE SIGNAL' },
        { level: 9,  name: 'TOTAL AWARENESS',   headline: 'THE MATRIX HAS YOU' },
        { level: 10, name: 'SYSTEM COLLAPSE',   headline: '$DEBT IS THE ONLY WAY OUT' }
    ]
};

// =============================================================================
// HAPTIC FEEDBACK — Mobile only, silently skipped on desktop/iOS
// =============================================================================

const Haptic = {
    _supported: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
    tap(ms = 10)  { if (this._supported) navigator.vibrate(ms); },
    hit()         { if (this._supported) navigator.vibrate([15, 30, 25]); },
    nearMiss()    { if (this._supported) navigator.vibrate(8); },
    levelUp()     { if (this._supported) navigator.vibrate([20, 40, 20, 40, 30]); },
    gameOver()    { if (this._supported) navigator.vibrate([40, 50, 60]); }
};

// =============================================================================
// AUDIO ENGINE — Procedural Web Audio API sound design
// =============================================================================

const Audio = {
    ctx: null,
    enabled: true,

    init() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            this.enabled = false;
        }
    },

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    tone(freq, duration, type, vol, delay = 0) {
        if (!this.ctx || !this.enabled) return;
        const t = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(vol * CONFIG.audio.masterVolume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + duration + 0.01);
    },

    noise(duration, vol) {
        if (!this.ctx || !this.enabled) return;
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, sr * duration, sr);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) {
            d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
        }
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        src.buffer = buf;
        gain.gain.value = vol * CONFIG.audio.masterVolume;
        src.connect(gain).connect(this.ctx.destination);
        src.start();
    },

    play(sound, state) {
        if (!this.ctx || !this.enabled) return;
        switch (sound) {
            case 'nearMiss':
                this.tone(900, 0.06, 'sine', 0.18);
                this.tone(1400, 0.06, 'sine', 0.12, 0.02);
                break;
            case 'hit':
                this.noise(0.15, 0.35);
                this.tone(90, 0.25, 'square', 0.2);
                break;
            case 'levelUp':
                this.tone(523, 0.12, 'sine', 0.18);
                this.tone(659, 0.12, 'sine', 0.18, 0.1);
                this.tone(784, 0.12, 'sine', 0.18, 0.2);
                this.tone(1047, 0.25, 'sine', 0.22, 0.3);
                break;
            case 'heart':
                this.tone(587, 0.15, 'sine', 0.2);
                this.tone(784, 0.2, 'sine', 0.22, 0.1);
                break;
            case 'shield':
                this.tone(440, 0.1, 'sine', 0.15);
                this.tone(660, 0.1, 'sine', 0.15, 0.06);
                this.tone(880, 0.15, 'sine', 0.18, 0.12);
                break;
            case 'shieldBreak':
                this.noise(0.1, 0.2);
                this.tone(300, 0.15, 'sine', 0.15);
                this.tone(200, 0.1, 'sine', 0.1, 0.08);
                break;
            case 'comboBreak':
                this.tone(250, 0.12, 'sawtooth', 0.1);
                this.tone(180, 0.15, 'sawtooth', 0.08, 0.06);
                break;
            case 'gameOver':
                this.tone(440, 0.3, 'sawtooth', 0.12);
                this.tone(349, 0.3, 'sawtooth', 0.12, 0.25);
                this.tone(261, 0.5, 'sawtooth', 0.15, 0.5);
                break;
            case 'combo':
                const freq = 660 + (state ? state.combo : 0) * 30;
                this.tone(Math.min(freq, 1800), 0.05, 'sine', 0.12);
                break;
            case 'start':
                this.tone(523, 0.08, 'sine', 0.15);
                this.tone(659, 0.08, 'sine', 0.15, 0.08);
                this.tone(784, 0.15, 'sine', 0.18, 0.16);
                break;
        }
    }
};

// =============================================================================
// PARTICLE SYSTEM — Lightweight pooled particles
// =============================================================================

class Particles {
    constructor(max) {
        this.pool = [];
        this.max = max;
    }

    emit(x, y, count, cfg) {
        for (let i = 0; i < count && this.pool.length < this.max; i++) {
            const angle = cfg.angle != null
                ? cfg.angle + (Math.random() - 0.5) * (cfg.spread || Math.PI)
                : Math.random() * Math.PI * 2;
            const speed = (cfg.speed || 100) * (0.5 + Math.random() * 0.5);
            this.pool.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1,
                decay: 1 / ((cfg.life || 0.6) * 60),
                size: cfg.size || 3,
                color: cfg.color || '#ff5555',
                gravity: cfg.gravity || 0,
                shape: cfg.shape || 'rect'     // 'rect' | 'circle'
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
                // Swap-remove for performance
                this.pool[i] = this.pool[this.pool.length - 1];
                this.pool.pop();
            }
        }
    }

    draw(ctx) {
        for (let i = 0; i < this.pool.length; i++) {
            const p = this.pool[i];
            const a = Math.max(0, p.life);
            const s = p.size * a;
            ctx.globalAlpha = a * 0.9;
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
// INPUT MANAGER — Unified keyboard + touch handling
// =============================================================================

const Input = {
    keys: {},
    touch: { left: false, right: false, jump: false, crouch: false },
    isMobile: false,

    get left()   { return this.keys['arrowleft'] || this.keys['a'] || this.touch.left; },
    get right()  { return this.keys['arrowright'] || this.keys['d'] || this.touch.right; },
    get crouch() { return this.keys['shift'] || this.keys['arrowdown'] || this.keys['s'] || this.touch.crouch; },

    init() {
        this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

        // Keyboard
        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            if (key === 'p' || key === 'escape') {
                e.preventDefault();
                if (Game.state.running) Game.togglePause();
                return;
            }
            if (Game.state.paused) return;
            this.keys[key] = true;
            if ((key === ' ' || key === 'arrowup' || key === 'w') && Game.state.running) {
                e.preventDefault();
                Game.tryJump();
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });

        // Touch buttons
        this._bindTouch('leftBtn',   'left');
        this._bindTouch('rightBtn',  'right');
        this._bindTouch('crouchBtn', 'crouch');

        // Jump button (fires once per press, not continuous)
        const jumpBtn = document.getElementById('jumpBtn');
        if (jumpBtn) {
            const jumpHandler = (e) => {
                e.preventDefault();
                if (Game.state.running && !Game.state.paused) Game.tryJump();
            };
            jumpBtn.addEventListener('touchstart', jumpHandler, { passive: false });
            jumpBtn.addEventListener('mousedown', jumpHandler);
        }
    },

    _bindTouch(id, prop) {
        const el = document.getElementById(id);
        if (!el) return;
        const on  = (e) => { e.preventDefault(); this.touch[prop] = true; };
        const off = (e) => { e.preventDefault(); this.touch[prop] = false; };
        el.addEventListener('touchstart',  on,  { passive: false });
        el.addEventListener('touchend',    off, { passive: false });
        el.addEventListener('touchcancel', off, { passive: false });
        el.addEventListener('mousedown', on);
        el.addEventListener('mouseup',   off);
        el.addEventListener('mouseleave', off);
    },

    reset() {
        this.keys = {};
        this.touch = { left: false, right: false, jump: false, crouch: false };
    }
};

// =============================================================================
// BACKGROUND RAIN — Subtle in-canvas matrix ambiance
// =============================================================================

const BgRain = {
    columns: [],
    COLUMN_GAP: 16,

    init(canvasWidth, canvasHeight) {
        this.columns = [];
        const count = Math.floor(canvasWidth / this.COLUMN_GAP);
        for (let i = 0; i < count; i++) {
            this.columns.push({
                x: i * this.COLUMN_GAP,
                y: Math.random() * canvasHeight,
                speed: 30 + Math.random() * 70,
                length: 4 + Math.floor(Math.random() * 12),
                opacity: 0.025 + Math.random() * 0.045,
                chars: []
            });
            // Pre-generate chars
            const col = this.columns[i];
            for (let j = 0; j < col.length; j++) {
                col.chars.push(CONFIG.code.chars[Math.floor(Math.random() * CONFIG.code.chars.length)]);
            }
        }
    },

    update(canvasHeight, levelMult) {
        const speedScale = 1 + (levelMult || 0) * 0.08; // 8% faster per level
        for (const col of this.columns) {
            col.y += (col.speed * speedScale) / 60;
            if (col.y > canvasHeight + col.length * 14) {
                col.y = -col.length * 14;
                // Re-randomize
                for (let j = 0; j < col.chars.length; j++) {
                    col.chars[j] = CONFIG.code.chars[Math.floor(Math.random() * CONFIG.code.chars.length)];
                }
            }
        }
    },

    draw(ctx) {
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (const col of this.columns) {
            for (let j = 0; j < col.chars.length; j++) {
                const cy = col.y + j * 14;
                const brightness = (j + 1) / col.chars.length;
                ctx.globalAlpha = col.opacity * brightness;
                ctx.fillStyle = '#ff5555';
                ctx.fillText(col.chars[j], col.x, cy);
            }
        }
        ctx.globalAlpha = 1;
    }
};

// =============================================================================
// MAIN GAME OBJECT
// =============================================================================

const Game = {
    canvas: null,
    ctx: null,
    particles: new Particles(CONFIG.particles.max),

    // --- State ---
    state: {
        running: false,
        paused: false,
        score: 0,
        displayScore: 0,
        level: 1,
        lives: 3,
        combo: 0,
        multiplier: 1,
        highScore: 0,
        ticks: 0,
        invincibility: 0,
        slowMotion: 0,
        timeScale: 1,
        spawnTimer: 0,
        heartSpawnTimer: 0,
        heartReady: false,
        nextHeartLevel: CONFIG.heart.firstLevel,
        shieldSpawnTimer: 0,
        shieldReady: false,
        nextShieldLevel: CONFIG.shield.firstLevel,
        hasShield: false,          // active shield absorb
        levelUpDisplay: 0,
        nearMissFlash: 0,
        comboDisplay: 0,
        comboBreakDisplay: 0,
        currentPhase: 0,
        phaseDisplay: 0,
        phaseHeadline: ''
    },

    // --- Screen shake ---
    shake: { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 },

    // --- Player ---
    player: {
        x: 0, y: 0,
        velocityY: 0,
        isJumping: false,
        isCrouching: false,
        trail: []
    },

    // --- Entities ---
    fallingObjects: [],
    hearts: [],
    shields: [],

    // --- Cached DOM refs (set in init) ---
    _dom: { score: null, level: null, lives: null },

    // --- Floating texts ---
    floatingTexts: [],

    // --- HUD animation ---
    hud: {
        scoreFlash: 0,
        livesFlash: 0,
        comboScale: 1
    },

    // --- Level-up ring effect ---
    levelRing: { active: false, radius: 0, alpha: 0 },

    // ==========================================================================
    // INITIALIZATION
    // ==========================================================================

    init() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = CONFIG.canvas.width;
        this.canvas.height = CONFIG.canvas.height;

        try { this.state.highScore = parseInt(localStorage.getItem('matrixDodgerHighScore')) || 0; } catch (e) { this.state.highScore = 0; }

        // Cache DOM refs for 60fps updates
        this._dom.score = document.getElementById('score');
        this._dom.level = document.getElementById('level');
        this._dom.lives = document.getElementById('lives');

        // Init systems
        Audio.init();
        Input.init();
        BgRain.init(CONFIG.canvas.width, CONFIG.canvas.height);

        // Reset player position
        this.player.x = CONFIG.canvas.width / 2 - CONFIG.player.width / 2;
        this.player.y = this._groundY();

        // Button bindings
        document.getElementById('startBtn').addEventListener('click', () => this.start());
        document.getElementById('restartBtn').addEventListener('click', () => this.restart());
        document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
        document.getElementById('pauseBtnMobile').addEventListener('click', () => this.togglePause());

        // Handle resize
        window.addEventListener('resize', () => this._resizeDisplay());
        this._resizeDisplay();

        // Auto-pause when tab becomes hidden
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.state.running && !this.state.paused) {
                this.togglePause();
            }
        });

        // Start render loop (always runs for background animation)
        this._renderLoop();
    },

    _groundY() {
        return CONFIG.canvas.height - CONFIG.player.height - 16;
    },

    _resizeDisplay() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const ratio = CONFIG.canvas.width / CONFIG.canvas.height;

        // Mobile portrait OR landscape (small screen)
        if (vw <= 768 || (vh <= 500 && vw <= 1024)) {
            const maxW = vw - 16;
            const maxH = vh * (vh <= 500 ? 0.72 : 0.52); // More vertical space in landscape
            let dw = maxW;
            let dh = dw / ratio;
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

        this.state.running = true;
        this.state.paused = false;
        this.state.score = 0;
        this.state.displayScore = 0;
        this.state.level = 1;
        this.state.lives = 3;
        this.state.combo = 0;
        this.state.multiplier = 1;
        this.state.ticks = 0;
        this.state.invincibility = 0;
        this.state.slowMotion = 0;
        this.state.timeScale = 1;
        this.state.spawnTimer = 0;
        this.state.heartReady = false;
        this.state.heartSpawnTimer = 0;
        this.state.nextHeartLevel = CONFIG.heart.firstLevel;
        this.state.shieldReady = false;
        this.state.shieldSpawnTimer = 0;
        this.state.nextShieldLevel = CONFIG.shield.firstLevel;
        this.state.hasShield = false;
        this.state.levelUpDisplay = 0;
        this.state.nearMissFlash = 0;
        this.state.comboDisplay = 0;
        this.state.comboBreakDisplay = 0;
        this.state.currentPhase = 0;
        this.state.phaseDisplay = 0;
        this.state.phaseHeadline = '';

        this.fallingObjects = [];
        this.hearts = [];
        this.shields = [];
        this.floatingTexts = [];
        this.particles.clear();

        this.player.x = CONFIG.canvas.width / 2 - CONFIG.player.width / 2;
        this.player.y = this._groundY();
        this.player.velocityY = 0;
        this.player.isJumping = false;
        this.player.isCrouching = false;
        this.player.trail = [];

        this.shake = { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 };
        this.levelRing = { active: false, radius: 0, alpha: 0 };

        Input.reset();
        this._updateUI();
        this._updatePauseButton();

        // Start fixed-step update loop
        if (!this._loopRunning) this._startLoop();
    },

    restart() {
        document.getElementById('gameOverScreen').classList.remove('active');
        this.start();
    },

    togglePause() {
        if (!this.state.running) return;
        this.state.paused = !this.state.paused;
        if (!this.state.paused) Audio.resume();
        this._updatePauseButton();
    },

    _updatePauseButton() {
        const text = this.state.paused ? '▶ RESUME' : '⏸ PAUSE';
        const btn = document.getElementById('pauseBtn');
        const btnM = document.getElementById('pauseBtnMobile');
        if (btn) btn.textContent = text;
        if (btnM) btnM.textContent = text;
    },

    tryJump() {
        if (this.player.isJumping || !this.state.running || this.state.paused) return;
        this.player.isJumping = true;
        this.player.velocityY = CONFIG.player.jumpVelocity;
    },

    endGame() {
        this.state.running = false;
        document.getElementById('pauseBtn').style.display = 'none';
        Audio.play('gameOver');
        Haptic.gameOver();

        // Screen flash
        this._flashCanvas(CONFIG.flash.gameOver.color, CONFIG.flash.gameOver.alpha);

        if (this.state.score > this.state.highScore) {
            this.state.highScore = this.state.score;
            try { localStorage.setItem('matrixDodgerHighScore', this.state.highScore); } catch (e) {}
            document.getElementById('highScoreNotice').textContent = '🏆 NEW HIGH SCORE! 🏆';
            document.getElementById('highScoreNotice').classList.add('active');
        } else {
            document.getElementById('highScoreNotice').classList.remove('active');
        }

        document.getElementById('finalScore').textContent = this.state.score.toLocaleString();
        document.getElementById('finalLevel').textContent = this.state.level;

        // Brief delay so the player sees the final moment
        setTimeout(() => {
            document.getElementById('gameOverScreen').classList.add('active');
            setupScoreSubmissionUI(this.state.score);
        }, 600);
    },

    // ==========================================================================
    // FIXED-STEP UPDATE LOOP (60 updates/sec, decoupled from render)
    // ==========================================================================

    _loopRunning: false,
    _lastTime: 0,
    _accumulator: 0,

    _startLoop() {
        this._loopRunning = true;
        this._lastTime = performance.now();
        this._accumulator = 0;
    },

    _renderLoop(now) {
        requestAnimationFrame((t) => this._renderLoop(t));

        if (!now) return;

        // --- Fixed-step updates ---
        if (this.state.running && !this.state.paused) {
            let dt = (now - this._lastTime) / 1000;
            if (dt > 0.25) dt = 0.25; // Prevent spiral of death
            this._accumulator += dt;

            const STEP = 1 / 60;
            const effStep = STEP * this.state.timeScale;

            while (this._accumulator >= STEP) {
                this._update(effStep);
                this._accumulator -= STEP;
                this.state.ticks++;
            }
        }
        this._lastTime = now;

        // Always update background rain and particles for visual continuity
        BgRain.update(CONFIG.canvas.height, this.state.level);
        if (!this.state.paused) this.particles.update();

        // --- Render ---
        this._render();
    },

    // ==========================================================================
    // UPDATE (called at fixed 60/sec)
    // ==========================================================================

    _update(dt) {
        this._updatePlayer(dt);
        this._updateFallingObjects(dt);
        this._updateHearts(dt);
        this._updateShields(dt);
        this._spawnFallingObjects(dt);
        this._spawnHeart(dt);
        this._spawnShield(dt);
        this._checkCollisions();
        this._checkHeartCollection();
        this._checkShieldCollection();
        this._updateShake(dt);
        this._updateTimers(dt);
        this._updateHUD(dt);
        this._updateUI();
    },

    // --- Player ---
    _updatePlayer(dt) {
        const p = this.player;
        const spd = CONFIG.player.speed * dt;

        if (Input.left)  p.x -= spd;
        if (Input.right) p.x += spd;

        // Clamp to canvas
        if (p.x < 0) p.x = 0;
        if (p.x > CONFIG.canvas.width - CONFIG.player.width) {
            p.x = CONFIG.canvas.width - CONFIG.player.width;
        }

        // Crouching (can be used mid-air to shrink hitbox)
        p.isCrouching = Input.crouch;

        // Jumping / Gravity
        if (p.isJumping) {
            p.velocityY += CONFIG.player.gravity * dt;
            p.y += p.velocityY * dt;

            if (p.y >= this._groundY()) {
                p.y = this._groundY();
                p.velocityY = 0;
                p.isJumping = false;
            }
        }

        // Trail
        p.trail.unshift({ x: p.x, y: p.y, crouch: p.isCrouching });
        if (p.trail.length > CONFIG.player.trailLength) p.trail.pop();
    },

    // --- Falling Objects ---
    _getDifficulty() {
        const lvl = Math.min(this.state.level, 10);
        const d = CONFIG.difficulty[lvl];
        // Smooth scaling past level 10
        if (this.state.level > 10) {
            const extra = this.state.level - 10;
            return {
                speed: d.speed + extra * 20,
                interval: Math.max(0.3, d.interval - extra * 0.03),
                minCol: d.minCol,
                maxCol: Math.min(6, d.maxCol + Math.floor(extra / 3)),
                diagonal: Math.min(0.6, d.diagonal + extra * 0.02)
            };
        }
        return { ...d };
    },

    _getColumnLength() {
        const lvl = this.state.level;
        if (lvl >= 7) return 4 + Math.floor(Math.random() * 6);
        if (lvl >= 5) return 3 + Math.floor(Math.random() * 5);
        if (lvl >= 3) return 2 + Math.floor(Math.random() * 4);
        return 2 + Math.floor(Math.random() * 3);
    },

    _spawnFallingObjects(dt) {
        const diff = this._getDifficulty();
        this.state.spawnTimer -= dt;
        if (this.state.spawnTimer > 0) return;

        this.state.spawnTimer = diff.interval * (0.8 + Math.random() * 0.4);

        const numCols = diff.minCol + Math.floor(Math.random() * (diff.maxCol - diff.minCol + 1));
        const sectionW = CONFIG.canvas.width / numCols;

        for (let i = 0; i < numCols; i++) {
            const len = this._getColumnLength();
            const chars = [];
            for (let j = 0; j < len; j++) {
                chars.push(CONFIG.code.chars[Math.floor(Math.random() * CONFIG.code.chars.length)]);
            }

            const sx = i * sectionW;
            const ex = (i + 1) * sectionW - CONFIG.code.charWidth;
            const x = sx + Math.random() * Math.max(0, ex - sx);

            // Diagonal movement
            let vx = 0;
            if (Math.random() < diff.diagonal) {
                vx = (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 60);
            }

            const speedVar = 1 + (Math.random() - 0.5) * CONFIG.code.speedVariance * 2;

            this.fallingObjects.push({
                x,
                y: -len * CONFIG.code.charHeight,
                vx,
                vy: diff.speed * speedVar,
                chars,
                nearMissed: false,
                nearMissPending: false,
                passedPlayer: false
            });
        }
    },

    _updateFallingObjects(dt) {
        let leveledUp = false;
        let newLevel = this.state.level;

        for (let i = this.fallingObjects.length - 1; i >= 0; i--) {
            const obj = this.fallingObjects[i];
            obj.x += obj.vx * dt;
            obj.y += obj.vy * dt;

            // Bounce off walls for diagonal objects
            if (obj.vx !== 0) {
                if (obj.x < 0) { obj.x = 0; obj.vx *= -1; }
                if (obj.x > CONFIG.canvas.width - CONFIG.code.charWidth) {
                    obj.x = CONFIG.canvas.width - CONFIG.code.charWidth;
                    obj.vx *= -1;
                }
            }

            // Cycle random chars occasionally
            if (Math.random() < CONFIG.fx.charCycleChance) {
                const ci = Math.floor(Math.random() * obj.chars.length);
                obj.chars[ci] = CONFIG.code.chars[Math.floor(Math.random() * CONFIG.code.chars.length)];
            }

            // Near-miss check (when object passes player level)
            if (!obj.nearMissed && !obj.passedPlayer) {
                const objBottom = obj.y + obj.chars.length * CONFIG.code.charHeight;
                const playerTop = this._playerY();
                if (objBottom > playerTop) {
                    obj.passedPlayer = true;
                    // Will be evaluated in collision check
                }
            }

            // Award pending near-miss only once the object is past the player's
            // maximum possible reach (ground position + player height). At this
            // point no future collision is physically possible, so the +20
            // bonus can never fire on the same object that caused a hit.
            if (obj.nearMissPending && !obj.nearMissed) {
                if (obj.y > this._groundY() + CONFIG.player.height) {
                    obj.nearMissed = true;
                    obj.nearMissPending = false;
                    this._onNearMiss(obj);
                }
            }

            // Off-screen — award points
            if (obj.y > CONFIG.canvas.height) {
                const pts = obj.chars.length * this.state.multiplier;
                this.state.score += pts;
                this.state.combo++;
                this._updateMultiplier();

                // Splash particles at bottom
                this.particles.emit(
                    obj.x + CONFIG.code.charWidth / 2,
                    CONFIG.canvas.height,
                    CONFIG.fx.splashParticles,
                    { color: '#ff555580', speed: 40, life: 0.3, size: 2, angle: -Math.PI / 2, spread: Math.PI / 3 }
                );

                // Swap-remove
                this.fallingObjects[i] = this.fallingObjects[this.fallingObjects.length - 1];
                this.fallingObjects.pop();

                // Check level
                const nl = this._getLevelFromScore(this.state.score);
                if (nl > newLevel) { newLevel = nl; leveledUp = true; }
                continue;
            }
        }

        if (leveledUp) {
            this.state.level = newLevel;
            this.fallingObjects = [];
            this._onLevelUp();
        }
    },

    _getLevelFromScore(s) {
        const t = CONFIG.levelThresholds;
        for (let i = t.length - 1; i >= 0; i--) {
            if (s >= t[i]) return i + 1;
        }
        return 1;
    },

    _updateMultiplier() {
        const tiers = CONFIG.combo.tiers;
        let mult = 1;
        for (const tier of tiers) {
            if (this.state.combo >= tier.min) mult = tier.mult;
        }
        if (mult > this.state.multiplier) {
            this.state.comboDisplay = CONFIG.fx.comboDisplayDuration;
            Audio.play('combo', this.state);
        }
        this.state.multiplier = mult;
    },

    // --- Level Up ---
    _onLevelUp() {
        Audio.play('levelUp');
        Haptic.levelUp();
        this.state.levelUpDisplay = CONFIG.fx.levelUpDisplayDuration;

        // Slow-motion effect
        this.state.slowMotion = CONFIG.levelUp.slowDuration;
        this.state.timeScale = CONFIG.levelUp.slowScale;

        // Ring effect
        this.levelRing = { active: true, radius: 0, alpha: 1 };

        // Burst particles
        const cx = CONFIG.canvas.width / 2;
        const cy = CONFIG.canvas.height / 2;
        this.particles.emit(cx, cy, CONFIG.fx.levelUpParticles, {
            color: '#ffcc00',
            speed: 200,
            life: 1.0,
            size: 4,
            shape: 'circle'
        });

        // Check for phase transition
        const phases = CONFIG.phases;
        for (let i = phases.length - 1; i >= 0; i--) {
            if (this.state.level >= phases[i].level && i > this.state.currentPhase) {
                this.state.currentPhase = i;
                if (phases[i].headline) {
                    this.state.phaseHeadline = phases[i].headline;
                    this.state.phaseDisplay = 2.5;
                }
                break;
            }
        }

        // Heart readiness
        if (this.state.level >= this.state.nextHeartLevel) {
            this.state.heartReady = true;
            this.state.heartSpawnTimer = 0.8 + Math.random() * 1.5;
        }

        // Shield readiness
        if (this.state.level >= this.state.nextShieldLevel && !this.state.hasShield) {
            this.state.shieldReady = true;
            this.state.shieldSpawnTimer = 1.0 + Math.random() * 2;
        }
    },

    // --- Hearts ---
    _spawnHeart(dt) {
        if (!this.state.heartReady) return;
        this.state.heartSpawnTimer -= dt;
        if (this.state.heartSpawnTimer > 0) return;

        const x = 30 + Math.random() * (CONFIG.canvas.width - 60);
        this.hearts.push({
            x, y: -30,
            speed: CONFIG.heart.speed,
            size: CONFIG.heart.size,
            pulse: 0
        });
        this.state.heartReady = false;
        this.state.nextHeartLevel += CONFIG.heart.interval;
    },

    _updateHearts(dt) {
        for (let i = this.hearts.length - 1; i >= 0; i--) {
            const h = this.hearts[i];
            h.y += h.speed * dt;
            h.pulse += 0.1;
            if (h.y > CONFIG.canvas.height + 40) {
                this.hearts.splice(i, 1);
            }
        }
    },

    _checkHeartCollection() {
        const pH = this._playerHeight();
        const pY = this._playerY();

        for (let i = this.hearts.length - 1; i >= 0; i--) {
            const h = this.hearts[i];
            if (
                this.player.x < h.x + h.size &&
                this.player.x + CONFIG.player.width > h.x - h.size &&
                pY < h.y + h.size &&
                pY + pH > h.y - h.size
            ) {
                this.hearts.splice(i, 1);
                if (this.state.lives < 5) {
                    this.state.lives++;
                    Audio.play('heart');
                    this.hud.livesFlash = CONFIG.fx.livesFlashDuration;

                    // Healing particles
                    this.particles.emit(
                        this.player.x + CONFIG.player.width / 2,
                        pY + pH / 2,
                        CONFIG.fx.heartParticles,
                        { color: '#ff6b9d', speed: 100, life: 0.7, size: 3, shape: 'circle' }
                    );
                }
            }
        }
    },

    // --- Shields ---
    _spawnShield(dt) {
        if (!this.state.shieldReady) return;
        this.state.shieldSpawnTimer -= dt;
        if (this.state.shieldSpawnTimer > 0) return;

        const x = 30 + Math.random() * (CONFIG.canvas.width - 60);
        this.shields.push({
            x, y: -30,
            speed: CONFIG.shield.speed,
            size: CONFIG.shield.size,
            pulse: 0
        });
        this.state.shieldReady = false;
        this.state.nextShieldLevel += CONFIG.shield.interval;
    },

    _updateShields(dt) {
        for (let i = this.shields.length - 1; i >= 0; i--) {
            const s = this.shields[i];
            s.y += s.speed * dt;
            s.pulse += 0.08;
            if (s.y > CONFIG.canvas.height + 40) {
                this.shields.splice(i, 1);
            }
        }
    },

    _checkShieldCollection() {
        if (this.state.hasShield) return; // Already have one
        const pH = this._playerHeight();
        const pY = this._playerY();

        for (let i = this.shields.length - 1; i >= 0; i--) {
            const s = this.shields[i];
            if (
                this.player.x < s.x + s.size &&
                this.player.x + CONFIG.player.width > s.x - s.size &&
                pY < s.y + s.size &&
                pY + pH > s.y - s.size
            ) {
                this.shields.splice(i, 1);
                this.state.hasShield = true;
                Audio.play('shield');

                this.particles.emit(
                    this.player.x + CONFIG.player.width / 2,
                    pY + pH / 2,
                    CONFIG.fx.shieldParticles,
                    { color: '#3388ff', speed: 100, life: 0.6, size: 3, shape: 'circle' }
                );
            }
        }
    },

    _drawShields(ctx) {
        for (const s of this.shields) {
            const cx = s.x;
            const cy = s.y;
            const sz = s.size * (1 + Math.sin(s.pulse) * 0.12);

            ctx.shadowColor = '#3388ff';
            ctx.shadowBlur = 12;

            // Shield diamond shape
            ctx.fillStyle = '#3388ff';
            ctx.beginPath();
            ctx.moveTo(cx, cy - sz);
            ctx.lineTo(cx + sz * 0.7, cy);
            ctx.lineTo(cx, cy + sz * 0.7);
            ctx.lineTo(cx - sz * 0.7, cy);
            ctx.closePath();
            ctx.fill();

            // Inner glow
            ctx.fillStyle = '#88bbff';
            ctx.beginPath();
            ctx.moveTo(cx, cy - sz * 0.5);
            ctx.lineTo(cx + sz * 0.35, cy);
            ctx.lineTo(cx, cy + sz * 0.35);
            ctx.lineTo(cx - sz * 0.35, cy);
            ctx.closePath();
            ctx.fill();

            ctx.shadowBlur = 0;
        }
    },

    // --- Collisions & Near Miss ---
    _playerY() {
        return this.player.isCrouching
            ? this.player.y + CONFIG.player.height / 2
            : this.player.y;
    },

    _playerHeight() {
        return this.player.isCrouching ? CONFIG.player.height / 2 : CONFIG.player.height;
    },

    _checkCollisions() {
        if (this.state.invincibility > 0) return;

        const pY = this._playerY();
        const pH = this._playerHeight();
        const pX = this.player.x;
        const pW = CONFIG.player.width;
        const cW = CONFIG.code.charWidth;
        const cH = CONFIG.code.charHeight;
        const nm = CONFIG.nearMiss.margin;

        for (let i = this.fallingObjects.length - 1; i >= 0; i--) {
            const obj = this.fallingObjects[i];
            let hit = false;
            let nearMiss = false;

            for (let j = 0; j < obj.chars.length; j++) {
                const cy = obj.y + j * cH;

                // Actual collision (tight hitbox — 80% of visual size)
                const insetX = pW * 0.1;
                const insetY = pH * 0.1;
                if (
                    pX + insetX < obj.x + cW &&
                    pX + pW - insetX > obj.x &&
                    pY + insetY < cy + cH &&
                    pY + pH - insetY > cy
                ) {
                    hit = true;
                    break;
                }

                // Near miss (expanded hitbox)
                if (!hit && !obj.nearMissed && obj.passedPlayer &&
                    pX - nm < obj.x + cW &&
                    pX + pW + nm > obj.x &&
                    pY - nm < cy + cH &&
                    pY + pH + nm > cy
                ) {
                    nearMiss = true;
                }
            }

            if (hit) nearMiss = false;

            if (hit) {
                this._onHit(i);
                return;
            }

            if (nearMiss && !obj.nearMissed && !obj.nearMissPending && !hit) {
                obj.nearMissPending = true;
            }

            // #2: Crouching survival feedback — object would hit standing but not crouching
            if (!hit && !obj.nearMissed && !obj.nearMissPending && this.player.isCrouching) {
                const standY = this.player.y;
                const standH = CONFIG.player.height;
                let wouldHitStanding = false;
                for (let j = 0; j < obj.chars.length; j++) {
                    const cy = obj.y + j * cH;
                    if (pX < obj.x + cW && pX + pW > obj.x &&
                        standY < cy + cH && standY + standH > cy) {
                        wouldHitStanding = true;
                        break;
                    }
                }
                if (wouldHitStanding) {
                    obj.nearMissed = true;
                    const cx = this.player.x + CONFIG.player.width / 2;
                    const cy2 = this.player.y + CONFIG.player.height / 2;
                    this.particles.emit(cx, cy2, 6, {
                        color: '#ffdd44', speed: 80, life: 0.3, size: 2
                    });
                    this.floatingTexts.push({
                        x: cx, y: cy2, text: 'SLIP!', color: '#ffdd44', life: 0.6
                    });
                }
            }
        }
    },

    _onHit(objIndex) {
        // Remove the object
        this.fallingObjects.splice(objIndex, 1);

        // Shield absorb — takes the hit instead of losing a life
        if (this.state.hasShield) {
            this.state.hasShield = false;
            Audio.play('shieldBreak');
            this._triggerShake(3, 0.15);
            this._flashCanvas('#3388ff', 0.15);
            this.particles.emit(
                this.player.x + CONFIG.player.width / 2,
                this._playerY() + this._playerHeight() / 2,
                CONFIG.fx.shieldBreakParticles,
                { color: '#3388ff', speed: 150, life: 0.4, size: 3, shape: 'circle' }
            );
            // Still break combo
            if (this.state.combo > 0) {
                this.state.comboBreakDisplay = CONFIG.fx.comboBreakDuration;
                Audio.play('comboBreak');
            }
            this.state.combo = 0;
            this.state.multiplier = 1;
            return;
        }

        // Combo break feedback
        if (this.state.combo > 0) {
            this.state.comboBreakDisplay = CONFIG.fx.comboBreakDuration;
            Audio.play('comboBreak');
        }

        this.state.lives--;
        this.state.combo = 0;
        this.state.multiplier = 1;
        this.state.invincibility = CONFIG.player.invincibilityTime;
        this.hud.livesFlash = CONFIG.fx.livesFlashDuration;

        Audio.play('hit');
        Haptic.hit();
        this._triggerShake(CONFIG.shake.hitIntensity, CONFIG.shake.hitDuration);
        this._flashCanvas(CONFIG.flash.hit.color, CONFIG.flash.hit.alpha);

        // Explosion particles
        this.particles.emit(
            this.player.x + CONFIG.player.width / 2,
            this._playerY() + this._playerHeight() / 2,
            CONFIG.fx.hitParticles,
            { color: '#ff3333', speed: 180, life: 0.5, size: 4 }
        );

        if (this.state.lives <= 0) {
            setTimeout(() => this.endGame(), CONFIG.fx.gameOverDelay);
        }
    },

    _onNearMiss(obj) {
        const bonus = CONFIG.nearMiss.bonusPoints * this.state.multiplier;
        this.state.score += bonus;
        this.state.nearMissFlash = CONFIG.fx.nearMissFlashDuration;

        Audio.play('nearMiss');
        Haptic.nearMiss();

        // #1: Floating bonus text + screen flash
        this.floatingTexts.push({
            x: this.player.x + CONFIG.player.width / 2,
            y: this._playerY() - 20,
            text: '+' + bonus,
            color: '#ffdd44',
            life: 0.8
        });
        this._flashCanvas(CONFIG.flash.nearMiss.color, CONFIG.flash.nearMiss.alpha);

        // Spark particles
        const cx = this.player.x + CONFIG.player.width / 2;
        const cy = this._playerY();
        this.particles.emit(cx, cy, CONFIG.fx.nearMissParticles, {
            color: '#ffdd44',
            speed: 120,
            life: 0.4,
            size: 2,
            shape: 'circle'
        });
    },

    // --- Screen Shake ---
    _triggerShake(intensity, duration) {
        this.shake.intensity = intensity;
        this.shake.duration = duration;
        this.shake.timer = duration;
    },

    _updateShake(dt) {
        if (this.shake.timer > 0) {
            this.shake.timer -= dt / this.state.timeScale; // Shake in real-time even during slow-mo
            const progress = this.shake.timer / this.shake.duration;
            const ci = this.shake.intensity * progress;
            this.shake.x = (Math.random() - 0.5) * ci * 2;
            this.shake.y = (Math.random() - 0.5) * ci * 2;
        } else {
            this.shake.x = 0;
            this.shake.y = 0;
        }
    },

    // --- Timers ---
    _updateTimers(dt) {
        // Invincibility
        if (this.state.invincibility > 0) {
            this.state.invincibility -= dt / this.state.timeScale;
        }

        // Slow motion
        if (this.state.slowMotion > 0) {
            this.state.slowMotion -= 1 / 60; // Real-time, not game-time
            if (this.state.slowMotion <= 0) {
                this.state.slowMotion = 0;
                this.state.timeScale = 1;
            }
        }

        // Level up display
        if (this.state.levelUpDisplay > 0) {
            this.state.levelUpDisplay -= 1 / 60;
        }

        // Near miss flash
        if (this.state.nearMissFlash > 0) {
            this.state.nearMissFlash -= 1 / 60;
        }

        // Combo display
        if (this.state.comboDisplay > 0) {
            this.state.comboDisplay -= 1 / 60;
        }

        // Combo break display
        if (this.state.comboBreakDisplay > 0) {
            this.state.comboBreakDisplay -= 1 / 60;
        }

        // Floating texts
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y -= 1;
            ft.life -= 1 / 60;
            if (ft.life <= 0) this.floatingTexts.splice(i, 1);
        }

        // Level ring
        if (this.levelRing.active) {
            this.levelRing.radius += CONFIG.fx.levelRingSpeed;
            this.levelRing.alpha -= CONFIG.fx.levelRingDecay;
            if (this.levelRing.alpha <= 0) this.levelRing.active = false;
        }

        // Phase display
        if (this.state.phaseDisplay > 0) {
            this.state.phaseDisplay -= 1 / 60;
        }
    },

    // --- HUD ---
    _updateHUD(dt) {
        // Smooth score counter
        if (this.state.displayScore < this.state.score) {
            const diff = this.state.score - this.state.displayScore;
            this.state.displayScore += Math.ceil(diff * CONFIG.fx.scoreSmoothing);
        }

        if (this.hud.livesFlash > 0) this.hud.livesFlash -= 1 / 60;
    },

    _updateUI() {
        this._dom.score.textContent = this.state.displayScore;
        this._dom.level.textContent = this.state.level;

        let statusStr = '❤️'.repeat(this.state.lives);
        if (this.state.hasShield) statusStr += '🛡️';
        this._dom.lives.textContent = statusStr || '💀';
    },

    // ==========================================================================
    // RENDERING
    // ==========================================================================

    _flashAlpha: 0,
    _flashColor: '#ff0000',

    _flashCanvas(color, alpha) {
        this._flashColor = color;
        this._flashAlpha = alpha;
    },

    _render() {
        const ctx = this.ctx;
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;

        // Clear
        ctx.fillStyle = '#050508';
        ctx.fillRect(0, 0, W, H);

        // Background rain
        BgRain.draw(ctx);

        // Apply screen shake
        ctx.save();
        ctx.translate(this.shake.x, this.shake.y);

        // Falling objects
        this._drawFallingObjects(ctx);

        // Hearts
        this._drawHearts(ctx);

        // Shields
        this._drawShields(ctx);

        // Player
        this._drawPlayer(ctx);

        // Particles
        this.particles.draw(ctx);

        // Level ring
        if (this.levelRing.active) {
            ctx.strokeStyle = `rgba(255, 204, 0, ${this.levelRing.alpha})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(W / 2, H / 2, this.levelRing.radius, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore(); // End shake transform

        // --- Overlay effects (not affected by shake) ---

        // Screen flash
        if (this._flashAlpha > 0) {
            ctx.fillStyle = this._flashColor;
            ctx.globalAlpha = this._flashAlpha;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            this._flashAlpha *= CONFIG.flash.decay;
            if (this._flashAlpha < 0.01) this._flashAlpha = 0;
        }

        // Floating texts
        for (const ft of this.floatingTexts) {
            ctx.globalAlpha = Math.max(0, ft.life / 0.8);
            ctx.font = 'bold 14px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
        }
        ctx.globalAlpha = 1;

        // On-canvas HUD overlays
        this._drawHUDOverlays(ctx);

        // Pause overlay
        if (this.state.paused && this.state.running) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 48px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('PAUSED', W / 2, H / 2 - 20);
            ctx.font = '18px "Inter", sans-serif';
            ctx.fillStyle = '#aaa';
            ctx.fillText('Press P or tap Resume', W / 2, H / 2 + 25);
        }
    },

    // --- Draw Player ---
    _drawPlayer(ctx) {
        const p = this.player;
        const pH = this._playerHeight();
        const pY = this._playerY();
        const cx = p.x + CONFIG.player.width / 2;
        const cy = pY + pH / 2;
        const halfW = CONFIG.player.width / 2;
        const halfH = pH / 2;

        // Blinking during invincibility
        if (this.state.invincibility > 0) {
            if (Math.floor(this.state.ticks / 4) % 2 === 0) return;
        }

        // Trail
        for (let i = 0; i < p.trail.length; i++) {
            const t = p.trail[i];
            const tH = t.crouch ? CONFIG.player.height / 2 : CONFIG.player.height;
            const tY = t.crouch ? t.y + CONFIG.player.height / 2 : t.y;
            const tcx = t.x + CONFIG.player.width / 2;
            const tcy = tY + tH / 2;
            const a = (1 - i / p.trail.length) * 0.12;

            ctx.globalAlpha = a;
            ctx.fillStyle = CONFIG.player.color;
            this._drawDiamond(ctx, tcx, tcy, halfW * 0.9, tH / 2 * 0.9);
        }
        ctx.globalAlpha = 1;

        // Glow
        const pulse = 0.6 + Math.sin(this.state.ticks * 0.08) * 0.4;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, pH * 0.9);
        glow.addColorStop(0, `rgba(255, 85, 85, ${0.25 * pulse})`);
        glow.addColorStop(1, 'rgba(255, 85, 85, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - pH, cy - pH, pH * 2, pH * 2);

        // Main body — diamond
        ctx.fillStyle = CONFIG.player.color;
        this._drawDiamond(ctx, cx, cy, halfW, halfH);

        // Inner core
        ctx.fillStyle = `rgba(255, 180, 180, ${0.5 + pulse * 0.3})`;
        this._drawDiamond(ctx, cx, cy, halfW * 0.4, halfH * 0.4);

        // Edge highlight
        ctx.strokeStyle = `rgba(255, 200, 200, ${0.3 + pulse * 0.2})`;
        ctx.lineWidth = 1.5;
        this._strokeDiamond(ctx, cx, cy, halfW, halfH);

        // Shield aura when active
        if (this.state.hasShield) {
            const sPulse = 0.5 + Math.sin(this.state.ticks * 0.1) * 0.3;
            ctx.strokeStyle = `rgba(51, 136, 255, ${0.3 + sPulse * 0.3})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(halfW, halfH) + 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = `rgba(51, 136, 255, ${0.1 + sPulse * 0.1})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(halfW, halfH) + 10, 0, Math.PI * 2);
            ctx.stroke();
        }
    },

    _drawDiamond(ctx, cx, cy, hw, hh) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - hh);
        ctx.lineTo(cx + hw, cy);
        ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx - hw, cy);
        ctx.closePath();
        ctx.fill();
    },

    _strokeDiamond(ctx, cx, cy, hw, hh) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - hh);
        ctx.lineTo(cx + hw, cy);
        ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx - hw, cy);
        ctx.closePath();
        ctx.stroke();
    },

    // --- Draw Falling Objects ---
    _drawFallingObjects(ctx) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        for (const obj of this.fallingObjects) {
            const len = obj.chars.length;
            for (let j = 0; j < len; j++) {
                const cy = obj.y + j * CONFIG.code.charHeight;
                if (cy < -CONFIG.code.charHeight || cy > CONFIG.canvas.height) continue;

                const cx = obj.x + CONFIG.code.charWidth / 2;
                const brightness = (j + 1) / len;
                const isLead = j === len - 1;

                // Glow on leading char
                if (isLead) {
                    ctx.shadowColor = '#ff5555';
                    ctx.shadowBlur = 12;
                }

                // Color gradient: dim at top, bright at bottom
                const r = Math.floor(100 + 155 * brightness);
                const g = Math.floor(20 + 30 * brightness);
                const b = Math.floor(20 + 30 * brightness);
                ctx.fillStyle = isLead ? '#ffaaaa' : `rgb(${r},${g},${b})`;
                ctx.globalAlpha = 0.3 + brightness * 0.7;

                ctx.font = `bold ${CONFIG.code.fontSize}px monospace`;
                ctx.fillText(obj.chars[j], cx, cy);

                ctx.shadowBlur = 0;
            }

            // #4: Ground projection shadow — faint floor marker that intensifies on approach
            if (obj.y < CONFIG.canvas.height - 60) {
                const bottomEdge = obj.y + obj.chars.length * CONFIG.code.charHeight;
                const intensity = Math.min(0.22, bottomEdge / CONFIG.canvas.height * 0.3);
                ctx.fillStyle = 'rgba(255,85,85,' + intensity + ')';
                ctx.globalAlpha = 1;
                ctx.fillRect(obj.x, CONFIG.canvas.height - 3, CONFIG.code.charWidth, 3);
            }
        }
        ctx.globalAlpha = 1;
    },

    // --- Draw Hearts ---
    _drawHearts(ctx) {
        for (const h of this.hearts) {
            const cx = h.x;
            const cy = h.y;
            const s = h.size * (1 + Math.sin(h.pulse) * 0.15);

            // Glow
            ctx.shadowColor = '#ff6b9d';
            ctx.shadowBlur = 15;

            // Draw heart shape
            ctx.fillStyle = '#ff4477';
            ctx.beginPath();
            ctx.moveTo(cx, cy + s * 0.35);
            ctx.bezierCurveTo(cx, cy - s * 0.2, cx - s, cy - s * 0.2, cx - s, cy + s * 0.1);
            ctx.bezierCurveTo(cx - s, cy + s * 0.55, cx, cy + s * 0.8, cx, cy + s);
            ctx.bezierCurveTo(cx, cy + s * 0.8, cx + s, cy + s * 0.55, cx + s, cy + s * 0.1);
            ctx.bezierCurveTo(cx + s, cy - s * 0.2, cx, cy - s * 0.2, cx, cy + s * 0.35);
            ctx.closePath();
            ctx.fill();

            ctx.shadowBlur = 0;
        }
    },

    // --- HUD Overlays (on-canvas) ---
    _drawHUDOverlays(ctx) {
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Combo / Multiplier display
        if (this.state.multiplier > 1 && this.state.running) {
            const scale = this.state.comboDisplay > 0
                ? 1 + Math.sin(this.state.comboDisplay * Math.PI) * 0.3
                : 1;
            ctx.save();
            ctx.translate(W - 70, 40);
            ctx.scale(scale, scale);
            ctx.font = 'bold 28px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc00';
            ctx.globalAlpha = 0.9;
            ctx.fillText(`×${this.state.multiplier}`, 0, 0);
            ctx.font = '12px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc0099';
            ctx.fillText(`${this.state.combo} combo`, 0, 18);
            ctx.restore();
            ctx.globalAlpha = 1;
        }

        // Near miss flash text
        if (this.state.nearMissFlash > 0) {
            ctx.globalAlpha = this.state.nearMissFlash;
            ctx.font = 'bold 20px "Inter", sans-serif';
            ctx.fillStyle = '#ffdd44';
            ctx.fillText('NEAR MISS!', W / 2, H * 0.25);
            ctx.globalAlpha = 1;
        }

        // Level up display
        if (this.state.levelUpDisplay > 0) {
            const progress = this.state.levelUpDisplay / CONFIG.fx.levelUpDisplayDuration;
            const scale = 0.5 + progress * 0.5;
            ctx.save();
            ctx.translate(W / 2, H * 0.4);
            ctx.scale(scale, scale);
            ctx.globalAlpha = Math.min(1, this.state.levelUpDisplay * 2);
            ctx.font = 'bold 52px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc00';
            ctx.fillText(`LEVEL ${this.state.level}`, 0, 0);
            // Show phase name if there is one
            const phases = CONFIG.phases;
            let phaseName = '';
            for (let i = phases.length - 1; i >= 0; i--) {
                if (this.state.level >= phases[i].level) { phaseName = phases[i].name; break; }
            }
            ctx.font = '14px "Inter", sans-serif';
            ctx.fillStyle = '#ff8888';
            ctx.fillText(phaseName || "DON'T EVER BELIEVE THEM", 0, 30);
            ctx.restore();
            ctx.globalAlpha = 1;
        }

        // Phase headline flash
        if (this.state.phaseDisplay > 0) {
            ctx.globalAlpha = Math.min(1, this.state.phaseDisplay * 1.2);
            ctx.font = 'bold 18px "Courier New", monospace';
            ctx.fillStyle = '#ff5555';
            ctx.fillText(this.state.phaseHeadline, W / 2, H * 0.55);
            ctx.globalAlpha = 1;
        }

        // Combo break flash
        if (this.state.comboBreakDisplay > 0) {
            ctx.globalAlpha = Math.min(1, this.state.comboBreakDisplay * 1.5);
            ctx.font = 'bold 22px "Inter", sans-serif';
            ctx.fillStyle = '#ff4444';
            ctx.fillText('COMBO LOST', W / 2, H * 0.65);
            ctx.globalAlpha = 1;
        }

        // High score display (top-left, below DOM HUD)
        if (this.state.running && this.state.highScore > 0) {
            const beating = this.state.score >= this.state.highScore;
            ctx.font = '11px "Inter", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = beating ? '#ffcc00' : '#ffffff40';
            ctx.fillText(beating ? '★ NEW BEST' : 'HI: ' + this.state.highScore, 10, 22);
        }
    }
};

// =============================================================================
// SCORE SUBMISSION UI — Preserved from original (unchanged logic)
// =============================================================================

async function setupScoreSubmissionUI(finalScore) {
    const container = document.getElementById('scoreSubmitContainer');
    if (!container) return;

    const walletAddress = localStorage.getItem('walletAddress');
    if (!walletAddress) {
        container.innerHTML = `
            <div class="score-gate-message">
                <p style="color: #888; font-size: 0.95rem; margin-bottom: 10px;">🔒 Connect a wallet to submit scores</p>
                <button class="game-btn" onclick="document.getElementById('wallet-connect-btn')?.click()" style="padding: 10px 20px; font-size: 0.9rem;">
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
        const supabaseClient = window.getSupabaseClient();
        if (!supabaseClient) {
            container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
            return;
        }

        const { data: profile } = await supabaseClient
            .from('profiles')
            .select('id, username')
            .eq('wallet_address', walletAddress)
            .single();

        if (!profile) {
            container.innerHTML = `
                <div class="score-gate-message">
                    <p style="color: #888; font-size: 0.95rem; margin-bottom: 10px;">📝 Create a profile to submit scores</p>
                    <button class="game-btn" onclick="window.location.href='profile.html?user=' + localStorage.getItem('walletAddress')" style="padding: 10px 20px; font-size: 0.9rem;">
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
                    <p style="color: #ff5555; font-size: 0.95rem;">⚠️ Score submission requires ${minBalance.toLocaleString()} $DEBT</p>
                    <p style="color: #666; font-size: 0.85rem;">Current balance: ${balance.toLocaleString()} $DEBT</p>
                </div>`;
            return;
        }

        container.innerHTML = `
            <div class="score-submit-form">
                <button class="game-btn submit-score-btn" id="submitScoreBtn">
                    📊 Submit Score to Leaderboard
                </button>
                <p class="submit-status" id="submitStatus"></p>
            </div>`;

        const submitBtn = document.getElementById('submitScoreBtn');
        const statusEl = document.getElementById('submitStatus');

        submitBtn.onclick = async () => {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting...';
            statusEl.textContent = '';

            try {
                if (typeof window.submitScore !== 'function') {
                    throw new Error('submitScore not available');
                }
                const result = await window.submitScore('matrix-dodger', finalScore);

                if (result && result.success) {
                    submitBtn.textContent = '✅ Score Submitted';
                    if (typeof window.showXPFeedback === 'function') {
                        window.showXPFeedback(container, result);
                    } else {
                        statusEl.textContent = '✅ Score submitted!';
                        statusEl.className = 'submit-status success';
                    }
                } else {
                    statusEl.textContent = '❌ Failed to submit score';
                    statusEl.className = 'submit-status error';
                    submitBtn.disabled = false;
                    submitBtn.textContent = '📊 Try Again';
                }
            } catch (error) {
                console.error('Submit error:', error);
                statusEl.textContent = '❌ Submission error';
                statusEl.className = 'submit-status error';
                submitBtn.disabled = false;
                submitBtn.textContent = '📊 Try Again';
            }
        };

    } catch (error) {
        console.error('Score submission UI error:', error);
        container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
    }
}

// =============================================================================
// BOOT
// =============================================================================

document.addEventListener('DOMContentLoaded', () => {
    Game.init();
});
