/* =============================================================================
   DEBT RUNNER — Game Engine v1.0
   An endless two-lane runner through a collapsing economy.
   "Don't Ever Believe Them" — the system is rigged. Keep running.
   Vanilla JS · Canvas API · Web Audio API
   ============================================================================= */

// =============================================================================
// CONFIG
// =============================================================================

const CONFIG = {
    canvas: { width: 800, height: 500 },

    lanes: {
        top: 155,      // Y center of top lane
        bottom: 345,   // Y center of bottom lane
        switchTime: 0.08  // seconds to lerp between lanes
    },

    player: {
        x: 140,          // fixed screen X
        width: 28,
        height: 44,
        hitboxShrink: 4,  // px smaller than visual on each side
        startLane: 1,     // 0 = top, 1 = bottom
        invincTime: 1.2   // seconds after hit
    },

    speed: {
        base: 180,
        accelPer100: 8,
        phaseBoosts: [0, 30, 65, 110, 160, 220],
        max: 560
    },

    scoring: {
        distancePer: 30,      // px per point
        tokenBase: 10,
        goldCoin: 50,
        nearMissBonus: 25,
        comboBonus: 50,
        comboLength: 5,
        multiplierTiers: [
            { min: 0,   mult: 1 },
            { min: 10,  mult: 2 },
            { min: 25,  mult: 3 },
            { min: 50,  mult: 5 },
            { min: 100, mult: 10 }
        ]
    },

    nearMiss: {
        margin: 9,         // px threshold for near miss
        slowMoDuration: 0.18
    },

    lives: { start: 3, max: 5 },

    phases: [
        { name: 'DAY SHIFT',       score: 0,     skyTop: '#4a6fa5', skyBot: '#8bacd4', buildColor: '#2a3a4a', groundColor: '#3a3a3a', accentColor: '#6688aa', rain: false, headline: '' },
        { name: 'RUSH HOUR',       score: 500,   skyTop: '#7a5a30', skyBot: '#c49a4a', buildColor: '#3a2820', groundColor: '#4a3a2a', accentColor: '#cc8844', rain: false, headline: 'ECONOMY STILL FINE' },
        { name: 'DEBT NOTICE',     score: 1500,  skyTop: '#8a3a10', skyBot: '#cc6a20', buildColor: '#3a1a10', groundColor: '#4a2a1a', accentColor: '#ff6633', rain: false, headline: 'NOTHING TO SEE HERE' },
        { name: 'AUDIT',           score: 3500,  skyTop: '#0a1228', skyBot: '#1a2a48', buildColor: '#0a0a1a', groundColor: '#1a1a2a', accentColor: '#3355aa', rain: true,  headline: 'THE FED IS WATCHING' },
        { name: 'FORECLOSURE',     score: 7500,  skyTop: '#3a0808', skyBot: '#6a1010', buildColor: '#1a0505', groundColor: '#2a0808', accentColor: '#cc2222', rain: true,  headline: 'MARKETS IN FREEFALL' },
        { name: 'SYSTEM COLLAPSE', score: 15000, skyTop: '#0a0000', skyBot: '#1a0505', buildColor: '#080000', groundColor: '#120404', accentColor: '#ff3333', rain: true,  headline: 'DONT EVER BELIEVE THEM' }
    ],

    obstacles: {
        // name, lanes (0=top,1=bot,2=both), width, height, phase (min), weight, instant_death
        types: [
            { name: 'Debt Collector', lanes: 2, w: 36, h: 46, phase: 0, weight: 10, death: false },
            { name: 'Repo Man',       lanes: 1, w: 60, h: 34, phase: 0, weight: 8,  death: false },
            { name: 'IRS Agent',      lanes: 0, w: 52, h: 32, phase: 2, weight: 6,  death: false },
            { name: 'Banker',         lanes: 2, w: 40, h: 48, phase: 1, weight: 7,  death: false },
            { name: 'Subpoena',       lanes: 2, w: 24, h: 28, phase: 1, weight: 9,  death: false },
            { name: 'Tax Bill',       lanes: 1, w: 32, h: 40, phase: 0, weight: 8,  death: false },
            { name: 'Foreclosure',    lanes: 1, w: 28, h: 36, phase: 4, weight: 5,  death: false, slow: true },
            { name: 'Rate Hike Wall', lanes: 2, w: 50, h: 70, phase: 3, weight: 3,  death: true }
        ],
        baseInterval: 1.8,  // seconds at phase 0
        minInterval: 0.4
    },

    collectibles: {
        tokenInterval: 0.9,
        powerUpChance: 0.08,
        goldCoinChance: 0.06,
        extraLifeInterval: 500  // points between extra life opportunities
    },

    powerUps: {
        offGrid:    { duration: 3.0, name: 'OFF GRID',    color: '#33ff88' },
        burnNotice: { duration: 0,   name: 'BURN NOTICE', color: '#ff8833' },
        insiderInfo:{ duration: 4.0, name: 'INSIDER INFO', color: '#3388ff' }
    },

    theFed: {
        width: 120,
        warningTime: 1.8,
        firstPhase: 3
    },

    helicopter: {
        duration: 3.0,
        debrisInterval: 0.35,
        firstPhase: 4
    },

    particles: { max: 400 },
    shake: { hitIntensity: 8, hitDuration: 0.25 },
    audio: { master: 0.20 }
};

// =============================================================================
// HEADLINES for phase transitions and scrolling
// =============================================================================

const HEADLINES = [
    "ECONOMY STILL FINE — EXPERTS",
    "DON'T EVER BELIEVE THEM",
    "FED: 'EVERYTHING IS TRANSITORY'",
    "NATIONAL DEBT PASSES $37 TRILLION",
    "TREASURY: 'DEBT IS JUST A NUMBER'",
    "$DEBT — THE ONLY HONEST ASSET",
    "INFLATION CURED BY RENAMING IT",
    "CONGRESS APPROVES SPENDING THEY DIDN'T READ",
    "BANKS REPORT RECORD PROFITS AMID CRISIS",
    "YOUR SHARE: $110,000 AND RISING"
];

// =============================================================================
// AUDIO ENGINE
// =============================================================================

