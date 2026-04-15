/* =============================================================================
   DEBT RUNNER v2.1 — Forward-Perspective Endless Runner
   Run down the highway of a collapsing economy. Dodge the system.
   "Don't Ever Believe Them"
   Vanilla JS · Canvas API · Web Audio API
   ============================================================================= */

// =============================================================================
// CONFIG
// =============================================================================

const CONFIG = {
    canvas: { width: 800, height: 550 },

    perspective: {
        vanishX: 400,
        vanishY: 115,
        horizonY: 115,
        playerZ: 0.30,      // Aligned: z=0.30 projects to y≈420 matching player draw pos
        spawnZ: 1.0,
        roadWidthFar: 60,
        roadWidthNear: 700,
        laneCount: 3
    },

    player: {
        y: 420,
        width: 36,
        height: 60,
        switchTime: 0.09,
        startLane: 1,
        invincTime: 1.5
    },

    speed: {
        base: 0.213,            // Scaled for playerZ=0.30 (0.70/0.92 travel ratio)
        accelPerPhase: 0.046,
        max: 0.647,
        accelSmooth: 0.030      // per 100 score — disabled at max phase
    },

    lives: { start: 3, max: 5 },

    scoring: {
        distanceRate: 12,
        tokenBase: 15,
        nearMissBonus: 30,
        comboLength: 5,
        comboBonus: 75,
        multiplierTiers: [
            { min: 0,   mult: 1 },
            { min: 10,  mult: 2 },
            { min: 25,  mult: 3 },
            { min: 50,  mult: 5 },
            { min: 100, mult: 8 }
        ]
    },

    nearMiss: { zMargin: 0.025 },

    obstacles: {
        baseInterval: 2.2,
        minInterval: 0.45,
        types: [
            { name: 'Debt Collector', w: 0.7, h: 1.0, lanes: 1, phase: 0, weight: 10, color: '#cc2222' },
            { name: 'Repo Man',       w: 1.0, h: 0.7, lanes: 1, phase: 0, weight: 8,  color: '#aa3333' },
            { name: 'IRS Agent',      w: 0.8, h: 0.9, lanes: 1, phase: 1, weight: 7,  color: '#334488' },
            { name: 'Banker',         w: 0.9, h: 1.1, lanes: 1, phase: 1, weight: 7,  color: '#885522' },
            { name: 'Subpoena',       w: 0.5, h: 0.6, lanes: 1, phase: 0, weight: 9,  color: '#dddddd' },
            { name: 'Tax Bill',       w: 0.7, h: 0.8, lanes: 1, phase: 0, weight: 8,  color: '#cc3333' },
            { name: 'Rate Hike Wall', w: 1.4, h: 1.3, lanes: 2, phase: 3, weight: 3,  color: '#882222', death: true },
            { name: 'Foreclosure',    w: 0.6, h: 0.7, lanes: 1, phase: 2, weight: 5,  color: '#994411' }
        ]
    },

    collectibles: {
        tokenInterval: 0.7,
        powerUpChance: 0.07,
        goldCoinChance: 0.05,
        extraLifeScore: 600
    },

    powerUps: {
        offGrid:     { duration: 3.0, name: 'OFF GRID',     color: '#33ff88' },
        burnNotice:  { duration: 0,   name: 'BURN NOTICE',  color: '#ff8833' },
        insiderInfo: { duration: 4.0, name: 'INSIDER INFO', color: '#3388ff' }
    },

    theFed: { firstPhase: 3, chance: 0.03, warningTime: 2.0 },

    clutchSave: {
        zRange: 0.06,       // wider pre-detection zone
        timeScale: 0.35,
        duration: 0.12
    },

    deathSlowMo: {
        timeScale: 0.25,
        duration: 0.3
    },

    patterns: {
        firstPhase: 2,
        chance: 0.15,       // per spawn cycle at eligible phases
        types: ['zigzag', 'gauntlet', 'corridor']
    },

    nearMissStreak: {
        maxMultiplier: 3    // consecutive near miss bonus cap
    },

    phases: [
        { name: 'DAY SHIFT',       score: 0,     skyTop: '#2a3a5a', skyBot: '#5a7090', road: '#1a1a22', line: '#ffffff20', hl: '' },
        { name: 'RUSH HOUR',       score: 400,   skyTop: '#4a3020', skyBot: '#8a5a30', road: '#1a1510', line: '#ffffff18', hl: 'ECONOMY STILL FINE' },
        { name: 'DEBT NOTICE',     score: 1200,  skyTop: '#5a2010', skyBot: '#993a15', road: '#1a0e08', line: '#ffffff15', hl: 'NOTHING TO SEE HERE' },
        { name: 'AUDIT',           score: 3000,  skyTop: '#0a0a28', skyBot: '#1a1a40', road: '#0a0a14', line: '#ffffff12', hl: 'THE FED IS WATCHING' },
        { name: 'FORECLOSURE',     score: 6000,  skyTop: '#2a0505', skyBot: '#500a0a', road: '#0e0404', line: '#ff333310', hl: 'MARKETS IN FREEFALL' },
        { name: 'SYSTEM COLLAPSE', score: 12000, skyTop: '#060000', skyBot: '#1a0303', road: '#080202', line: '#ff333318', hl: 'DONT EVER BELIEVE THEM' }
    ],

    fx: {
        flashDecay: 0.87,
        nearMissFlashDur: 0.6,
        comboDisplayDur: 1.5,
        comboBreakDur: 0.8,
        levelUpDisplayDur: 2.2,
        scoreSmoothing: 0.12,
        hitParticles: 25,
        nearMissParticles: 10,
        tokenParticles: 6,
        comboParticles: 15,
        phaseParticles: 30,
        dangerPulseSpeed: 4,
        gameOverDelay: 500,
        laneIndicatorFlashDur: 0.3
    },

    shake: { hitIntensity: 8, hitDuration: 0.28 },
    particles: { max: 400 },
    audio: { master: 0.20 }
};

const HEADLINES = [
    "ECONOMY STILL FINE — EXPERTS",
    "DON'T EVER BELIEVE THEM",
    "FED: 'EVERYTHING IS TRANSITORY'",
    "NATIONAL DEBT PASSES $37 TRILLION",
    "$DEBT — THE ONLY HONEST ASSET",
    "CONGRESS APPROVES SPENDING THEY DIDN'T READ",
    "YOUR SHARE: $110,000 AND RISING",
    "MONEY PRINTER DEVELOPS SENTIENCE"
];

// =============================================================================
// AUDIO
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
        if (this.ctx?.state === 'suspended') this.ctx.resume();
    },

    tone(f, d, type, vol, del = 0) {
        if (!this.ctx || !this.enabled) return;
        const t = this.ctx.currentTime + del;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(vol * CONFIG.audio.master, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + d);
        o.connect(g).connect(this.ctx.destination);
        o.start(t);
        o.stop(t + d + 0.01);
    },

    noise(d, vol, del = 0) {
        if (!this.ctx || !this.enabled) return;
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, sr * d, sr);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) {
            ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3);
        }
        const s = this.ctx.createBufferSource();
        const g = this.ctx.createGain();
        s.buffer = buf;
        g.gain.value = vol * CONFIG.audio.master;
        s.connect(g).connect(this.ctx.destination);
        s.start(this.ctx.currentTime + del);
    },

    play(snd, ex) {
        if (!this.ctx || !this.enabled) return;
        switch (snd) {
            case 'switch':
                this.noise(0.05, 0.18);
                this.tone(500, 0.04, 'sine', 0.1);
                break;
            case 'hit':
                this.noise(0.15, 0.35);
                this.tone(80, 0.3, 'square', 0.2);
                break;
            case 'death':
                this.noise(0.2, 0.4);
                this.tone(60, 0.5, 'sawtooth', 0.15);
                this.tone(50, 0.6, 'sawtooth', 0.12, 0.2);
                break;
            case 'token': {
                const p = 600 + (ex || 0) * 12;
                this.tone(Math.min(p, 1400), 0.06, 'sine', 0.15);
                this.tone(Math.min(p + 200, 1600), 0.07, 'sine', 0.1, 0.03);
                break;
            }
            case 'goldCoin':
                this.tone(800, 0.07, 'sine', 0.18);
                this.tone(1000, 0.07, 'sine', 0.15, 0.05);
                this.tone(1200, 0.1, 'sine', 0.18, 0.1);
                break;
            case 'nearMiss':
                this.tone(900, 0.05, 'sine', 0.15);
                this.tone(1400, 0.05, 'sine', 0.1, 0.02);
                break;
            case 'combo':
                this.tone(700, 0.07, 'sine', 0.16);
                this.tone(880, 0.07, 'sine', 0.14, 0.05);
                this.tone(1100, 0.1, 'sine', 0.18, 0.1);
                break;
            case 'powerUp':
                this.tone(523, 0.07, 'sine', 0.14);
                this.tone(659, 0.07, 'sine', 0.14, 0.06);
                this.tone(784, 0.07, 'sine', 0.14, 0.12);
                this.tone(1047, 0.12, 'sine', 0.17, 0.18);
                break;
            case 'usePowerUp':
                this.tone(1047, 0.05, 'sine', 0.18);
                this.tone(1319, 0.05, 'sine', 0.15, 0.04);
                this.tone(1568, 0.08, 'sine', 0.2, 0.08);
                break;
            case 'burnNotice':
                this.noise(0.3, 0.28);
                this.tone(200, 0.35, 'sawtooth', 0.12);
                break;
            case 'fedWarning':
                this.tone(55, 1.0, 'sine', 0.2);
                this.tone(58, 1.0, 'sine', 0.17);
                break;
            case 'phaseUp':
                this.noise(0.25, 0.2);
                this.tone(440, 0.12, 'sine', 0.15);
                this.tone(554, 0.12, 'sine', 0.15, 0.1);
                this.tone(659, 0.18, 'sine', 0.2, 0.2);
                break;
            case 'gameOver':
                this.tone(440, 0.3, 'sawtooth', 0.12);
                this.tone(349, 0.3, 'sawtooth', 0.12, 0.25);
                this.tone(261, 0.5, 'sawtooth', 0.15, 0.5);
                break;
            case 'start':
                this.tone(523, 0.06, 'sine', 0.12);
                this.tone(659, 0.06, 'sine', 0.12, 0.07);
                this.tone(784, 0.1, 'sine', 0.15, 0.14);
                break;
        }
    }
};