const Audio = {
    ctx: null, enabled: true,

    init() {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
        catch(e) { this.enabled = false; }
    },

    resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); },

    tone(freq, dur, type, vol, delay = 0) {
        if (!this.ctx || !this.enabled) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(vol * CONFIG.audio.master, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(this.ctx.destination);
        o.start(t); o.stop(t + dur + 0.01);
    },

    noise(dur, vol, delay = 0) {
        if (!this.ctx || !this.enabled) return;
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, sr * dur, sr);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
        const s = this.ctx.createBufferSource();
        const g = this.ctx.createGain();
        s.buffer = buf; g.gain.value = vol * CONFIG.audio.master;
        s.connect(g).connect(this.ctx.destination);
        s.start(this.ctx.currentTime + delay);
    },

    play(sound, extra) {
        if (!this.ctx || !this.enabled) return;
        switch(sound) {
            case 'switch':
                this.noise(0.06, 0.2);
                this.tone(600, 0.04, 'sine', 0.08);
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
            case 'token':
                const pitch = 600 + (extra || 0) * 15;
                this.tone(Math.min(pitch, 1400), 0.06, 'sine', 0.15);
                this.tone(Math.min(pitch + 200, 1600), 0.08, 'sine', 0.1, 0.03);
                break;
            case 'goldCoin':
                this.tone(800, 0.08, 'sine', 0.18);
                this.tone(1000, 0.08, 'sine', 0.15, 0.05);
                this.tone(1200, 0.12, 'sine', 0.18, 0.1);
                break;
            case 'nearMiss':
                this.tone(900, 0.05, 'sine', 0.15);
                this.tone(1400, 0.05, 'sine', 0.1, 0.02);
                break;
            case 'combo':
                this.tone(700, 0.08, 'sine', 0.16);
                this.tone(880, 0.08, 'sine', 0.14, 0.06);
                this.tone(1100, 0.12, 'sine', 0.18, 0.12);
                break;
            case 'powerUp':
                this.tone(523, 0.08, 'sine', 0.15);
                this.tone(659, 0.08, 'sine', 0.15, 0.06);
                this.tone(784, 0.08, 'sine', 0.15, 0.12);
                this.tone(1047, 0.15, 'sine', 0.18, 0.18);
                break;
            case 'usePowerUp':
                this.tone(1047, 0.06, 'sine', 0.18);
                this.tone(1319, 0.06, 'sine', 0.15, 0.04);
                this.tone(1568, 0.1, 'sine', 0.2, 0.08);
                break;
            case 'burnNotice':
                this.noise(0.3, 0.3);
                this.tone(200, 0.4, 'sawtooth', 0.12);
                this.tone(300, 0.3, 'sawtooth', 0.1, 0.1);
                break;
            case 'fedWarning':
                this.tone(60, 1.0, 'sine', 0.2);
                this.tone(63, 1.0, 'sine', 0.18);
                this.tone(55, 1.2, 'sine', 0.15, 0.3);
                break;
            case 'phaseUp':
                this.noise(0.3, 0.25);
                this.tone(440, 0.15, 'sine', 0.15);
                this.tone(554, 0.15, 'sine', 0.15, 0.1);
                this.tone(659, 0.2, 'sine', 0.2, 0.2);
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
            case 'step':
                this.noise(0.02, 0.05 + (extra || 0) * 0.02);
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
            const angle = cfg.angle != null ? cfg.angle + (Math.random()-0.5)*(cfg.spread||Math.PI) : Math.random()*Math.PI*2;
            const speed = (cfg.speed||120)*(0.4+Math.random()*0.6);
            this.pool.push({
                x, y, vx: Math.cos(angle)*speed, vy: Math.sin(angle)*speed,
                life: 1, decay: 1/((cfg.life||0.5)*60),
                size: cfg.size||3, color: cfg.color||'#ff3333', gravity: cfg.gravity||0
            });
        }
    }
    update() {
        for (let i = this.pool.length-1; i >= 0; i--) {
            const p = this.pool[i];
            p.vy += p.gravity; p.x += p.vx/60; p.y += p.vy/60;
            p.life -= p.decay;
            if (p.life <= 0) { this.pool[i] = this.pool[this.pool.length-1]; this.pool.pop(); }
        }
    }
    draw(ctx) {
        for (const p of this.pool) {
            const a = Math.max(0, p.life), s = p.size*(0.3+a*0.7);
            ctx.globalAlpha = a*0.85; ctx.fillStyle = p.color;
            ctx.fillRect(p.x-s/2, p.y-s/2, s, s);
        }
        ctx.globalAlpha = 1;
    }
    clear() { this.pool.length = 0; }
}

// =============================================================================
// INPUT
// =============================================================================

const Input = {
    switchQueued: -1,   // -1 = no switch, 0 = top, 1 = bottom
    usePowerUp: false,

    init() {
        document.addEventListener('keydown', (e) => {
            const k = e.key.toLowerCase();
            if (k === 'p' || k === 'escape') {
                e.preventDefault();
                if (Game.state.running) Game.togglePause();
                return;
            }
            if (!Game.state.running || Game.state.paused) return;
            if (k === 'arrowup' || k === 'w') { e.preventDefault(); this.switchQueued = 0; }
            if (k === 'arrowdown' || k === 's') { e.preventDefault(); this.switchQueued = 1; }
            if (k === ' ') { e.preventDefault(); this.usePowerUp = true; }
        });

        // Touch/click on canvas
        setTimeout(() => {
            if (!Game.canvas) return;
            const handler = (e) => {
                if (!Game.state.running || Game.state.paused) return;
                e.preventDefault();
                const rect = Game.canvas.getBoundingClientRect();
                const touch = e.touches ? e.touches[0] : e;
                const y = (touch.clientY - rect.top) / rect.height;
                this.switchQueued = y < 0.5 ? 0 : 1;
            };
            Game.canvas.addEventListener('touchstart', handler, { passive: false });
            Game.canvas.addEventListener('mousedown', handler);
        }, 0);
    },

    flush() {
        const sw = this.switchQueued;
        const pu = this.usePowerUp;
        this.switchQueued = -1;
        this.usePowerUp = false;
        return { sw, pu };
    }
};

// =============================================================================
// PARALLAX BACKGROUND
// =============================================================================

const Background = {
    skyCanvas: null,
    buildingsCanvas: null,
    groundCanvas: null,
    buildingsOffset: 0,
    groundOffset: 0,
    skyOffset: 0,
    rainDrops: [],
    currentPhase: -1,

    init() {
        this.skyCanvas = document.createElement('canvas');
        this.buildingsCanvas = document.createElement('canvas');
        this.groundCanvas = document.createElement('canvas');
        this.skyCanvas.width = CONFIG.canvas.width;
        this.skyCanvas.height = CONFIG.canvas.height;
        this.buildingsCanvas.width = 1600;
        this.buildingsCanvas.height = CONFIG.canvas.height;
        this.groundCanvas.width = 1600;
        this.groundCanvas.height = CONFIG.canvas.height;

        // Init rain
        this.rainDrops = [];
        for (let i = 0; i < 120; i++) {
            this.rainDrops.push({
                x: Math.random() * CONFIG.canvas.width,
                y: Math.random() * CONFIG.canvas.height,
                speed: 300 + Math.random() * 200,
                length: 6 + Math.random() * 10
            });
        }
    },

    rebuild(phaseIndex) {
        if (phaseIndex === this.currentPhase) return;
        this.currentPhase = phaseIndex;
        const phase = CONFIG.phases[phaseIndex];

        // Sky gradient
        const sCtx = this.skyCanvas.getContext('2d');
        const W = this.skyCanvas.width, H = this.skyCanvas.height;
        const grad = sCtx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, phase.skyTop);
        grad.addColorStop(1, phase.skyBot);
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, W, H);

        // Buildings
        const bCtx = this.buildingsCanvas.getContext('2d');
        const bW = this.buildingsCanvas.width;
        bCtx.clearRect(0, 0, bW, H);
        bCtx.fillStyle = phase.buildColor;

        // Generate city silhouette
        let bx = 0;
        while (bx < bW) {
            const bw = 30 + Math.random() * 60;
            const bh = 60 + Math.random() * 140;
            const by = CONFIG.lanes.top - 40 - bh;
            bCtx.fillRect(bx, by + 40, bw, bh + 200);

            // Windows
            bCtx.fillStyle = phase.accentColor + '30';
            for (let wy = by + 48; wy < by + 40 + bh - 8; wy += 14) {
                for (let wx = bx + 5; wx < bx + bw - 8; wx += 12) {
                    if (Math.random() > 0.35) {
                        bCtx.fillRect(wx, wy, 6, 8);
                    }
                }
            }
            bCtx.fillStyle = phase.buildColor;
            bx += bw + 5 + Math.random() * 15;
        }

        // Ground
        const gCtx = this.groundCanvas.getContext('2d');
        const gW = this.groundCanvas.width;
        gCtx.clearRect(0, 0, gW, H);

        // Ground fill below bottom lane
        const groundY = CONFIG.lanes.bottom + 40;
        gCtx.fillStyle = phase.groundColor;
        gCtx.fillRect(0, groundY, gW, H - groundY);

        // Lane indicators
        gCtx.strokeStyle = phase.accentColor + '20';
        gCtx.lineWidth = 1;
        gCtx.setLineDash([12, 18]);
        // Top lane line
        gCtx.beginPath();
        gCtx.moveTo(0, CONFIG.lanes.top);
        gCtx.lineTo(gW, CONFIG.lanes.top);
        gCtx.stroke();
        // Bottom lane line
        gCtx.beginPath();
        gCtx.moveTo(0, CONFIG.lanes.bottom);
        gCtx.lineTo(gW, CONFIG.lanes.bottom);
        gCtx.stroke();
        gCtx.setLineDash([]);

        // Power lines on top lane
        gCtx.strokeStyle = phase.accentColor + '18';
        gCtx.lineWidth = 1;
        for (let px = 0; px < gW; px += 200) {
            // Pole
            gCtx.fillStyle = phase.buildColor;
            gCtx.fillRect(px, CONFIG.lanes.top - 60, 4, 90);
            // Wire
            gCtx.beginPath();
            gCtx.moveTo(px + 2, CONFIG.lanes.top - 55);
            gCtx.lineTo(px + 200, CONFIG.lanes.top - 55);
            gCtx.stroke();
        }

        // Road markings on bottom lane
        gCtx.fillStyle = phase.accentColor + '15';
        for (let rx = 0; rx < gW; rx += 80) {
            gCtx.fillRect(rx, CONFIG.lanes.bottom + 2, 35, 3);
        }
    },

    update(speed) {
        const ds = speed / 60;
        this.skyOffset += ds * 0.1;
        this.buildingsOffset += ds * 0.35;
        this.groundOffset += ds;

        // Wrap offsets
        if (this.buildingsOffset >= 1600) this.buildingsOffset -= 1600;
        if (this.groundOffset >= 1600) this.groundOffset -= 1600;
    },

    updateRain() {
        for (const r of this.rainDrops) {
            r.x -= 2;
            r.y += r.speed / 60;
            if (r.y > CONFIG.canvas.height) { r.y = -10; r.x = Math.random() * CONFIG.canvas.width; }
            if (r.x < -10) r.x = CONFIG.canvas.width + 10;
        }
    },

    draw(ctx, showRain) {
        const W = CONFIG.canvas.width, H = CONFIG.canvas.height;

        // Sky
        ctx.drawImage(this.skyCanvas, 0, 0);

        // Buildings (parallax)
        const bo = this.buildingsOffset % 1600;
        ctx.drawImage(this.buildingsCanvas, -bo, 0);
        ctx.drawImage(this.buildingsCanvas, -bo + 1600, 0);

        // Ground (fastest)
        const go = this.groundOffset % 1600;
        ctx.drawImage(this.groundCanvas, -go, 0);
        ctx.drawImage(this.groundCanvas, -go + 1600, 0);

        // Rain
        if (showRain) {
            ctx.strokeStyle = 'rgba(150,180,220,0.25)';
            ctx.lineWidth = 1;
            for (const r of this.rainDrops) {
                ctx.beginPath();
                ctx.moveTo(r.x, r.y);
                ctx.lineTo(r.x - 2, r.y + r.length);
                ctx.stroke();
            }
        }
    }
};