// =============================================================================
// PARTICLES
// =============================================================================

class Particles {
    constructor(max) {
        this.pool = [];
        this.max = max;
    }

    emit(x, y, count, cfg) {
        for (let i = 0; i < count && this.pool.length < this.max; i++) {
            const a = cfg.angle != null
                ? cfg.angle + (Math.random() - 0.5) * (cfg.spread || Math.PI)
                : Math.random() * Math.PI * 2;
            const spd = (cfg.speed || 120) * (0.4 + Math.random() * 0.6);
            this.pool.push({
                x, y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: 1,
                decay: 1 / ((cfg.life || 0.5) * 60),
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
// PERSPECTIVE
// =============================================================================

const Perspective = {
    project(z, lane) {
        const P = CONFIG.perspective;
        const H = CONFIG.canvas.height;
        const cz = Math.max(0.01, z);

        // #4: Exponential ease near player — objects accelerate visually
        // as they approach, fixing the "bunching/slowing" perception
        let t = cz;
        if (t < 0.3) {
            // In the near zone, apply a mild exponential curve
            // so the last 30% of z-space maps to more screen-Y movement
            t = 0.3 * Math.pow(t / 0.3, 0.75);
        }

        const y = P.vanishY + (H - P.vanishY) * (1 - t);
        const roadW = P.roadWidthFar + (P.roadWidthNear - P.roadWidthFar) * (1 - t);
        const laneSpacing = roadW / P.laneCount;
        const x = P.vanishX + lane * laneSpacing;
        const scale = (1 - t) * 1.2 + 0.05;
        return { x, y, scale, roadW };
    },

    getLaneCenters() {
        return [-1, 0, 1].map(l => this.project(CONFIG.perspective.playerZ, l).x);
    },

    roadEdges(z) {
        const p = this.project(z, 0);
        return { left: p.x - p.roadW / 2, right: p.x + p.roadW / 2, y: p.y, roadW: p.roadW };
    }
};

// =============================================================================
// INPUT
// =============================================================================

const Input = {
    switchDir: 0,
    usePowerUp: false,
    _tapQueue: [],       // #3: Buffer for rapid mobile taps
    _lastTapTime: 0,

    init() {
        document.addEventListener('keydown', (e) => {
            const k = e.key.toLowerCase();
            if (k === 'p' || k === 'escape') {
                e.preventDefault();
                if (Game.state.running) Game.togglePause();
                return;
            }
            if (!Game.state.running || Game.state.paused) return;
            if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this.switchDir = -1; }
            if (k === 'arrowright' || k === 'd') { e.preventDefault(); this.switchDir = 1; }
            if (k === ' ') { e.preventDefault(); this.usePowerUp = true; }
        });

        setTimeout(() => {
            if (!Game.canvas) return;

            // Mouse input — immediate direction
            Game.canvas.addEventListener('mousedown', (e) => {
                if (!Game.state.running || Game.state.paused) return;
                const rect = Game.canvas.getBoundingClientRect();
                const xRatio = (e.clientX - rect.left) / rect.width;
                const dir = xRatio < 0.5 ? -1 : 1;
                this.switchDir = dir;
                Game.state.laneIndicatorFlash = dir;
                Game.state.laneIndicatorTimer = CONFIG.fx.laneIndicatorFlashDur;
            });

            // Touch input — swipe detection with tap fallback
            let touchStartX = 0;
            let touchStartTime = 0;

            Game.canvas.addEventListener('touchstart', (e) => {
                if (!Game.state.running || Game.state.paused) return;
                e.preventDefault();
                const touch = e.touches[0];
                touchStartX = touch.clientX;
                touchStartTime = performance.now();
            }, { passive: false });

            Game.canvas.addEventListener('touchend', (e) => {
                if (!Game.state.running || Game.state.paused) return;
                e.preventDefault();
                const touch = e.changedTouches[0];
                const deltaX = touch.clientX - touchStartX;
                const elapsed = performance.now() - touchStartTime;

                let dir;
                if (Math.abs(deltaX) > 30) {
                    // Swipe detected — use swipe direction
                    dir = deltaX > 0 ? 1 : -1;
                } else {
                    // Tap fallback — use position
                    const rect = Game.canvas.getBoundingClientRect();
                    const xRatio = (touch.clientX - rect.left) / rect.width;
                    dir = xRatio < 0.5 ? -1 : 1;
                }

                // Buffer rapid inputs
                const now = performance.now();
                if (now - this._lastTapTime < 80 && this.switchDir !== 0) {
                    this._tapQueue.push(dir);
                } else {
                    this.switchDir = dir;
                }
                this._lastTapTime = now;

                Game.state.laneIndicatorFlash = dir;
                Game.state.laneIndicatorTimer = CONFIG.fx.laneIndicatorFlashDur;
            }, { passive: false });
        }, 0);
    },

    flush() {
        let d = this.switchDir;
        const pu = this.usePowerUp;
        this.switchDir = 0;
        this.usePowerUp = false;

        // If no direct input but queue has something, pop it
        if (d === 0 && this._tapQueue.length > 0) {
            d = this._tapQueue.shift();
        }
        // Clear stale queue entries (only keep 1 buffered)
        if (this._tapQueue.length > 1) this._tapQueue.length = 1;

        return { dir: d, pu };
    }
};

// =============================================================================
// ROAD RENDERER
// =============================================================================

const Road = {
    scrollOffset: 0,
    _skyline: null,
    _skylinePhase: -1,

    draw(ctx, phase, speed) {
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        const P = CONFIG.perspective;
        const ph = CONFIG.phases[phase];

        // Sky gradient
        const sg = ctx.createLinearGradient(0, 0, 0, P.horizonY + 30);
        sg.addColorStop(0, ph.skyTop);
        sg.addColorStop(1, ph.skyBot);
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, W, P.horizonY + 30);

        // Skyline
        if (this._skylinePhase !== phase) {
            this._skyline = [];
            let bx = 0;
            while (bx < W) {
                const bw = 15 + Math.random() * 40;
                const bh = 15 + Math.random() * 60;
                this._skyline.push({ x: bx, w: bw, h: bh });
                bx += bw + 2 + Math.random() * 8;
            }
            this._skylinePhase = phase;
        }
        ctx.fillStyle = ph.road;
        for (const b of this._skyline) {
            ctx.fillRect(b.x, P.horizonY - b.h, b.w, b.h + 5);
        }

        // Road trapezoid
        const fe = Perspective.roadEdges(0.98);
        const ne = Perspective.roadEdges(0.01);
        ctx.fillStyle = ph.road;
        ctx.beginPath();
        ctx.moveTo(fe.left, fe.y);
        ctx.lineTo(fe.right, fe.y);
        ctx.lineTo(ne.right, ne.y);
        ctx.lineTo(ne.left, ne.y);
        ctx.closePath();
        ctx.fill();

        // Lane dividers
        ctx.strokeStyle = ph.line;
        ctx.lineWidth = 1;
        for (let i = -1; i <= 1; i += 2) {
            const fp = Perspective.project(0.98, i * 0.5);
            const np = Perspective.project(0.02, i * 0.5);
            ctx.beginPath();
            ctx.moveTo(fp.x, fp.y);
            ctx.lineTo(np.x, np.y);
            ctx.stroke();
        }

        // Edge lines
        ctx.lineWidth = 2;
        for (const side of [-1, 1]) {
            const fp = Perspective.project(0.98, side * 1.5);
            const np = Perspective.project(0.02, side * 1.5);
            ctx.beginPath();
            ctx.moveTo(fp.x, fp.y);
            ctx.lineTo(np.x, np.y);
            ctx.stroke();
        }

        // Scrolling dashes
        this.scrollOffset += speed * 0.5;
        if (this.scrollOffset > 1) this.scrollOffset -= 1;
        ctx.strokeStyle = ph.line;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 20; i++) {
            const z1 = (i / 20 + this.scrollOffset / 20) % 1;
            const z2 = ((i + 0.4) / 20 + this.scrollOffset / 20) % 1;
            if (z1 > 0.98 || z2 > 0.98) continue;
            const p1 = Perspective.project(z1, 0);
            const p2 = Perspective.project(z2, 0);
            ctx.globalAlpha = (1 - z1) * 0.4;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }
};

// =============================================================================
// RENDERERS
// =============================================================================

const ObstacleRenderer = {
    draw(ctx, ob) {
        const proj = Perspective.project(ob.z, ob.lane);
        const bs = 32;
        const w = bs * ob.tw * proj.scale;
        const h = bs * ob.th * proj.scale;
        const x = proj.x - w / 2;
        const y = proj.y - h;

        if (proj.scale < 0.05 || y < CONFIG.perspective.horizonY - 10) return;

        // #2: Lane approach marker — shows where obstacle will arrive
        // Only for far obstacles where lane is ambiguous near vanishing point
        if (ob.z > 0.50 && ob.type !== 'The Fed') {
            const playerY = CONFIG.player.y;
            // Project the obstacle's lane at player depth for marker position
            const markerProj = Perspective.project(CONFIG.perspective.playerZ, ob.lane);
            const markerAlpha = Math.min(0.25, (ob.z - 0.25) * 0.5) * Math.min(1, proj.scale * 4);
            ctx.fillStyle = ob.color || '#cc2222';
            ctx.globalAlpha = markerAlpha;
            ctx.beginPath();
            ctx.ellipse(markerProj.x, playerY + 12, 8, 2.5, 0, 0, Math.PI * 2);
            ctx.fill();
            // Thin connecting line from marker to obstacle
            ctx.strokeStyle = ob.color || '#cc2222';
            ctx.lineWidth = 0.5;
            ctx.globalAlpha = markerAlpha * 0.4;
            ctx.setLineDash([4, 6]);
            ctx.beginPath();
            ctx.moveTo(markerProj.x, playerY + 10);
            ctx.lineTo(proj.x, proj.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
        }

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(proj.x, proj.y + 2, w * 0.4, h * 0.1 * proj.scale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = ob.color || '#cc2222';
        ctx.globalAlpha = Math.min(1, proj.scale * 3);

        // The Fed — special rendering
        if (ob.type === 'The Fed') {
            const fw = w * 2.5;
            const fh = h * 1.8;
            ctx.fillStyle = '#0a000a';
            ctx.fillRect(proj.x - fw / 2, proj.y - fh, fw, fh);

            // Eye
            ctx.fillStyle = '#ff000066';
            ctx.beginPath();
            ctx.arc(proj.x, proj.y - fh * 0.65, fw * 0.08, 0, Math.PI * 2);
            ctx.fill();

            // Safe gap — BRIGHT and pulsing, clamped to road bounds
            if (ob.gapLane !== undefined) {
                const gp = Perspective.project(ob.z, ob.gapLane);
                const pulse = 0.5 + Math.sin(Date.now() * 0.008) * 0.2;

                // #6: Clamp gap highlight to road edges
                const roadEdges = Perspective.roadEdges(ob.z);
                const gapHalfW = w * 0.7;
                const gapLeft = Math.max(roadEdges.left, gp.x - gapHalfW);
                const gapRight = Math.min(roadEdges.right, gp.x + gapHalfW);
                const gapW = gapRight - gapLeft;

                // Bright green column
                ctx.fillStyle = `rgba(51, 255, 136, ${pulse * 0.4})`;
                ctx.fillRect(gapLeft, proj.y - fh, gapW, fh);

                // Strong green border
                ctx.strokeStyle = `rgba(51, 255, 136, ${pulse * 0.8})`;
                ctx.lineWidth = 2.5;
                ctx.strokeRect(gapLeft, proj.y - fh, gapW, fh);

                // "SAFE" label — large and bright
                if (proj.scale > 0.15) {
                    ctx.font = `bold ${Math.max(10, Math.floor(16 * proj.scale))}px "Courier New"`;
                    ctx.fillStyle = `rgba(51, 255, 136, ${pulse * 0.9})`;
                    ctx.textAlign = 'center';
                    ctx.fillText('▼ SAFE ▼', gp.x, proj.y - fh * 0.5);
                }
            }
            ctx.globalAlpha = 1;
            return;
        }

        // Standard obstacle types
        switch (ob.type) {
            case 'Debt Collector':
                this._person(ctx, proj.x, proj.y, w, h, false);
                ctx.fillRect(proj.x + w * 0.2, proj.y - h * 0.35, w * 0.25, h * 0.15);
                break;
            case 'Repo Man':
                ctx.fillRect(x, proj.y - h * 0.6, w * 0.65, h * 0.55);
                ctx.fillRect(x + w * 0.5, proj.y - h * 0.8, w * 0.5, h * 0.75);
                break;
            case 'IRS Agent':
                ctx.beginPath();
                ctx.moveTo(x, proj.y - h * 0.2);
                ctx.lineTo(x + w * 0.15, proj.y - h * 0.55);
                ctx.lineTo(x + w * 0.4, proj.y - h * 0.7);
                ctx.lineTo(x + w * 0.7, proj.y - h * 0.7);
                ctx.lineTo(x + w * 0.9, proj.y - h * 0.4);
                ctx.lineTo(x + w, proj.y - h * 0.2);
                ctx.closePath();
                ctx.fill();
                break;
            case 'Banker':
                this._person(ctx, proj.x, proj.y, w * 0.9, h * 0.85, true);
                ctx.fillRect(proj.x - w * 0.12, proj.y - h * 0.98, w * 0.24, h * 0.06);
                ctx.fillRect(proj.x - w * 0.08, proj.y - h * 0.98 - h * 0.15, w * 0.16, h * 0.16);
                break;
            case 'Subpoena':
                ctx.fillStyle = '#ddd';
                ctx.save();
                ctx.translate(proj.x, proj.y - h * 0.5);
                ctx.rotate(Math.sin(Date.now() * 0.006) * 0.15);
                ctx.fillRect(-w * 0.4, -h * 0.4, w * 0.8, h * 0.8);
                ctx.fillStyle = '#aa3333';
                ctx.fillRect(-w * 0.3, -h * 0.25, w * 0.6, h * 0.06);
                ctx.restore();
                break;
            case 'Tax Bill':
                ctx.fillStyle = '#882222';
                ctx.fillRect(x + w * 0.1, proj.y - h * 0.75, w * 0.8, h * 0.7);
                ctx.fillStyle = '#cc3333';
                ctx.beginPath();
                ctx.moveTo(x + w * 0.1, proj.y - h * 0.75);
                ctx.lineTo(proj.x, proj.y - h * 0.35);
                ctx.lineTo(x + w * 0.9, proj.y - h * 0.75);
                ctx.closePath();
                ctx.fill();
                break;
            case 'Rate Hike Wall':
                ctx.fillStyle = '#442222';
                ctx.fillRect(x, proj.y - h, w, h);
                ctx.font = `bold ${Math.max(8, Math.floor(14 * proj.scale))}px "Courier New"`;
                ctx.fillStyle = '#ff4444';
                ctx.textAlign = 'center';
                ctx.fillText('%', proj.x, proj.y - h * 0.4);
                if (proj.scale > 0.3) {
                    ctx.shadowColor = '#ff0000';
                    ctx.shadowBlur = 8;
                    ctx.strokeStyle = '#ff3333';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(x, proj.y - h, w, h);
                    ctx.shadowBlur = 0;
                }
                break;
            case 'Foreclosure':
                ctx.fillStyle = '#553322';
                ctx.fillRect(proj.x - 1.5, proj.y - h * 0.3, 3, h * 0.35);
                ctx.fillStyle = '#882222';
                ctx.fillRect(x + w * 0.1, proj.y - h * 0.85, w * 0.8, h * 0.5);
                break;
            default:
                ctx.fillRect(x, proj.y - h, w, h);
        }

        // #5: Bright outline for silhouette clarity at speed
        if (proj.scale > 0.15 && ob.type !== 'Subpoena') {
            ctx.strokeStyle = ob.color || '#cc2222';
            ctx.lineWidth = 1;
            ctx.globalAlpha = Math.min(0.5, proj.scale * 1.5);
            ctx.strokeRect(x, proj.y - h, w, h);
        }

        // #4: Obstacle type label
        if (proj.scale > 0.18) {
            ctx.font = `bold ${Math.max(7, Math.floor(9 * proj.scale))}px "Courier New"`;
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = 0.6 * Math.min(1, proj.scale * 2);
            ctx.textAlign = 'center';
            ctx.fillText(ob.type.toUpperCase(), proj.x, proj.y - h - 4);
        }

        ctx.globalAlpha = 1;
    },

    _person(ctx, cx, cy, w, h, fat) {
        const bw = fat ? w * 0.5 : w * 0.3;
        ctx.beginPath();
        ctx.arc(cx, cy - h * 0.82, w * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - bw / 2, cy - h * 0.7, bw, h * 0.4);
        ctx.fillRect(cx - bw * 0.4, cy - h * 0.3, bw * 0.3, h * 0.28);
        ctx.fillRect(cx + bw * 0.1, cy - h * 0.3, bw * 0.3, h * 0.28);
    }
};

const CollectibleRenderer = {
    draw(ctx, c, ticks) {
        const proj = Perspective.project(c.z, c.lane);
        if (proj.scale < 0.05) return;
        const s = 10 * proj.scale;
        const bob = Math.sin(ticks * 0.1 + c.z * 20) * 2 * proj.scale;
        const cx = proj.x;
        const cy = proj.y - s - 4 + bob;
        ctx.globalAlpha = Math.min(1, proj.scale * 3);

        switch (c.ctype) {
            case 'token':
                // #1: Gold tokens — clearly distinct from red obstacles
                ctx.fillStyle = '#ffcc00';
                ctx.shadowColor = '#ffcc00';
                ctx.shadowBlur = 10 * proj.scale;
                ctx.beginPath();
                ctx.moveTo(cx, cy - s);
                ctx.lineTo(cx + s * 0.7, cy);
                ctx.lineTo(cx, cy + s);
                ctx.lineTo(cx - s * 0.7, cy);
                ctx.closePath();
                ctx.fill();
                ctx.shadowBlur = 0;
                if (proj.scale > 0.3) {
                    ctx.font = `bold ${Math.max(6, Math.floor(8 * proj.scale))}px "Courier New"`;
                    ctx.fillStyle = '#553300';
                    ctx.textAlign = 'center';
                    ctx.fillText('$', cx, cy + s * 0.35);
                }
                break;
            case 'goldCoin':
                // #1: Gold coins — spinning ellipse to differentiate from tokens
                const spinW = Math.abs(Math.cos(ticks * 0.08 + c.z * 10)) * s * 0.8;
                ctx.fillStyle = '#ffe066';
                ctx.shadowColor = '#ffcc00';
                ctx.shadowBlur = 10 * proj.scale;
                ctx.beginPath();
                ctx.ellipse(cx, cy, Math.max(1, spinW), s * 0.8, 0, 0, Math.PI * 2);
                ctx.fill();
                // Bright edge highlight at widest point
                if (spinW > s * 0.3) {
                    ctx.strokeStyle = '#fff8';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
                ctx.shadowBlur = 0;
                break;
            case 'extraLife':
                ctx.fillStyle = '#ff4477';
                ctx.font = `${Math.max(10, Math.floor(16 * proj.scale))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText('❤️', cx, cy + s * 0.4);
                break;
            case 'offGrid':
            case 'burnNotice':
            case 'insiderInfo':
                const col = CONFIG.powerUps[c.ctype].color;
                ctx.fillStyle = col;
                ctx.shadowColor = col;
                ctx.shadowBlur = 8 * proj.scale;
                ctx.beginPath();
                ctx.arc(cx, cy, s * 0.7, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                break;
        }
        ctx.globalAlpha = 1;
    }
};

const PlayerRenderer = {
    draw(ctx, player, state, ticks) {
        const x = player.screenX;
        const y = CONFIG.player.y;
        const w = CONFIG.player.width;
        const h = CONFIG.player.height;

        // Blink during invincibility
        if (state.invincTimer > 0 && Math.floor(ticks / 4) % 2 === 0) return;

        // Off Grid glow
        if (state.offGridTimer > 0) {
            ctx.shadowColor = '#33ff88';
            ctx.shadowBlur = 18;
        }

        ctx.fillStyle = '#0e0e18';

        // Legs (running animation)
        const legOff = [0, -3, 3][player.animFrame];
        ctx.fillRect(x - w * 0.2, y - 2 + legOff, w * 0.15, h * 0.2);
        ctx.fillRect(x + w * 0.05, y - 2 - legOff, w * 0.15, h * 0.2);

        // Body
        ctx.fillRect(x - w * 0.25, y - h * 0.55, w * 0.5, h * 0.5);

        // Hoodie
        ctx.beginPath();
        ctx.arc(x, y - h * 0.6, w * 0.35, Math.PI, 0);
        ctx.lineTo(x + w * 0.3, y - h * 0.35);
        ctx.lineTo(x - w * 0.3, y - h * 0.35);
        ctx.closePath();
        ctx.fill();

        // Edge glow
        ctx.strokeStyle = '#ff555540';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Eyes
        ctx.fillStyle = '#ff555580';
        ctx.fillRect(x - w * 0.1, y - h * 0.52, 2, 2);
        ctx.fillRect(x + w * 0.08, y - h * 0.52, 2, 2);

        ctx.shadowBlur = 0;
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
        distance: 0,
        lives: 3,
        phase: 0,
        speed: CONFIG.speed.base,
        totalTokens: 0,
        tokensInCombo: 0,
        tokenMultiplier: 1,
        obstaclesDodged: 0,
        closestCall: Infinity,
        closestCallMs: 999,
        invincTimer: 0,
        storedPowerUp: null,
        offGridTimer: 0,
        insiderInfoTimer: 0,
        nearMissFlash: 0,
        comboDisplay: 0,
        comboBreakDisplay: 0,
        headlineDisplay: 0,
        headlineText: '',
        phaseDisplay: 0,
        dangerPulse: 0,
        fedWarning: 0,
        fedActive: false,
        nextLifeScore: CONFIG.collectibles.extraLifeScore,
        highScore: 0,
        bestCombo: 0,
        peakMultiplier: 1,
        prevMultiplier: 1,
        nearMissCount: 0,
        nearMissStreak: 0,
        phaseSlowMo: 0,
        clutchSaveTimer: 0,
        deathSlowMoTimer: 0,
        multTierDisplay: 0,
        multTierText: '',
        fedSpawnPause: false,
        patternQueue: [],
        laneIndicatorFlash: 0,
        laneIndicatorTimer: 0
    },

    player: { lane: 1, screenX: 0, animFrame: 0, stepTimer: 0 },
    obstacles: [],
    collectibles: [],
    floatingTexts: [],
    spawnTimer: 1.5,
    collectSpawnTimer: 0.5,
    shake: { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 },
    flashAlpha: 0,
    flashColor: '#ff0000',

    // ==========================================================================
    // INIT
    // ==========================================================================

    init() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = CONFIG.canvas.width;
        this.canvas.height = CONFIG.canvas.height;
        this.state.highScore = parseInt(localStorage.getItem('debtRunnerHighScore')) || 0;

        Audio.init();
        Input.init();

        document.getElementById('startBtn')?.addEventListener('click', () => this.start());
        document.getElementById('restartBtn')?.addEventListener('click', () => this.restart());
        document.getElementById('pauseBtn')?.addEventListener('click', () => this.togglePause());
        document.getElementById('pauseBtnMobile')?.addEventListener('click', () => this.togglePause());

        window.addEventListener('resize', () => this._resize());
        this._resize();

        this.player.screenX = Perspective.getLaneCenters()[1];
        this._lastTime = 0;
        this._accumulator = 0;
        requestAnimationFrame((t) => this._loop(t));
    },

    // #9: Mobile landscape handling
    _resize() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const ratio = CONFIG.canvas.width / CONFIG.canvas.height;
        if (vw <= 768 || (vh <= 500 && vw <= 1024)) {
            const maxW = vw - 8;
            const maxH = vh * (vh <= 500 ? 0.75 : 0.55);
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
        Object.assign(s, {
            running: true, paused: false, gameTime: 0, ticks: 0,
            score: 0, displayScore: 0, distance: 0,
            lives: CONFIG.lives.start, phase: 0, speed: CONFIG.speed.base,
            totalTokens: 0, tokensInCombo: 0, tokenMultiplier: 1,
            obstaclesDodged: 0, closestCall: Infinity, closestCallMs: 999,
            invincTimer: 0, storedPowerUp: null,
            offGridTimer: 0, insiderInfoTimer: 0,
            nearMissFlash: 0, comboDisplay: 0, comboBreakDisplay: 0,
            headlineDisplay: 0, headlineText: '', phaseDisplay: 0,
            dangerPulse: 0, fedWarning: 0, fedActive: false,
            nextLifeScore: CONFIG.collectibles.extraLifeScore,
            bestCombo: 0, peakMultiplier: 1, prevMultiplier: 1,
            nearMissCount: 0, nearMissStreak: 0, phaseSlowMo: 0,
            clutchSaveTimer: 0, deathSlowMoTimer: 0,
            multTierDisplay: 0, multTierText: '',
            fedSpawnPause: false, patternQueue: [],
            laneIndicatorFlash: 0, laneIndicatorTimer: 0
        });

        this.player = {
            lane: 1,
            screenX: Perspective.getLaneCenters()[1],
            animFrame: 0,
            stepTimer: 0
        };
        this.obstacles = [];
        this.collectibles = [];
        this.floatingTexts = [];
        this.spawnTimer = 0.8;
        this.collectSpawnTimer = 0.3;
        this.particles.clear();
        this.shake = { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 };
        this.flashAlpha = 0;
        Input.flush();
    },

    restart() {
        document.getElementById('gameOverScreen').classList.remove('active');
        this.start();
    },

    togglePause() {
        if (!this.state.running) return;
        this.state.paused = !this.state.paused;
        const t = this.state.paused ? '▶ RESUME' : '⏸ PAUSE';
        document.getElementById('pauseBtn').textContent = t;
        document.getElementById('pauseBtnMobile').textContent = t;
    },

    endGame() {
        this.state.running = false;
        document.getElementById('pauseBtn').style.display = 'none';
        Audio.play('gameOver');
        this.flashAlpha = 0.5;
        this.flashColor = '#ff0000';

        const s = this.state;

        // High score
        if (s.score > s.highScore) {
            s.highScore = s.score;
            localStorage.setItem('debtRunnerHighScore', s.highScore);
            document.getElementById('highScoreNotice').textContent = '🏆 NEW HIGH SCORE! 🏆';
            document.getElementById('highScoreNotice').classList.add('active');
        } else {
            document.getElementById('highScoreNotice').classList.remove('active');
        }

        // Stats
        document.getElementById('finalScore').textContent = s.score.toLocaleString();
        document.getElementById('finalPhase').textContent = CONFIG.phases[Math.min(s.phase, CONFIG.phases.length - 1)].name;
        document.getElementById('finalDistance').textContent = Math.floor(s.distance * 10);
        document.getElementById('finalTokens').textContent = s.totalTokens;
        document.getElementById('finalDodged').textContent = s.obstaclesDodged;
        document.getElementById('finalClosest').textContent = s.closestCallMs < 999 ? s.closestCallMs + 'ms' : '—';
        document.getElementById('finalNearMisses').textContent = s.nearMissCount;
        document.getElementById('finalPeakMult').textContent = '×' + s.peakMultiplier;

        const dd = s.obstaclesDodged * 250_000_000;
        document.getElementById('finalDebtDodged').textContent =
            dd >= 1e12 ? '$' + (dd / 1e12).toFixed(1) + 'T' :
            dd >= 1e9  ? '$' + (dd / 1e9).toFixed(1) + 'B' :
            '$' + (dd / 1e6).toFixed(0) + 'M';

        // "Almost" messaging
        const almostEl = document.getElementById('almostMessage');
        if (almostEl) {
            let msg = '';
            const nextPhaseIdx = Math.min(s.phase + 1, CONFIG.phases.length - 1);

            if (nextPhaseIdx > s.phase) {
                const nextScore = CONFIG.phases[nextPhaseIdx].score;
                const gap = nextScore - s.score;
                const prevScore = CONFIG.phases[s.phase].score;
                const progress = (s.score - prevScore) / (nextScore - prevScore);
                if (progress >= 0.6) {
                    msg = '🔥 ' + gap.toLocaleString() + ' points from ' + CONFIG.phases[nextPhaseIdx].name + ' — you were so close';
                }
            } else {
                msg = '💀 You reached SYSTEM COLLAPSE — respect';
            }

            // #9: Multiplier tier proximity
            if (!msg) {
                const tiers = CONFIG.scoring.multiplierTiers;
                for (let i = tiers.length - 1; i >= 0; i--) {
                    if (s.totalTokens < tiers[i].min && s.totalTokens >= tiers[i].min - 5) {
                        const needed = tiers[i].min - s.totalTokens;
                        msg = '💰 ' + needed + ' more tokens for ×' + tiers[i].mult + ' — so close';
                        break;
                    }
                }
            }

            // Closest call
            if (!msg && s.closestCallMs < 20) {
                msg = '⚡ ' + s.closestCallMs + 'ms from death — that was insane';
            }

            // Near miss count
            if (!msg && s.nearMissCount >= 5) {
                msg = '🎯 ' + s.nearMissCount + ' near misses — you live on the edge';
            }

            // Best combo chain
            if (!msg && s.bestCombo >= 3) {
                msg = '🔗 ' + s.bestCombo + ' token combo chain — keep chasing them';
            }

            if (msg) {
                almostEl.textContent = msg;
                almostEl.style.display = 'block';
            } else {
                almostEl.style.display = 'none';
            }
        }

        setTimeout(() => {
            document.getElementById('gameOverScreen').classList.add('active');
            setupScoreSubmissionUI(s.score);
        }, CONFIG.fx.gameOverDelay);
    },

    // ==========================================================================
    // GAME LOOP
    // ==========================================================================

    _loop(now) {
        requestAnimationFrame((t) => this._loop(t));

        if (this.state.running && !this.state.paused) {
            let dt = (now - this._lastTime) / 1000;
            if (dt > 0.25) dt = 0.25;
            this._accumulator += dt;

            while (this._accumulator >= 1 / 60) {
                this._update();
                this._accumulator -= 1 / 60;
                this.state.ticks++;
            }
        }
        this._lastTime = now;

        if (!this.state.paused) this.particles.update();
        this._render();
    },

    // ==========================================================================
    // UPDATE
    // ==========================================================================

    _update() {
        const DT = 1 / 60;
        const s = this.state;

        // Time scaling
        let ts = 1;
        if (s.insiderInfoTimer > 0) ts = 0.5;
        if (s.phaseSlowMo > 0) ts = 0.4;
        if (s.clutchSaveTimer > 0) ts = CONFIG.clutchSave.timeScale;
        if (s.deathSlowMoTimer > 0) ts = CONFIG.deathSlowMo.timeScale;
        const eDT = DT * ts;
        s.gameTime += eDT;

        // Input
        const input = Input.flush();
        if (input.dir !== 0) {
            const nl = this.player.lane + input.dir;
            if (nl >= 0 && nl <= 2 && nl !== this.player.lane) {
                this.player.lane = nl;
                Audio.play('switch');
            }
        }
        if (input.pu && s.storedPowerUp) this._activatePowerUp();

        // Player screen position lerp
        const centers = Perspective.getLaneCenters();
        const tgt = centers[this.player.lane];
        const dx = tgt - this.player.screenX;
        if (Math.abs(dx) > 1) {
            this.player.screenX += dx * Math.min(1, (1 / CONFIG.player.switchTime) * DT);
        } else {
            this.player.screenX = tgt;
        }

        // Speed — #5: cap score-based accel at max phase
        const maxPhaseIdx = CONFIG.phases.length - 1;
        const scoreAccel = s.phase >= maxPhaseIdx ? 0 : Math.floor(s.score / 100) * CONFIG.speed.accelSmooth;
        s.speed = Math.min(CONFIG.speed.max,
            CONFIG.speed.base + s.phase * CONFIG.speed.accelPerPhase + scoreAccel);

        // Distance / score
        s.distance += s.speed * eDT;
        s.score = Math.max(s.score,
            Math.floor(s.gameTime * CONFIG.scoring.distanceRate) + s.totalTokens * CONFIG.scoring.tokenBase);

        // Running animation
        this.player.stepTimer -= eDT;
        if (this.player.stepTimer <= 0) {
            this.player.animFrame = (this.player.animFrame + 1) % 3;
            this.player.stepTimer = Math.max(0.06, 0.2 - s.speed * 0.15);
        }

        // Spawning
        this._spawnObstacles(eDT);
        this._spawnCollectibles(eDT);

        // Entity updates
        this._updateObstacles(eDT);
        this._updateCollectibles(eDT);

        // Timers
        s.invincTimer = Math.max(0, s.invincTimer - DT);
        s.offGridTimer = Math.max(0, s.offGridTimer - DT);
        s.insiderInfoTimer = Math.max(0, s.insiderInfoTimer - DT);
        s.nearMissFlash = Math.max(0, s.nearMissFlash - DT);
        s.comboDisplay = Math.max(0, s.comboDisplay - DT);
        s.comboBreakDisplay = Math.max(0, s.comboBreakDisplay - DT);
        s.headlineDisplay = Math.max(0, s.headlineDisplay - DT);
        s.phaseDisplay = Math.max(0, s.phaseDisplay - DT);
        s.phaseSlowMo = Math.max(0, s.phaseSlowMo - DT);
        s.clutchSaveTimer = Math.max(0, s.clutchSaveTimer - DT);
        s.multTierDisplay = Math.max(0, s.multTierDisplay - DT);
        s.laneIndicatorTimer = Math.max(0, s.laneIndicatorTimer - DT);
        if (s.fedWarning > 0) s.fedWarning -= DT;

        // Death slow-mo — countdown then endGame
        if (s.deathSlowMoTimer > 0) {
            s.deathSlowMoTimer -= DT;
            if (s.deathSlowMoTimer <= 0) {
                this.endGame();
            }
        }

        // Danger pulse
        if (s.lives === 1) {
            s.dangerPulse += DT * CONFIG.fx.dangerPulseSpeed;
        } else {
            s.dangerPulse = 0;
        }

        // Shake
        if (this.shake.timer > 0) {
            this.shake.timer -= DT;
            const p = this.shake.timer / this.shake.duration;
            this.shake.x = (Math.random() - 0.5) * this.shake.intensity * p * 2;
            this.shake.y = (Math.random() - 0.5) * this.shake.intensity * p * 2;
        } else {
            this.shake.x = 0;
            this.shake.y = 0;
        }

        // Score display smoothing
        if (s.displayScore < s.score) {
            s.displayScore += Math.ceil((s.score - s.displayScore) * CONFIG.fx.scoreSmoothing);
        }

        // Floating texts
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y -= 1.2;
            ft.life -= DT * 1.4;
            if (ft.life <= 0) this.floatingTexts.splice(i, 1);
        }

        // Phase check
        this._checkPhase();
    },

    // --- Obstacle Spawning ---
    _spawnObstacles(dt) {
        const s = this.state;

        // #8: Pause spawning during Fed warning
        if (s.fedSpawnPause) return;

        // #4: Process pattern queue first
        if (s.patternQueue.length > 0) {
            this.spawnTimer -= dt;
            if (this.spawnTimer > 0) return;
            const next = s.patternQueue.shift();
            this.spawnTimer = next.delay || 0.35;
            this._spawnSingleObstacle(next.lane, next.type);
            return;
        }

        this.spawnTimer -= dt;
        if (this.spawnTimer > 0) return;

        const phase = Math.min(s.phase, CONFIG.phases.length - 1);
        const interval = Math.max(CONFIG.obstacles.minInterval,
            CONFIG.obstacles.baseInterval - phase * 0.25 - s.speed * 0.5);
        this.spawnTimer = interval * (0.8 + Math.random() * 0.4);

        // #3: Guarantee first obstacle within 1.2s
        if (s.gameTime < 0.5 && s.obstaclesDodged === 0 && this.obstacles.length === 0) {
            this.spawnTimer = 0;
        }

        // #4: Occasionally trigger patterns at phase 2+
        if (phase >= CONFIG.patterns.firstPhase && Math.random() < CONFIG.patterns.chance) {
            this._queuePattern(phase);
            return;
        }

        const avail = CONFIG.obstacles.types.filter(t => phase >= t.phase);
        if (!avail.length) return;

        // Weighted random selection
        const totalW = avail.reduce((sum, t) => sum + t.weight, 0);
        let roll = Math.random() * totalW;
        let chosen = avail[0];
        for (const t of avail) {
            roll -= t.weight;
            if (roll <= 0) { chosen = t; break; }
        }

        let lane = Math.floor(Math.random() * 3);
        if (chosen.lanes === 2) lane = Math.floor(Math.random() * 2);

        // #5: Safe-lane guarantee — don't spawn if all 3 lanes are already covered
        const incomingLanes = new Set();
        for (const ob of this.obstacles) {
            if (ob.z > CONFIG.perspective.playerZ + 0.10 && !ob.passed) {
                for (const l of ob.occupiedLanes) incomingLanes.add(l);
            }
        }
        if (incomingLanes.has(0) && incomingLanes.has(1) && incomingLanes.has(2)) {
            // All lanes blocked by incoming obstacles — skip this spawn
            return;
        }

        this.obstacles.push({
            type: chosen.name,
            z: CONFIG.perspective.spawnZ,
            lane: lane - 1 + (chosen.lanes === 2 ? 0.5 : 0),
            tw: chosen.w * (chosen.lanes === 2 ? 2 : 1),
            th: chosen.h,
            lanes: chosen.lanes,
            occupiedLanes: chosen.lanes === 2 ? [lane, lane + 1] : [lane],
            color: chosen.color,
            death: chosen.death || false,
            passed: false,
            nearMissed: false
        });

        // #8: Enhanced Fed spawn — pause normal spawns during warning
        if (phase >= CONFIG.theFed.firstPhase && Math.random() < CONFIG.theFed.chance && !s.fedActive) {
            s.fedWarning = CONFIG.theFed.warningTime;
            s.fedActive = true;
            s.fedSpawnPause = true;
            Audio.play('fedWarning');
            setTimeout(() => {
                if (!s.running) return;
                s.fedSpawnPause = false;
                const gl = Math.floor(Math.random() * 3);
                this.obstacles.push({
                    type: 'The Fed',
                    z: CONFIG.perspective.spawnZ,
                    lane: 0,
                    tw: 3, th: 2,
                    lanes: 3,
                    occupiedLanes: [0, 1, 2].filter(l => l !== gl),
                    gapLane: gl - 1,
                    color: '#0a000a',
                    death: false,
                    passed: false,
                    nearMissed: false
                });
                setTimeout(() => { s.fedActive = false; }, 4000);
            }, CONFIG.theFed.warningTime * 1000);
        }
    },

    // #4: Pattern queue helper — spawns a single obstacle by lane index
    _spawnSingleObstacle(laneIdx, typeName) {
        const phase = Math.min(this.state.phase, CONFIG.phases.length - 1);
        const avail = CONFIG.obstacles.types.filter(t => phase >= t.phase && t.lanes === 1);
        const chosen = typeName
            ? avail.find(t => t.name === typeName) || avail[0]
            : avail[Math.floor(Math.random() * avail.length)];
        if (!chosen) return;

        this.obstacles.push({
            type: chosen.name,
            z: CONFIG.perspective.spawnZ,
            lane: laneIdx - 1,
            tw: chosen.w,
            th: chosen.h,
            lanes: 1,
            occupiedLanes: [laneIdx],
            color: chosen.color,
            death: chosen.death || false,
            passed: false,
            nearMissed: false
        });
    },

    // #4: Queue a named pattern
    _queuePattern(phase) {
        const type = CONFIG.patterns.types[Math.floor(Math.random() * CONFIG.patterns.types.length)];
        const q = this.state.patternQueue;
        const spd = Math.max(0.2, 0.4 - phase * 0.03); // faster spacing at higher phases

        switch (type) {
            case 'zigzag':
                // Alternating lanes: left, right, left
                q.push({ lane: 0, delay: spd });
                q.push({ lane: 2, delay: spd });
                q.push({ lane: 0, delay: spd });
                break;
            case 'gauntlet':
                // 3 single-lane obstacles with clear gaps
                const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
                q.push({ lane: lanes[0], delay: spd });
                q.push({ lane: lanes[1], delay: spd });
                q.push({ lane: lanes[2], delay: spd });
                break;
            case 'corridor':
                // Two adjacent lanes blocked, one escape — repeated twice
                const escape = Math.floor(Math.random() * 3);
                const blocked = [0, 1, 2].filter(l => l !== escape);
                q.push({ lane: blocked[0], delay: 0.05 }); // near-simultaneous
                q.push({ lane: blocked[1], delay: spd * 1.5 });
                q.push({ lane: blocked[0], delay: 0.05 });
                q.push({ lane: blocked[1], delay: spd });
                break;
        }
    },

    // --- Obstacle Update ---
    _updateObstacles(dt) {
        const s = this.state;
        const pZ = CONFIG.perspective.playerZ;

        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const ob = this.obstacles[i];
            ob.z -= s.speed * dt;

            // Off screen
            if (ob.z < -0.1) {
                if (!ob.passed) {
                    ob.passed = true;
                    s.obstaclesDodged++;
                }
                this.obstacles.splice(i, 1);
                continue;
            }

            if (ob.passed) continue;

            const inv = s.offGridTimer > 0 || s.invincTimer > 0;

            // #1: Clutch save — wider pre-detection zone triggers slow-mo
            const clutchRange = CONFIG.clutchSave.zRange;
            if (!inv && s.clutchSaveTimer <= 0 && s.deathSlowMoTimer <= 0 &&
                Math.abs(ob.z - pZ) < clutchRange && Math.abs(ob.z - pZ) >= 0.035) {
                if (ob.occupiedLanes.includes(this.player.lane)) {
                    s.clutchSaveTimer = CONFIG.clutchSave.duration;
                }
            }

            // Collision zone
            if (Math.abs(ob.z - pZ) < 0.035) {
                const hit = ob.occupiedLanes.includes(this.player.lane);

                if (hit && !inv) {
                    this._onHit(i, ob.death);
                    continue;
                }

                // Phase through with Off Grid
                if (hit && s.offGridTimer > 0) {
                    const p = Perspective.project(ob.z, ob.lane);
                    this.particles.emit(p.x, p.y, 5, {
                        color: '#33ff88', speed: 80, life: 0.3, size: 3
                    });
                    this.obstacles.splice(i, 1);
                    s.obstaclesDodged++;
                    continue;
                }

                // Near miss
                if (!hit && !ob.nearMissed) {
                    ob.nearMissed = true;
                    if (ob.occupiedLanes.some(l => Math.abs(l - this.player.lane) === 1)) {
                        this._onNearMiss(ob);
                    }
                }
            }

            // Mark passed
            if (ob.z < pZ - 0.04 && !ob.passed) {
                ob.passed = true;
                s.obstaclesDodged++;
                // Reset near miss streak if this wasn't a near miss
                if (!ob.nearMissed) s.nearMissStreak = 0;
            }
        }
    },

    // --- Hit Handler ---
    _onHit(idx, death) {
        const s = this.state;
        this.obstacles.splice(idx, 1);

        if (death) {
            s.lives = 0;
            Audio.play('death');
        } else {
            s.lives--;
            Audio.play('hit');
        }

        // #6: Combo break feedback
        if (s.tokensInCombo > 0) {
            s.comboBreakDisplay = CONFIG.fx.comboBreakDur;
            this.floatingTexts.push({
                x: this.player.screenX,
                y: CONFIG.player.y - 80,
                text: 'COMBO BROKEN',
                color: '#ff4444',
                life: 0.8
            });
        }

        s.invincTimer = CONFIG.player.invincTime;
        s.tokensInCombo = 0;
        s.nearMissStreak = 0;

        this.shake.intensity = CONFIG.shake.hitIntensity;
        this.shake.duration = CONFIG.shake.hitDuration;
        this.shake.timer = CONFIG.shake.hitDuration;
        this.flashAlpha = 0.3;
        this.flashColor = death ? '#ffffff' : '#ff0000';

        this.particles.emit(this.player.screenX, CONFIG.player.y - 20,
            CONFIG.fx.hitParticles,
            { color: '#ff3333', speed: 180, life: 0.5, size: 4 }
        );

        if (s.lives <= 0) {
            // #5: Cinematic death slow-mo before game over
            s.deathSlowMoTimer = CONFIG.deathSlowMo.duration;
        }
    },

    // --- Near Miss ---
    _onNearMiss(ob) {
        const s = this.state;

        // #7: Consecutive near miss streak — escalating bonus
        s.nearMissStreak++;
        const streakMult = Math.min(s.nearMissStreak, CONFIG.nearMissStreak.maxMultiplier);
        const bonus = CONFIG.scoring.nearMissBonus * s.tokenMultiplier * streakMult;

        s.score += bonus;
        s.nearMissFlash = CONFIG.fx.nearMissFlashDur;
        s.nearMissCount++;

        const ms = Math.max(1, Math.round(Math.abs(ob.z - CONFIG.perspective.playerZ) / s.speed * 1000));
        if (ms < s.closestCallMs) s.closestCallMs = ms;

        Audio.play('nearMiss');

        const streakLabel = streakMult > 1 ? ' (×' + streakMult + ' STREAK)' : '';
        this.floatingTexts.push({
            x: this.player.screenX,
            y: CONFIG.player.y - 60,
            text: 'NEAR MISS! +' + bonus + streakLabel,
            color: streakMult >= 3 ? '#ffaa00' : '#ffdd44',
            life: 1
        });
        this.particles.emit(this.player.screenX, CONFIG.player.y - 30,
            CONFIG.fx.nearMissParticles + streakMult * 3,
            { color: streakMult >= 3 ? '#ffaa00' : '#ffdd44', speed: 140 + streakMult * 20, life: 0.4, size: 3 }
        );
    },

    // --- Collectible Spawning ---
    _spawnCollectibles(dt) {
        const s = this.state;
        this.collectSpawnTimer -= dt;
        if (this.collectSpawnTimer > 0) return;

        this.collectSpawnTimer = CONFIG.collectibles.tokenInterval * (0.8 + Math.random() * 0.4);
        const lane = Math.floor(Math.random() * 3);
        let ctype = 'token';
        const roll = Math.random();

        if (roll < CONFIG.collectibles.powerUpChance) {
            ctype = ['offGrid', 'burnNotice', 'insiderInfo'][Math.floor(Math.random() * 3)];
        } else if (roll < CONFIG.collectibles.powerUpChance + CONFIG.collectibles.goldCoinChance) {
            ctype = 'goldCoin';
        }

        if (s.score >= s.nextLifeScore && s.lives < CONFIG.lives.max) {
            ctype = 'extraLife';
            s.nextLifeScore += CONFIG.collectibles.extraLifeScore;
        }

        this.collectibles.push({
            z: CONFIG.perspective.spawnZ,
            lane: lane - 1,
            laneIdx: lane,
            ctype
        });
    },

    // --- Collectible Update ---
    _updateCollectibles(dt) {
        const s = this.state;

        for (let i = this.collectibles.length - 1; i >= 0; i--) {
            const c = this.collectibles[i];
            c.z -= s.speed * dt;

            if (c.z < -0.1) {
                if (c.ctype === 'token') s.tokensInCombo = 0;
                this.collectibles.splice(i, 1);
                continue;
            }

            // Collection check
            if (Math.abs(c.z - CONFIG.perspective.playerZ) < 0.04 && c.laneIdx === this.player.lane) {
                this.collectibles.splice(i, 1);
                this._onCollect(c);
            }
        }
    },

    // --- Collect Handler ---
    _onCollect(c) {
        const s = this.state;
        const proj = Perspective.project(CONFIG.perspective.playerZ, c.lane);

        switch (c.ctype) {
            case 'token':
                s.score += CONFIG.scoring.tokenBase * s.tokenMultiplier;
                s.totalTokens++;
                s.tokensInCombo++;
                Audio.play('token', s.tokensInCombo);

                // Combo check
                if (s.tokensInCombo >= CONFIG.scoring.comboLength) {
                    const cb = CONFIG.scoring.comboBonus * s.tokenMultiplier;
                    s.score += cb;
                    if (s.tokensInCombo > s.bestCombo) s.bestCombo = s.tokensInCombo;
                    s.tokensInCombo = 0;
                    s.comboDisplay = CONFIG.fx.comboDisplayDur;
                    Audio.play('combo');
                    this.floatingTexts.push({
                        x: proj.x, y: proj.y - 30,
                        text: 'COMBO! +' + cb, color: '#ffcc00', life: 1
                    });
                    this.particles.emit(proj.x, proj.y, CONFIG.fx.comboParticles, {
                        color: '#ffcc00', speed: 140, life: 0.5, size: 3
                    });
                }

                this._updateMult();
                this.particles.emit(proj.x, proj.y, CONFIG.fx.tokenParticles, {
                    color: '#ffcc00', speed: 80, life: 0.3, size: 2
                });
                break;

            case 'goldCoin':
                s.score += 50 * s.tokenMultiplier;
                Audio.play('goldCoin');
                this.floatingTexts.push({
                    x: proj.x, y: proj.y - 30,
                    text: '+' + (50 * s.tokenMultiplier), color: '#ffcc00', life: 0.8
                });
                break;

            case 'extraLife':
                if (s.lives < CONFIG.lives.max) {
                    s.lives++;
                    Audio.play('powerUp');
                }
                break;

            case 'offGrid':
            case 'burnNotice':
            case 'insiderInfo':
                // #4: Power-up overwrite notification
                if (s.storedPowerUp && s.storedPowerUp !== c.ctype) {
                    const oldName = CONFIG.powerUps[s.storedPowerUp].name;
                    this.floatingTexts.push({
                        x: proj.x, y: proj.y - 50,
                        text: 'REPLACED: ' + oldName, color: '#ff888888', life: 0.7
                    });
                }
                s.storedPowerUp = c.ctype;
                Audio.play('powerUp');
                this.floatingTexts.push({
                    x: proj.x, y: proj.y - 30,
                    text: CONFIG.powerUps[c.ctype].name,
                    color: CONFIG.powerUps[c.ctype].color, life: 1
                });
                break;
        }
    },

    // --- Power-Up Activation ---
    _activatePowerUp() {
        const s = this.state;
        const pu = s.storedPowerUp;
        if (!pu) return;
        s.storedPowerUp = null;
        Audio.play('usePowerUp');

        switch (pu) {
            case 'offGrid':
                s.offGridTimer = CONFIG.powerUps.offGrid.duration;
                this.flashAlpha = 0.18;
                this.flashColor = '#33ff88';
                this.particles.emit(this.player.screenX, CONFIG.player.y - 20, 12, {
                    color: '#33ff88', speed: 120, life: 0.5, size: 3
                });
                break;

            case 'burnNotice':
                Audio.play('burnNotice');
                for (const ob of this.obstacles) {
                    const p = Perspective.project(ob.z, ob.lane);
                    this.particles.emit(p.x, p.y, 10, {
                        color: '#ff8833', speed: 160, life: 0.4, size: 4
                    });
                }
                this.obstacles = [];
                this.flashAlpha = 0.25;
                this.flashColor = '#ff8833';
                this.shake.intensity = 6;
                this.shake.duration = 0.2;
                this.shake.timer = 0.2;
                break;

            case 'insiderInfo':
                s.insiderInfoTimer = CONFIG.powerUps.insiderInfo.duration;
                this.flashAlpha = 0.12;
                this.flashColor = '#3388ff';
                this.particles.emit(this.player.screenX, CONFIG.player.y - 20, 8, {
                    color: '#3388ff', speed: 100, life: 0.4, size: 3
                });
                break;
        }
    },

    // --- Multiplier ---
    _updateMult() {
        const s = this.state;
        const prevMult = s.tokenMultiplier;
        let m = 1;
        for (const t of CONFIG.scoring.multiplierTiers) {
            if (s.totalTokens >= t.min) m = t.mult;
        }
        s.tokenMultiplier = m;
        if (m > s.peakMultiplier) s.peakMultiplier = m;

        // #2 & #10: Visual feedback on genuine multiplier increase (not reset)
        if (m > prevMult && prevMult >= 1 && s.running) {
            s.multTierDisplay = 1.0;
            s.multTierText = '×' + m + '!';
            this.floatingTexts.push({
                x: this.player.screenX,
                y: CONFIG.player.y - 80,
                text: '×' + m + ' MULTIPLIER!',
                color: '#ffcc00',
                life: 1.0
            });
            this.particles.emit(this.player.screenX, CONFIG.player.y - 40, 12, {
                color: '#ffcc00', speed: 120, life: 0.5, size: 3
            });
        }
    },

    // --- Phase Check ---
    _checkPhase() {
        const s = this.state;
        let np = 0;
        for (let i = CONFIG.phases.length - 1; i >= 0; i--) {
            if (s.score >= CONFIG.phases[i].score) { np = i; break; }
        }

        if (np > s.phase) {
            s.phase = np;
            const ph = CONFIG.phases[np];
            s.headlineText = ph.hl || HEADLINES[Math.floor(Math.random() * HEADLINES.length)];
            s.headlineDisplay = CONFIG.fx.levelUpDisplayDur;
            s.phaseDisplay = 0.5;
            s.phaseSlowMo = 0.5;
            Audio.play('phaseUp');
            Road._skylinePhase = -1;
            this.flashAlpha = 0.15;
            this.flashColor = '#ff3333';
            this.shake.intensity = 4;
            this.shake.duration = 0.15;
            this.shake.timer = 0.15;
            this.particles.emit(CONFIG.canvas.width / 2, CONFIG.canvas.height / 2,
                CONFIG.fx.phaseParticles,
                { color: '#ff3333', speed: 200, life: 0.8, size: 4 }
            );
        }
    },

    // ==========================================================================
    // RENDER
    // ==========================================================================

    _render() {
        const ctx = this.ctx;
        const W = CONFIG.canvas.width;
        const H = CONFIG.canvas.height;
        const s = this.state;
        const phase = Math.min(s.phase, CONFIG.phases.length - 1);

        // Road + sky
        Road.draw(ctx, phase, s.speed);

        ctx.save();
        ctx.translate(this.shake.x, this.shake.y);

        // #7: Lane indicator glow under player
        const laneCenters = Perspective.getLaneCenters();
        const playerProj = Perspective.project(CONFIG.perspective.playerZ, 0);
        ctx.fillStyle = 'rgba(255, 80, 80, 0.08)';
        ctx.beginPath();
        ctx.ellipse(this.player.screenX, CONFIG.player.y + 8,
            playerProj.roadW / CONFIG.perspective.laneCount * 0.35, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Sort by depth (far first)
        const sorted = [...this.obstacles].sort((a, b) => b.z - a.z);
        const sortedC = [...this.collectibles].sort((a, b) => b.z - a.z);

        // Draw far collectibles
        for (const c of sortedC) {
            if (c.z > CONFIG.perspective.playerZ) CollectibleRenderer.draw(ctx, c, s.ticks);
        }

        // Draw obstacles
        for (const ob of sorted) {
            ObstacleRenderer.draw(ctx, ob);
        }

        // Draw near collectibles
        for (const c of sortedC) {
            if (c.z <= CONFIG.perspective.playerZ) CollectibleRenderer.draw(ctx, c, s.ticks);
        }

        // Player
        PlayerRenderer.draw(ctx, this.player, s, s.ticks);

        // Particles
        this.particles.draw(ctx);

        // Floating texts
        for (const ft of this.floatingTexts) {
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.font = 'bold 16px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
        }
        ctx.globalAlpha = 1;

        ctx.restore();

        // --- HUD ---
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, W, 26);

        ctx.font = 'bold 12px "Inter", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff';
        ctx.fillText('SCORE: ' + s.displayScore.toLocaleString(), 10, 13);

        // #2: High score in HUD
        if (s.highScore > 0) {
            const beating = s.score >= s.highScore && s.score > 0;
            ctx.font = '9px "Inter", sans-serif';
            ctx.fillStyle = beating ? '#ffcc00' : '#ffffff35';
            ctx.fillText(beating ? '★ NEW BEST' : 'HI: ' + s.highScore.toLocaleString(), 10, 22);
        }

        ctx.textAlign = 'center';
        ctx.font = '12px sans-serif';
        ctx.fillText('❤️'.repeat(s.lives) || '💀', W * 0.38, 13);

        if (s.tokenMultiplier > 1) {
            ctx.font = 'bold 13px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc00';
            ctx.textAlign = 'center';
            ctx.fillText('×' + s.tokenMultiplier, W * 0.55, 13);
        }

        ctx.font = 'bold 10px "Inter", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ff5555';
        ctx.fillText(CONFIG.phases[phase].name, W - 10, 13);

        // Power-up slot
        if (s.storedPowerUp) {
            const pu = CONFIG.powerUps[s.storedPowerUp];
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(W - 95, H - 28, 90, 23);
            ctx.strokeStyle = pu.color + '60';
            ctx.lineWidth = 1;
            ctx.strokeRect(W - 95, H - 28, 90, 23);
            ctx.font = 'bold 9px "Inter", sans-serif';
            ctx.fillStyle = pu.color;
            ctx.textAlign = 'center';
            ctx.fillText('[SPACE] ' + pu.name, W - 50, H - 16);
        }

        // Next phase progress bar
        if (s.running && s.phase < CONFIG.phases.length - 1) {
            const nextIdx = s.phase + 1;
            const prevScore = CONFIG.phases[s.phase].score;
            const nextScore = CONFIG.phases[nextIdx].score;
            const progress = Math.min(1, (s.score - prevScore) / (nextScore - prevScore));
            const barW = 80, barH = 3, barX = W - barW - 10, barY = 22;
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(barX, barY, barW, barH);
            ctx.fillStyle = progress > 0.7 ? '#ffcc00' : '#ff555555';
            ctx.fillRect(barX, barY, barW * progress, barH);
            if (progress > 0.7) {
                ctx.font = '7px "Inter", sans-serif';
                ctx.textAlign = 'right';
                ctx.fillStyle = '#ffcc0088';
                ctx.fillText(CONFIG.phases[nextIdx].name + ' →', W - 10, barY + 11);
            }
        }

        // #3: Mobile lane indicators
        if (s.laneIndicatorTimer > 0 && s.running) {
            const alpha = s.laneIndicatorTimer / CONFIG.fx.laneIndicatorFlashDur * 0.35;
            ctx.globalAlpha = alpha;
            ctx.font = 'bold 28px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ff5555';
            if (s.laneIndicatorFlash === -1) {
                ctx.fillText('◄', 30, H * 0.5);
            } else if (s.laneIndicatorFlash === 1) {
                ctx.fillText('►', W - 30, H * 0.5);
            }
            ctx.globalAlpha = 1;
        }

        // --- OVERLAYS ---

        // Screen flash
        if (this.flashAlpha > 0) {
            ctx.fillStyle = this.flashColor;
            ctx.globalAlpha = this.flashAlpha;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            this.flashAlpha *= CONFIG.fx.flashDecay;
            if (this.flashAlpha < 0.005) this.flashAlpha = 0;
        }

        // Phase transition
        if (s.phaseDisplay > 0) {
            ctx.globalAlpha = s.phaseDisplay;
            ctx.fillStyle = 'rgba(255,50,50,0.1)';
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
        }

        // Fed warning
        // #8: Enhanced Fed warning — boss event feel
        if (s.fedWarning > 0) {
            const p = Math.sin(s.fedWarning * 8) * 0.5 + 0.5;
            const intensity = Math.min(1, (CONFIG.theFed.warningTime - s.fedWarning) / 0.5);

            // Dark purple vignette
            ctx.fillStyle = `rgba(60,0,100,${(0.06 + p * 0.08) * intensity})`;
            ctx.fillRect(0, 0, W, H);

            // Pulsing border
            ctx.strokeStyle = `rgba(130,0,200,${(0.2 + p * 0.3) * intensity})`;
            ctx.lineWidth = 3;
            ctx.strokeRect(4, 4, W - 8, H - 8);

            // Warning text — large and bold
            ctx.font = 'bold 32px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = `rgba(160,0,220,${(0.6 + p * 0.4) * intensity})`;
            ctx.fillText('⚠ THE FED APPROACHES ⚠', W / 2, H * 0.33);

            // Countdown hint
            ctx.font = '14px "Courier New", monospace';
            ctx.fillStyle = `rgba(180,100,255,${0.4 * intensity})`;
            ctx.fillText('FIND THE GAP', W / 2, H * 0.33 + 28);
        }

        // Headline
        if (s.headlineDisplay > 0) {
            ctx.globalAlpha = Math.min(1, s.headlineDisplay * 1.2);
            ctx.font = 'bold 20px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff5555';
            ctx.fillText(s.headlineText, W / 2, H * 0.22);
            ctx.font = 'bold 13px "Inter", sans-serif';
            ctx.fillStyle = '#ffffff88';
            ctx.fillText('— ' + CONFIG.phases[phase].name + ' —', W / 2, H * 0.22 + 24);
            ctx.globalAlpha = 1;
        }

        // Near miss flash
        if (s.nearMissFlash > 0) {
            ctx.globalAlpha = s.nearMissFlash;
            ctx.font = 'bold 18px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffdd44';
            ctx.fillText('NEAR MISS!', W / 2, H * 0.3);
            ctx.globalAlpha = 1;
        }

        // Combo break
        if (s.comboBreakDisplay > 0) {
            ctx.globalAlpha = Math.min(1, s.comboBreakDisplay);
            ctx.font = 'bold 18px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff4444';
            ctx.fillText('COMBO BROKEN', W / 2, H * 0.55);
            ctx.globalAlpha = 1;
        }

        // Danger vignette
        if (s.dangerPulse > 0) {
            const p = Math.sin(s.dangerPulse) * 0.5 + 0.5;
            ctx.fillStyle = `rgba(255,0,0,${0.03 + p * 0.05})`;
            ctx.fillRect(0, 0, W, H);
        }

        // Off Grid border
        if (s.offGridTimer > 0) {
            ctx.strokeStyle = `rgba(51,255,136,${0.15 + Math.sin(s.ticks * 0.12) * 0.08})`;
            ctx.lineWidth = 3;
            ctx.strokeRect(3, 3, W - 6, H - 6);
        }

        // Combo display
        if (s.comboDisplay > 0) {
            ctx.globalAlpha = Math.min(1, s.comboDisplay);
            ctx.font = 'bold 24px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffcc00';
            ctx.fillText('×' + s.tokenMultiplier + ' COMBO', W / 2, H * 0.45);
            ctx.globalAlpha = 1;
        }

        // Multiplier tier announcement
        if (s.multTierDisplay > 0) {
            ctx.globalAlpha = Math.min(1, s.multTierDisplay * 2);
            ctx.font = 'bold 26px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffcc00';
            ctx.shadowColor = '#ffcc00';
            ctx.shadowBlur = 10;
            ctx.fillText(s.multTierText, W / 2, H * 0.38);
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
        }

        // Pause overlay
        if (s.paused && s.running) {
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(0, 0, W, H);
            ctx.font = 'bold 44px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff';
            ctx.fillText('PAUSED', W / 2, H / 2 - 16);
            ctx.font = '15px "Inter", sans-serif';
            ctx.fillStyle = '#aaa';
            ctx.fillText('Press P or tap to resume', W / 2, H / 2 + 20);
        }
    }
};

// =============================================================================
// SCORE SUBMISSION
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
        const minBal = (typeof GATING_CONFIG !== 'undefined' && GATING_CONFIG.GAME_SCORE_SUBMIT_MIN) || 0;

        if (balance < minBal) {
            container.innerHTML = `
                <div class="score-gate-message">
                    <p style="color:#ff5555;font-size:0.95rem;">⚠️ Requires ${minBal.toLocaleString()} $DEBT</p>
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
                const ok = await window.submitScore('debt-runner', finalScore);
                if (ok) {
                    status.textContent = '✅ Submitted!';
                    status.className = 'submit-status success';
                    btn.textContent = '✅ Submitted';
                } else {
                    status.textContent = '❌ Failed';
                    status.className = 'submit-status error';
                    btn.disabled = false;
                    btn.textContent = '📊 Retry';
                }
            } catch (e) {
                console.error(e);
                status.textContent = '❌ Error';
                status.className = 'submit-status error';
                btn.disabled = false;
                btn.textContent = '📊 Retry';
            }
        };
    } catch (e) {
        console.error(e);
        container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Score submission unavailable</p>`;
    }
}

// =============================================================================
// BOOT
// =============================================================================

document.addEventListener('DOMContentLoaded', () => Game.init());