// =============================================================================
// OBSTACLE RENDERER — Procedural silhouettes
// =============================================================================

const ObstacleRenderer = {
    draw(ctx, ob, phase) {
        const cx = ob.x + ob.w / 2;
        const cy = ob.y;
        const accent = CONFIG.phases[Math.min(phase, CONFIG.phases.length-1)].accentColor;

        ctx.fillStyle = ob.death ? '#cc0000' : '#1a0808';
        ctx.strokeStyle = ob.death ? '#ff4444' : accent;
        ctx.lineWidth = 1.5;

        switch(ob.type) {
            case 'Debt Collector':
                // Suited figure with briefcase
                this._person(ctx, cx, cy, ob.w, ob.h, false);
                // Briefcase
                ctx.fillStyle = '#2a1515';
                ctx.fillRect(cx + ob.w*0.25, cy + ob.h*0.4, 10, 8);
                break;

            case 'Repo Man':
                // Truck silhouette
                ctx.fillRect(ob.x, cy - ob.h*0.3, ob.w*0.7, ob.h*0.6);
                ctx.fillRect(ob.x + ob.w*0.55, cy - ob.h*0.45, ob.w*0.45, ob.h*0.75);
                // Wheels
                ctx.fillStyle = accent + '60';
                ctx.beginPath();
                ctx.arc(ob.x + ob.w*0.2, cy + ob.h*0.35, 5, 0, Math.PI*2);
                ctx.arc(ob.x + ob.w*0.75, cy + ob.h*0.35, 5, 0, Math.PI*2);
                ctx.fill();
                break;

            case 'IRS Agent':
                // Black sedan
                ctx.beginPath();
                ctx.moveTo(ob.x, cy + ob.h*0.2);
                ctx.lineTo(ob.x + ob.w*0.15, cy - ob.h*0.25);
                ctx.lineTo(ob.x + ob.w*0.4, cy - ob.h*0.35);
                ctx.lineTo(ob.x + ob.w*0.7, cy - ob.h*0.35);
                ctx.lineTo(ob.x + ob.w*0.9, cy - ob.h*0.1);
                ctx.lineTo(ob.x + ob.w, cy + ob.h*0.2);
                ctx.closePath();
                ctx.fill(); ctx.stroke();
                // Wheels
                ctx.fillStyle = accent + '50';
                ctx.beginPath();
                ctx.arc(ob.x + ob.w*0.22, cy + ob.h*0.3, 4, 0, Math.PI*2);
                ctx.arc(ob.x + ob.w*0.78, cy + ob.h*0.3, 4, 0, Math.PI*2);
                ctx.fill();
                break;

            case 'Banker':
                // Fat cat with top hat
                this._person(ctx, cx, cy, ob.w*0.9, ob.h*0.8, true);
                // Top hat
                ctx.fillRect(cx - 7, cy - ob.h*0.55, 14, 5);
                ctx.fillRect(cx - 5, cy - ob.h*0.55 - 12, 10, 13);
                break;

            case 'Subpoena':
                // Flying paper
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(Math.sin(Date.now()*0.008) * 0.2);
                ctx.fillStyle = '#ddd';
                ctx.fillRect(-ob.w/2, -ob.h/2, ob.w, ob.h);
                ctx.fillStyle = '#aa3333';
                ctx.fillRect(-ob.w/2 + 3, -ob.h/2 + 4, ob.w - 6, 2);
                ctx.fillRect(-ob.w/2 + 3, -ob.h/2 + 9, ob.w - 10, 2);
                ctx.fillRect(-ob.w/2 + 3, -ob.h/2 + 14, ob.w - 8, 2);
                ctx.restore();
                break;

            case 'Tax Bill':
                // Red envelope
                ctx.fillStyle = '#882222';
                ctx.fillRect(ob.x, cy - ob.h*0.4, ob.w, ob.h*0.8);
                ctx.fillStyle = '#cc3333';
                ctx.beginPath();
                ctx.moveTo(ob.x, cy - ob.h*0.4);
                ctx.lineTo(ob.x + ob.w/2, cy);
                ctx.lineTo(ob.x + ob.w, cy - ob.h*0.4);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#ff5555';
                ctx.strokeRect(ob.x, cy - ob.h*0.4, ob.w, ob.h*0.8);
                break;

            case 'Foreclosure':
                // Yard sign
                ctx.fillStyle = '#553322';
                ctx.fillRect(cx - 2, cy - ob.h*0.1, 4, ob.h*0.55);
                ctx.fillStyle = '#882222';
                ctx.fillRect(ob.x, cy - ob.h*0.45, ob.w, ob.h*0.4);
                ctx.font = 'bold 7px "Courier New"';
                ctx.fillStyle = '#fff';
                ctx.textAlign = 'center';
                ctx.fillText('CLOSED', cx, cy - ob.h*0.28);
                break;

            case 'Rate Hike Wall':
                // Brick wall with % symbol
                ctx.fillStyle = '#442222';
                ctx.fillRect(ob.x, cy - ob.h*0.45, ob.w, ob.h*0.9);
                // Bricks pattern
                ctx.strokeStyle = '#66333350';
                ctx.lineWidth = 0.5;
                for (let by = cy - ob.h*0.45; by < cy + ob.h*0.45; by += 8) {
                    const off = (Math.floor((by - cy) / 8) % 2) * 10;
                    for (let bx = ob.x + off; bx < ob.x + ob.w; bx += 20) {
                        ctx.strokeRect(bx, by, 18, 7);
                    }
                }
                // % symbol
                ctx.font = 'bold 20px "Courier New"';
                ctx.fillStyle = '#ff4444';
                ctx.textAlign = 'center';
                ctx.fillText('%', cx, cy + 7);
                // Warning glow
                ctx.shadowColor = '#ff0000';
                ctx.shadowBlur = 10;
                ctx.strokeStyle = '#ff3333';
                ctx.lineWidth = 2;
                ctx.strokeRect(ob.x, cy - ob.h*0.45, ob.w, ob.h*0.9);
                ctx.shadowBlur = 0;
                break;

            case 'The Fed':
                // Massive dark figure
                ctx.fillStyle = '#080008';
                // Body — spans both lanes
                const fedTop = CONFIG.lanes.top - 40;
                const fedBot = CONFIG.lanes.bottom + 40;
                ctx.fillRect(ob.x, fedTop, ob.w, fedBot - fedTop);
                // Eye
                ctx.fillStyle = '#ff000088';
                ctx.beginPath();
                ctx.arc(ob.x + ob.w/2, (fedTop + fedBot)/2 - 20, 8, 0, Math.PI*2);
                ctx.fill();
                // Safe gap indicator
                const gapY = ob.safeLane === 0 ? CONFIG.lanes.top : CONFIG.lanes.bottom;
                ctx.fillStyle = '#33ff8830';
                ctx.fillRect(ob.x + 10, gapY - 24, ob.w - 20, 48);
                // Ominous glow
                ctx.shadowColor = '#880088';
                ctx.shadowBlur = 20;
                ctx.strokeStyle = '#660066';
                ctx.lineWidth = 2;
                ctx.strokeRect(ob.x, fedTop, ob.w, fedBot - fedTop);
                ctx.shadowBlur = 0;
                break;

            default:
                ctx.fillRect(ob.x, cy - ob.h/2, ob.w, ob.h);
        }
    },

    _person(ctx, cx, cy, w, h, fat) {
        const bw = fat ? w * 0.55 : w * 0.35;
        // Head
        ctx.beginPath();
        ctx.arc(cx, cy - h * 0.35, w * 0.2, 0, Math.PI * 2);
        ctx.fill();
        // Body
        ctx.fillRect(cx - bw / 2, cy - h * 0.2, bw, h * 0.45);
        // Legs
        ctx.fillRect(cx - bw / 2, cy + h * 0.2, bw * 0.35, h * 0.25);
        ctx.fillRect(cx + bw * 0.1, cy + h * 0.2, bw * 0.35, h * 0.25);
    }
};

// =============================================================================
// COLLECTIBLE RENDERER
// =============================================================================

const CollectibleRenderer = {
    draw(ctx, c, ticks) {
        const cx = c.x + c.w / 2;
        const cy = c.y;
        const bob = Math.sin(ticks * 0.08 + c.x) * 3;

        switch (c.ctype) {
            case 'token':
                // $DEBT diamond
                ctx.fillStyle = '#ff3333';
                ctx.shadowColor = '#ff3333';
                ctx.shadowBlur = 6;
                ctx.beginPath();
                ctx.moveTo(cx, cy - 10 + bob);
                ctx.lineTo(cx + 8, cy + bob);
                ctx.lineTo(cx, cy + 10 + bob);
                ctx.lineTo(cx - 8, cy + bob);
                ctx.closePath();
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.font = 'bold 7px "Courier New"';
                ctx.fillStyle = '#fff';
                ctx.textAlign = 'center';
                ctx.fillText('$', cx, cy + 3 + bob);
                break;

            case 'goldCoin':
                ctx.fillStyle = '#ffcc00';
                ctx.shadowColor = '#ffcc00';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.arc(cx, cy + bob, 9, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.font = 'bold 9px "Courier New"';
                ctx.fillStyle = '#886600';
                ctx.textAlign = 'center';
                ctx.fillText('$', cx, cy + 4 + bob);
                break;

            case 'extraLife':
                ctx.fillStyle = '#ff4477';
                ctx.shadowColor = '#ff4477';
                ctx.shadowBlur = 8;
                ctx.font = '18px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('❤️', cx, cy + 6 + bob);
                ctx.shadowBlur = 0;
                break;

            case 'offGrid':
                ctx.fillStyle = CONFIG.powerUps.offGrid.color;
                ctx.shadowColor = CONFIG.powerUps.offGrid.color;
                ctx.shadowBlur = 8;
                this._shield(ctx, cx, cy + bob, 10);
                ctx.shadowBlur = 0;
                break;

            case 'burnNotice':
                ctx.fillStyle = CONFIG.powerUps.burnNotice.color;
                ctx.shadowColor = CONFIG.powerUps.burnNotice.color;
                ctx.shadowBlur = 8;
                this._flame(ctx, cx, cy + bob, 10);
                ctx.shadowBlur = 0;
                break;

            case 'insiderInfo':
                ctx.fillStyle = CONFIG.powerUps.insiderInfo.color;
                ctx.shadowColor = CONFIG.powerUps.insiderInfo.color;
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.arc(cx, cy + bob, 9, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.font = 'bold 10px "Courier New"';
                ctx.fillStyle = '#fff';
                ctx.textAlign = 'center';
                ctx.fillText('⏱', cx, cy + 4 + bob);
                break;
        }
    },

    _shield(ctx, cx, cy, s) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s, cy - s * 0.4);
        ctx.lineTo(cx + s * 0.7, cy + s);
        ctx.lineTo(cx, cy + s * 0.7);
        ctx.lineTo(cx - s * 0.7, cy + s);
        ctx.lineTo(cx - s, cy - s * 0.4);
        ctx.closePath();
        ctx.fill();
    },

    _flame(ctx, cx, cy, s) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.quadraticCurveTo(cx + s, cy - s * 0.3, cx + s * 0.5, cy + s * 0.5);
        ctx.quadraticCurveTo(cx, cy + s * 0.2, cx, cy + s);
        ctx.quadraticCurveTo(cx, cy + s * 0.2, cx - s * 0.5, cy + s * 0.5);
        ctx.quadraticCurveTo(cx - s, cy - s * 0.3, cx, cy - s);
        ctx.closePath();
        ctx.fill();
    }
};

// =============================================================================
// MAIN GAME
// =============================================================================

const Game = {
    canvas: null, ctx: null,
    particles: new Particles(CONFIG.particles.max),

    state: {
        running: false, paused: false,
        gameTime: 0, ticks: 0,
        score: 0, displayScore: 0,
        distance: 0,
        lives: 3,
        phase: 0,
        speed: CONFIG.speed.base,
        tokenCount: 0,
        tokensInCombo: 0,
        tokenMultiplier: 1,
        totalTokens: 0,
        obstaclesDodged: 0,
        closestCall: Infinity,
        closestCallMs: 999,
        invincTimer: 0,
        storedPowerUp: null,
        offGridTimer: 0,
        insiderInfoTimer: 0,
        slowPenaltyTimer: 0,
        nearMissSlowMo: 0,
        timeScale: 1,
        stepTimer: 0,
        headlineDisplay: 0,
        headlineText: '',
        phaseTransition: 0,
        nextLifeScore: CONFIG.collectibles.extraLifeInterval,
        fedWarning: 0,
        fedActive: false,
        helicopterTimer: 0,
    },

    player: { lane: 1, y: CONFIG.lanes.bottom, targetY: CONFIG.lanes.bottom, animFrame: 0 },
    obstacles: [],
    collectibles: [],
    floatingTexts: [],
    spawnTimer: 1.5,
    collectSpawnTimer: 0.5,

    shake: { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 },
    flashAlpha: 0, flashColor: '#ff0000',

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
        Background.init();
        Background.rebuild(0);

        document.getElementById('startBtn')?.addEventListener('click', () => this.start());
        document.getElementById('restartBtn')?.addEventListener('click', () => this.restart());
        document.getElementById('pauseBtn')?.addEventListener('click', () => this.togglePause());
        document.getElementById('pauseBtnMobile')?.addEventListener('click', () => this.togglePause());

        window.addEventListener('resize', () => this._resizeDisplay());
        this._resizeDisplay();

        this._lastTime = 0;
        this._accumulator = 0;
        requestAnimationFrame((t) => this._loop(t));
    },

    _resizeDisplay() {
        const vw = window.innerWidth, vh = window.innerHeight;
        const ratio = CONFIG.canvas.width / CONFIG.canvas.height;
        if (vw <= 768) {
            const maxW = vw - 8, maxH = vh * 0.56;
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
            lives: CONFIG.lives.start, phase: 0,
            speed: CONFIG.speed.base,
            tokenCount: 0, tokensInCombo: 0, tokenMultiplier: 1,
            totalTokens: 0, obstaclesDodged: 0,
            closestCall: Infinity, closestCallMs: 999,
            invincTimer: 0, storedPowerUp: null,
            offGridTimer: 0, insiderInfoTimer: 0,
            slowPenaltyTimer: 0, nearMissSlowMo: 0, timeScale: 1,
            stepTimer: 0, headlineDisplay: 0, headlineText: '',
            phaseTransition: 0,
            nextLifeScore: CONFIG.collectibles.extraLifeInterval,
            fedWarning: 0, fedActive: false, helicopterTimer: 0
        });

        this.player = { lane: 1, y: CONFIG.lanes.bottom, targetY: CONFIG.lanes.bottom, animFrame: 0 };
        this.obstacles = [];
        this.collectibles = [];
        this.floatingTexts = [];
        this.spawnTimer = 1.5;
        this.collectSpawnTimer = 0.5;
        this.particles.clear();
        this.shake = { timer: 0, duration: 0, intensity: 0, x: 0, y: 0 };
        this.flashAlpha = 0;

        Background.rebuild(0);
        Input.flush();
    },

    restart() {
        document.getElementById('gameOverScreen').classList.remove('active');
        this.start();
    },

    togglePause() {
        if (!this.state.running) return;
        this.state.paused = !this.state.paused;
        const text = this.state.paused ? '▶ RESUME' : '⏸ PAUSE';
        document.getElementById('pauseBtn').textContent = text;
        document.getElementById('pauseBtnMobile').textContent = text;
    },

    endGame() {
        this.state.running = false;
        document.getElementById('pauseBtn').style.display = 'none';
        Audio.play('gameOver');
        this.flashAlpha = 0.5; this.flashColor = '#ff0000';

        if (this.state.score > (this.state.highScore || 0)) {
            this.state.highScore = this.state.score;
            localStorage.setItem('debtRunnerHighScore', this.state.highScore);
            document.getElementById('highScoreNotice').textContent = '🏆 NEW HIGH SCORE! 🏆';
            document.getElementById('highScoreNotice').classList.add('active');
        } else {
            document.getElementById('highScoreNotice').classList.remove('active');
        }

        const s = this.state;
        document.getElementById('finalScore').textContent = s.score.toLocaleString();
        document.getElementById('finalPhase').textContent = CONFIG.phases[Math.min(s.phase, CONFIG.phases.length-1)].name;
        document.getElementById('finalDistance').textContent = Math.floor(s.distance / 800);
        document.getElementById('finalTokens').textContent = s.totalTokens;
        document.getElementById('finalDodged').textContent = s.obstaclesDodged;
        document.getElementById('finalClosest').textContent = s.closestCallMs < 999 ? s.closestCallMs + 'ms' : '—';

        setTimeout(() => {
            document.getElementById('gameOverScreen').classList.add('active');
            setupScoreSubmissionUI(s.score);
        }, 700);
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
            const STEP = 1/60;
            while (this._accumulator >= STEP) {
                this._update();
                this._accumulator -= STEP;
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
        const s = this.state;
        const DT = 1/60;

        // Time scaling (slow-mo effects)
        let effectiveTimeScale = 1;
        if (s.insiderInfoTimer > 0) effectiveTimeScale = 0.5;
        if (s.nearMissSlowMo > 0) effectiveTimeScale = 0.6;
        if (s.slowPenaltyTimer > 0) effectiveTimeScale = 0.65;
        s.timeScale = effectiveTimeScale;
        const eDT = DT * effectiveTimeScale;

        s.gameTime += eDT;

        // Process input
        const input = Input.flush();
        if (input.sw !== -1 && input.sw !== this.player.lane) {
            this.player.lane = input.sw;
            this.player.targetY = input.sw === 0 ? CONFIG.lanes.top : CONFIG.lanes.bottom;
            Audio.play('switch');
        }
        if (input.pu && s.storedPowerUp) {
            this._activatePowerUp();
        }

        // Player Y lerp
        const lerpSpeed = 1 / CONFIG.lanes.switchTime;
        const diff = this.player.targetY - this.player.y;
        if (Math.abs(diff) > 1) {
            this.player.y += diff * Math.min(1, lerpSpeed * DT);
        } else {
            this.player.y = this.player.targetY;
        }

        // Speed
        const phaseBoost = CONFIG.speed.phaseBoosts[Math.min(s.phase, CONFIG.speed.phaseBoosts.length-1)];
        const scoreBoost = Math.floor(s.score / 100) * CONFIG.speed.accelPer100;
        s.speed = Math.min(CONFIG.speed.max, CONFIG.speed.base + phaseBoost + scoreBoost);

        // Distance / score
        s.distance += s.speed * eDT;
        const distScore = Math.floor(s.distance / CONFIG.scoring.distancePer);
        if (distScore > s.score - s.tokenCount * CONFIG.scoring.tokenBase) {
            // Only add distance-based score delta
        }
        // Simpler: accumulate distance points separately
        s.score = Math.max(s.score, distScore + s.tokenCount);

        // Running animation
        s.stepTimer -= eDT;
        if (s.stepTimer <= 0) {
            this.player.animFrame = (this.player.animFrame + 1) % 3;
            const interval = Math.max(0.08, 0.25 - s.speed * 0.0003);
            s.stepTimer = interval;
            if (s.ticks % 3 === 0) Audio.play('step', Math.min(1, s.speed / 400));
        }

        // Spawn obstacles
        this._spawnObstacles(eDT);
        this._spawnCollectibles(eDT);

        // Update obstacles
        this._updateObstacles(eDT);
        this._updateCollectibles(eDT);

        // Timers
        s.invincTimer = Math.max(0, s.invincTimer - DT);
        s.offGridTimer = Math.max(0, s.offGridTimer - DT);
        s.insiderInfoTimer = Math.max(0, s.insiderInfoTimer - DT);
        s.slowPenaltyTimer = Math.max(0, s.slowPenaltyTimer - DT);
        s.nearMissSlowMo = Math.max(0, s.nearMissSlowMo - DT);
        s.headlineDisplay = Math.max(0, s.headlineDisplay - DT);
        s.phaseTransition = Math.max(0, s.phaseTransition - DT);
        if (s.fedWarning > 0) s.fedWarning -= DT;

        // Shake
        if (this.shake.timer > 0) {
            this.shake.timer -= DT;
            const p = this.shake.timer / this.shake.duration;
            const ci = this.shake.intensity * p;
            this.shake.x = (Math.random()-0.5)*ci*2;
            this.shake.y = (Math.random()-0.5)*ci*2;
        } else { this.shake.x = 0; this.shake.y = 0; }

        // Display score
        if (s.displayScore < s.score) {
            s.displayScore += Math.ceil((s.score - s.displayScore) * 0.12);
        }

        // Floating texts
        for (let i = this.floatingTexts.length-1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y -= 1.2; ft.life -= DT * 1.5;
            if (ft.life <= 0) this.floatingTexts.splice(i, 1);
        }

        // Phase check
        this._checkPhase();

        // Background
        Background.update(s.speed * effectiveTimeScale);
        if (CONFIG.phases[Math.min(s.phase, CONFIG.phases.length-1)].rain) {
            Background.updateRain();
        }
    },

    // --- Obstacles ---
    _spawnObstacles(dt) {
        const s = this.state;
        this.spawnTimer -= dt;
        if (this.spawnTimer > 0) return;

        const phaseIdx = Math.min(s.phase, CONFIG.phases.length-1);
        const interval = Math.max(CONFIG.obstacles.minInterval,
            CONFIG.obstacles.baseInterval - s.phase * 0.2 - s.speed * 0.001);
        this.spawnTimer = interval * (0.8 + Math.random() * 0.4);

        // Filter available obstacle types by phase
        const available = CONFIG.obstacles.types.filter(t => phaseIdx >= t.phase);
        if (available.length === 0) return;

        // Weighted random
        const totalWeight = available.reduce((sum, t) => sum + t.weight, 0);
        let roll = Math.random() * totalWeight;
        let chosen = available[0];
        for (const t of available) {
            roll -= t.weight;
            if (roll <= 0) { chosen = t; break; }
        }

        // Determine lane
        let lane;
        if (chosen.lanes === 2) {
            lane = Math.random() < 0.5 ? 0 : 1;
        } else {
            lane = chosen.lanes;
        }

        const laneY = lane === 0 ? CONFIG.lanes.top : CONFIG.lanes.bottom;

        this.obstacles.push({
            type: chosen.name,
            x: CONFIG.canvas.width + 20,
            y: laneY,
            w: chosen.w,
            h: chosen.h,
            lane,
            death: chosen.death || false,
            slow: chosen.slow || false,
            passed: false,
            nearMissed: false
        });

        // Occasional "The Fed" at higher phases
        if (phaseIdx >= CONFIG.theFed.firstPhase && Math.random() < 0.04 && !s.fedActive) {
            s.fedWarning = CONFIG.theFed.warningTime;
            s.fedActive = true;
            Audio.play('fedWarning');
            // Schedule Fed spawn
            setTimeout(() => {
                if (!s.running) return;
                const safeLane = Math.random() < 0.5 ? 0 : 1;
                this.obstacles.push({
                    type: 'The Fed',
                    x: CONFIG.canvas.width + 20,
                    y: CONFIG.canvas.height / 2,
                    w: CONFIG.theFed.width,
                    h: CONFIG.canvas.height,
                    lane: -1, // special — both
                    death: false,
                    safeLane,
                    passed: false,
                    nearMissed: false
                });
                setTimeout(() => { s.fedActive = false; }, 3000);
            }, CONFIG.theFed.warningTime * 1000);
        }
    },

    _updateObstacles(dt) {
        const s = this.state;
        const pX = CONFIG.player.x;
        const pW = CONFIG.player.width;
        const pShrink = CONFIG.player.hitboxShrink;
        const pY = this.player.y;
        const pH = CONFIG.player.height;

        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const ob = this.obstacles[i];
            ob.x -= s.speed * dt;

            // Off screen
            if (ob.x + ob.w < -20) {
                if (!ob.passed) {
                    s.obstaclesDodged++;
                    ob.passed = true;
                }
                this.obstacles.splice(i, 1);
                continue;
            }

            // Collision check
            if (ob.passed) continue;

            const isInvincible = s.offGridTimer > 0 || s.invincTimer > 0;

            // The Fed — special collision
            if (ob.type === 'The Fed') {
                if (ob.x < pX + pW && ob.x + ob.w > pX) {
                    // Player is inside The Fed's zone
                    if (this.player.lane !== ob.safeLane && !isInvincible) {
                        this._onHit(i, true);
                        continue;
                    }
                }
                if (ob.x + ob.w < pX && !ob.passed) {
                    ob.passed = true;
                    s.obstaclesDodged++;
                }
                continue;
            }

            // Normal collision — only if same lane
            const sameLane = ob.lane === this.player.lane;
            if (!sameLane) {
                // Track near miss for other-lane obstacles too? No — only same-lane near misses count
                if (ob.x + ob.w < pX && !ob.passed) {
                    ob.passed = true;
                    s.obstaclesDodged++;
                }
                continue;
            }

            // AABB collision
            const hit = (
                pX + pShrink < ob.x + ob.w &&
                pX + pW - pShrink > ob.x &&
                pY - pH/2 + pShrink < ob.y + ob.h/2 &&
                pY + pH/2 - pShrink > ob.y - ob.h/2
            );

            if (hit && !isInvincible) {
                if (ob.slow) {
                    s.slowPenaltyTimer = 2.0;
                    ob.passed = true;
                    this.floatingTexts.push({ x: ob.x, y: ob.y - 30, text: 'SLOWED!', color: '#ffaa33', life: 0.8 });
                    continue;
                }
                this._onHit(i, ob.death);
                continue;
            }

            if (hit && isInvincible && s.offGridTimer > 0) {
                // Phase through with particles
                this.particles.emit(ob.x + ob.w/2, ob.y, 5, {
                    color: '#33ff88', speed: 80, life: 0.3, size: 3
                });
                this.obstacles.splice(i, 1);
                s.obstaclesDodged++;
                continue;
            }

            // Near miss detection
            if (!ob.nearMissed && ob.x + ob.w < pX + pShrink && ob.x + ob.w > pX - CONFIG.nearMiss.margin) {
                // Just passed the player — check closest approach
                const dx = Math.max(0, ob.x - (pX + pW - pShrink));
                const closest = Math.abs(dx);
                if (closest <= CONFIG.nearMiss.margin) {
                    ob.nearMissed = true;
                    ob.passed = true;
                    s.obstaclesDodged++;

                    // Calculate ms equivalent
                    const msEquiv = Math.max(1, Math.round(closest / s.speed * 1000));
                    if (msEquiv < s.closestCallMs) {
                        s.closestCallMs = msEquiv;
                        s.closestCall = closest;
                    }

                    const bonus = CONFIG.scoring.nearMissBonus * s.tokenMultiplier;
                    s.score += bonus;
                    s.nearMissSlowMo = CONFIG.nearMiss.slowMoDuration;
                    Audio.play('nearMiss');

                    this.floatingTexts.push({
                        x: pX + pW, y: pY - 30,
                        text: 'NEAR MISS! +' + bonus, color: '#ffdd44', life: 1
                    });
                    this.particles.emit(pX + pW, pY, 10, {
                        color: '#ffdd44', speed: 150, life: 0.4, size: 3,
                        angle: Math.PI, spread: Math.PI * 0.5
                    });
                }
            }

            if (!ob.passed && ob.x + ob.w < pX - CONFIG.nearMiss.margin) {
                ob.passed = true;
                s.obstaclesDodged++;
            }
        }
    },

    _onHit(obIndex, instantDeath) {
        const s = this.state;
        this.obstacles.splice(obIndex, 1);

        if (instantDeath) {
            s.lives = 0;
            Audio.play('death');
        } else {
            s.lives--;
            Audio.play('hit');
        }

        s.invincTimer = CONFIG.player.invincTime;
        s.tokensInCombo = 0;
        this._updateMultiplier();

        this.shake.intensity = CONFIG.shake.hitIntensity;
        this.shake.duration = CONFIG.shake.hitDuration;
        this.shake.timer = CONFIG.shake.hitDuration;
        this.flashAlpha = 0.3;
        this.flashColor = instantDeath ? '#ffffff' : '#ff0000';

        this.particles.emit(CONFIG.player.x + CONFIG.player.width/2, this.player.y, 20, {
            color: '#ff3333', speed: 180, life: 0.5, size: 4
        });

        if (s.lives <= 0) {
            setTimeout(() => this.endGame(), 500);
        }
    },

    // --- Collectibles ---
    _spawnCollectibles(dt) {
        const s = this.state;
        this.collectSpawnTimer -= dt;
        if (this.collectSpawnTimer > 0) return;

        this.collectSpawnTimer = CONFIG.collectibles.tokenInterval * (0.8 + Math.random() * 0.4);
        const lane = Math.random() < 0.5 ? 0 : 1;
        const laneY = lane === 0 ? CONFIG.lanes.top : CONFIG.lanes.bottom;

        // Determine type
        let ctype = 'token';
        const roll = Math.random();
        if (roll < CONFIG.collectibles.powerUpChance) {
            const powerUps = ['offGrid', 'burnNotice', 'insiderInfo'];
            ctype = powerUps[Math.floor(Math.random() * powerUps.length)];
        } else if (roll < CONFIG.collectibles.powerUpChance + CONFIG.collectibles.goldCoinChance) {
            ctype = 'goldCoin';
        }

        // Extra life at score milestones
        if (s.score >= s.nextLifeScore && s.lives < CONFIG.lives.max) {
            ctype = 'extraLife';
            s.nextLifeScore += CONFIG.collectibles.extraLifeInterval;
        }

        this.collectibles.push({
            x: CONFIG.canvas.width + 10,
            y: laneY,
            w: 20, h: 20,
            lane, ctype
        });
    },

    _updateCollectibles(dt) {
        const s = this.state;
        const pX = CONFIG.player.x;
        const pW = CONFIG.player.width;
        const pY = this.player.y;

        for (let i = this.collectibles.length - 1; i >= 0; i--) {
            const c = this.collectibles[i];
            c.x -= s.speed * dt * s.timeScale;

            if (c.x + c.w < -20) {
                this.collectibles.splice(i, 1);
                if (c.ctype === 'token') s.tokensInCombo = 0; // Missed a token, break combo
                continue;
            }

            // Collection — same lane, overlap
            if (c.lane !== this.player.lane) continue;
            if (pX + pW > c.x && pX < c.x + c.w && Math.abs(pY - c.y) < 30) {
                this.collectibles.splice(i, 1);
                this._onCollect(c);
            }
        }
    },

    _onCollect(c) {
        const s = this.state;

        switch (c.ctype) {
            case 'token':
                const pts = CONFIG.scoring.tokenBase * s.tokenMultiplier;
                s.score += pts;
                s.tokenCount += CONFIG.scoring.tokenBase;
                s.totalTokens++;
                s.tokensInCombo++;
                Audio.play('token', s.tokensInCombo);

                // Combo check
                if (s.tokensInCombo >= CONFIG.scoring.comboLength) {
                    const comboBonus = CONFIG.scoring.comboBonus * s.tokenMultiplier;
                    s.score += comboBonus;
                    s.tokensInCombo = 0;
                    Audio.play('combo');
                    this.floatingTexts.push({
                        x: c.x, y: c.y - 25, text: 'COMBO! +' + comboBonus, color: '#ffcc00', life: 1
                    });
                    this.particles.emit(c.x, c.y, 15, {
                        color: '#ffcc00', speed: 140, life: 0.5, size: 3
                    });
                }

                this._updateMultiplier();
                this.particles.emit(c.x, c.y, 5, { color: '#ff3333', speed: 80, life: 0.3, size: 2 });
                break;

            case 'goldCoin':
                s.score += CONFIG.scoring.goldCoin * s.tokenMultiplier;
                Audio.play('goldCoin');
                this.floatingTexts.push({
                    x: c.x, y: c.y - 25, text: '+' + (CONFIG.scoring.goldCoin * s.tokenMultiplier), color: '#ffcc00', life: 0.8
                });
                this.particles.emit(c.x, c.y, 10, { color: '#ffcc00', speed: 120, life: 0.4, size: 3 });
                break;

            case 'extraLife':
                if (s.lives < CONFIG.lives.max) {
                    s.lives++;
                    Audio.play('powerUp');
                    this.floatingTexts.push({
                        x: c.x, y: c.y - 25, text: '+1 LIFE', color: '#ff4477', life: 1
                    });
                }
                break;

            case 'offGrid':
            case 'burnNotice':
            case 'insiderInfo':
                s.storedPowerUp = c.ctype;
                Audio.play('powerUp');
                this.floatingTexts.push({
                    x: c.x, y: c.y - 25,
                    text: CONFIG.powerUps[c.ctype].name + ' STORED',
                    color: CONFIG.powerUps[c.ctype].color, life: 1
                });
                break;
        }
    },

    _activatePowerUp() {
        const s = this.state;
        const pu = s.storedPowerUp;
        if (!pu) return;
        s.storedPowerUp = null;

        Audio.play('usePowerUp');
        switch(pu) {
            case 'offGrid':
                s.offGridTimer = CONFIG.powerUps.offGrid.duration;
                this.flashAlpha = 0.15; this.flashColor = '#33ff88';
                break;
            case 'burnNotice':
                Audio.play('burnNotice');
                // Clear all obstacles
                for (const ob of this.obstacles) {
                    this.particles.emit(ob.x + ob.w/2, ob.y, 8, {
                        color: '#ff8833', speed: 150, life: 0.4, size: 4
                    });
                }
                this.obstacles = [];
                this.flashAlpha = 0.2; this.flashColor = '#ff8833';
                break;
            case 'insiderInfo':
                s.insiderInfoTimer = CONFIG.powerUps.insiderInfo.duration;
                this.flashAlpha = 0.1; this.flashColor = '#3388ff';
                break;
        }
    },

    _updateMultiplier() {
        const s = this.state;
        let mult = 1;
        for (const t of CONFIG.scoring.multiplierTiers) {
            if (s.totalTokens >= t.min) mult = t.mult;
        }
        s.tokenMultiplier = mult;
    },

    // --- Phase ---
    _checkPhase() {
        const s = this.state;
        const phases = CONFIG.phases;
        let newPhase = 0;
        for (let i = phases.length - 1; i >= 0; i--) {
            if (s.score >= phases[i].score) { newPhase = i; break; }
        }
        if (newPhase > s.phase) {
            s.phase = newPhase;
            s.phaseTransition = 0.5;
            const p = phases[Math.min(newPhase, phases.length-1)];
            s.headlineText = p.headline || HEADLINES[Math.floor(Math.random() * HEADLINES.length)];
            s.headlineDisplay = 2.5;
            Audio.play('phaseUp');
            Background.rebuild(newPhase);
            this.particles.emit(CONFIG.canvas.width/2, CONFIG.canvas.height/2, 30, {
                color: p.accentColor, speed: 200, life: 0.8, size: 4
            });
        }
    },

    // ==========================================================================
    // RENDER
    // ==========================================================================

    _render() {
        const ctx = this.ctx;
        const W = CONFIG.canvas.width, H = CONFIG.canvas.height;
        const s = this.state;
        const phaseIdx = Math.min(s.phase, CONFIG.phases.length - 1);
        const phase = CONFIG.phases[phaseIdx];

        // Background
        Background.draw(ctx, phase.rain);

        ctx.save();
        ctx.translate(this.shake.x, this.shake.y);

        // Obstacles
        for (const ob of this.obstacles) {
            ObstacleRenderer.draw(ctx, ob, phaseIdx);
        }

        // Collectibles
        for (const c of this.collectibles) {
            CollectibleRenderer.draw(ctx, c, s.ticks);
        }

        // Player
        this._drawPlayer(ctx);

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

        // HUD
        this._drawHUD(ctx);

        // Screen flash
        if (this.flashAlpha > 0) {
            ctx.fillStyle = this.flashColor;
            ctx.globalAlpha = this.flashAlpha;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            this.flashAlpha *= 0.87;
            if (this.flashAlpha < 0.005) this.flashAlpha = 0;
        }

        // Phase transition flash
        if (s.phaseTransition > 0) {
            ctx.fillStyle = phase.accentColor;
            ctx.globalAlpha = s.phaseTransition * 0.3;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
        }

        // Fed warning
        if (s.fedWarning > 0) {
            const pulse = Math.sin(s.fedWarning * 12) * 0.5 + 0.5;
            ctx.fillStyle = `rgba(100, 0, 150, ${0.05 + pulse * 0.08})`;
            ctx.fillRect(0, 0, W, H);
            ctx.font = 'bold 28px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = `rgba(150, 0, 200, ${0.5 + pulse * 0.4})`;
            ctx.fillText('⚠ THE FED APPROACHES ⚠', W/2, H/2);
        }

        // Headline display
        if (s.headlineDisplay > 0) {
            const alpha = Math.min(1, s.headlineDisplay);
            ctx.globalAlpha = alpha;
            ctx.font = 'bold 22px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = phase.accentColor;
            ctx.fillText(s.headlineText, W/2, H * 0.15);
            ctx.font = 'bold 14px "Inter", sans-serif';
            ctx.fillStyle = '#ffffff88';
            ctx.fillText('— ' + phase.name + ' —', W/2, H * 0.15 + 28);
            ctx.globalAlpha = 1;
        }

        // Off Grid visual
        if (s.offGridTimer > 0) {
            ctx.strokeStyle = `rgba(51, 255, 136, ${0.15 + Math.sin(s.ticks*0.15)*0.1})`;
            ctx.lineWidth = 3;
            ctx.strokeRect(4, 4, W - 8, H - 8);
        }

        // Insider Info visual
        if (s.insiderInfoTimer > 0) {
            ctx.strokeStyle = `rgba(51, 136, 255, ${0.12 + Math.sin(s.ticks*0.12)*0.08})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(6, 6, W - 12, H - 12);
        }

        // Danger vignette
        if (s.lives === 1 && s.running) {
            const pulse = Math.sin(s.ticks * 0.06) * 0.5 + 0.5;
            ctx.fillStyle = `rgba(255, 0, 0, ${0.04 + pulse * 0.06})`;
            ctx.fillRect(0, 0, W, H);
        }

        // Pause
        if (s.paused && s.running) {
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(0, 0, W, H);
            ctx.font = 'bold 44px "Inter", sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff';
            ctx.fillText('PAUSED', W/2, H/2 - 16);
            ctx.font = '16px "Inter", sans-serif';
            ctx.fillStyle = '#aaa';
            ctx.fillText('Press P or tap to resume', W/2, H/2 + 20);
        }
    },

    // --- Draw Player ---
    _drawPlayer(ctx) {
        const p = this.player;
        const s = this.state;
        const x = CONFIG.player.x;
        const y = p.y;
        const w = CONFIG.player.width;
        const h = CONFIG.player.height;

        // Blinking during invincibility
        if (s.invincTimer > 0 && Math.floor(s.ticks / 4) % 2 === 0) return;

        // Off Grid glow
        if (s.offGridTimer > 0) {
            ctx.shadowColor = '#33ff88';
            ctx.shadowBlur = 15;
        }

        // Body color
        const phase = CONFIG.phases[Math.min(s.phase, CONFIG.phases.length-1)];
        ctx.fillStyle = '#1a1a2a';

        // Legs (animated)
        const legOffset = [0, -4, 4][p.animFrame];
        ctx.fillRect(x + 6, y + h*0.3 + legOffset, 5, h*0.2);
        ctx.fillRect(x + w - 11, y + h*0.3 - legOffset, 5, h*0.2);

        // Body
        ctx.fillRect(x + 4, y - h*0.2, w - 8, h*0.5);

        // Hoodie
        ctx.beginPath();
        ctx.arc(x + w/2, y - h*0.25, w*0.4, Math.PI, 0);
        ctx.lineTo(x + w/2 + w*0.35, y - h*0.05);
        ctx.lineTo(x + w/2 - w*0.35, y - h*0.05);
        ctx.closePath();
        ctx.fill();

        // Edge glow
        ctx.strokeStyle = phase.accentColor + '60';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + w/2, y - h*0.25, w*0.4, Math.PI, 0);
        ctx.lineTo(x + w/2 + w*0.35, y - h*0.05);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + w/2 - w*0.35, y - h*0.05);
        ctx.arc(x + w/2, y - h*0.25, w*0.4, Math.PI, Math.PI);
        ctx.stroke();

        // Face (hidden in shadow — just two dots)
        ctx.fillStyle = phase.accentColor + '80';
        ctx.fillRect(x + w*0.33, y - h*0.2, 2, 2);
        ctx.fillRect(x + w*0.6, y - h*0.2, 2, 2);

        ctx.shadowBlur = 0;
    },

    // --- HUD ---
    _drawHUD(ctx) {
        const W = CONFIG.canvas.width, H = CONFIG.canvas.height;
        const s = this.state;

        // Top bar
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, 28);

        ctx.font = 'bold 13px "Inter", sans-serif';
        ctx.textBaseline = 'middle';

        // Score
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff';
        ctx.fillText('SCORE: ' + s.displayScore.toLocaleString(), 10, 14);

        // Lives
        ctx.textAlign = 'center';
        ctx.font = '12px sans-serif';
        ctx.fillText('❤️'.repeat(s.lives) || '💀', W * 0.38, 14);

        // Multiplier
        if (s.tokenMultiplier > 1) {
            ctx.font = 'bold 13px "Inter", sans-serif';
            ctx.fillStyle = '#ffcc00';
            ctx.textAlign = 'center';
            ctx.fillText('×' + s.tokenMultiplier, W * 0.55, 14);
        }

        // Phase name
        ctx.font = 'bold 11px "Inter", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = CONFIG.phases[Math.min(s.phase, CONFIG.phases.length-1)].accentColor;
        ctx.fillText(CONFIG.phases[Math.min(s.phase, CONFIG.phases.length-1)].name, W - 10, 14);

        // Power-up slot
        if (s.storedPowerUp) {
            const pu = CONFIG.powerUps[s.storedPowerUp];
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(W - 100, H - 30, 95, 25);
            ctx.strokeStyle = pu.color + '80';
            ctx.lineWidth = 1;
            ctx.strokeRect(W - 100, H - 30, 95, 25);
            ctx.font = 'bold 10px "Inter", sans-serif';
            ctx.fillStyle = pu.color;
            ctx.textAlign = 'center';
            ctx.fillText('[SPACE] ' + pu.name, W - 52, H - 17);
        }

        // Speed indicator (subtle)
        ctx.font = '9px "Courier New", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff30';
        ctx.fillText(Math.round(s.speed) + ' km/h', 10, H - 8);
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
        container.innerHTML = `<div class="score-gate-message"><p style="color:#888;font-size:0.95rem;margin-bottom:10px;">🔒 Connect a wallet to submit scores</p><button class="game-btn" onclick="document.getElementById('wallet-connect-btn')?.click()" style="padding:10px 20px;font-size:0.9rem;">Connect Wallet</button></div>`;
        return;
    }

    try {
        const supabaseClient = window.getSupabaseClient();
        const { data: profile } = await supabaseClient.from('profiles').select('id, username').eq('wallet_address', walletAddress).single();
        if (!profile) {
            container.innerHTML = `<div class="score-gate-message"><p style="color:#888;font-size:0.95rem;margin-bottom:10px;">📝 Create a profile to submit scores</p><button class="game-btn" onclick="window.location.href='profile.html?user='+localStorage.getItem('walletAddress')" style="padding:10px 20px;font-size:0.9rem;">Create Profile</button></div>`;
            return;
        }
        const balance = await window.fetchTokenBalance();
        if (balance < GATING_CONFIG.GAME_SCORE_SUBMIT_MIN) {
            container.innerHTML = `<div class="score-gate-message"><p style="color:#ff5555;font-size:0.95rem;">⚠️ Requires ${GATING_CONFIG.GAME_SCORE_SUBMIT_MIN.toLocaleString()} $DEBT</p><p style="color:#666;font-size:0.85rem;">Balance: ${balance.toLocaleString()} $DEBT</p></div>`;
            return;
        }
        container.innerHTML = `<div class="score-submit-form"><button class="game-btn submit-score-btn" id="submitScoreBtn">📊 Submit Score</button><p class="submit-status" id="submitStatus"></p></div>`;
        const btn = document.getElementById('submitScoreBtn');
        const status = document.getElementById('submitStatus');
        btn.onclick = async () => {
            btn.disabled = true; btn.textContent = 'Submitting...'; status.textContent = '';
            try {
                const success = await window.submitScore('debt-runner', finalScore);
                if (success) { status.textContent = '✅ Score submitted!'; status.className = 'submit-status success'; btn.textContent = '✅ Submitted'; }
                else { status.textContent = '❌ Failed'; status.className = 'submit-status error'; btn.disabled = false; btn.textContent = '📊 Try Again'; }
            } catch(e) { console.error(e); status.textContent = '❌ Error'; status.className = 'submit-status error'; btn.disabled = false; btn.textContent = '📊 Try Again'; }
        };
    } catch(e) {
        console.error(e);
        container.innerHTML = `<p style="color:#888;font-size:0.9rem;">Error loading submission</p>`;
    }
}

// =============================================================================
// BOOT
// =============================================================================

document.addEventListener('DOMContentLoaded', () => Game.init());
