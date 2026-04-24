/* =============================================================================
   SHARED SCRIPTS - Matrix effect animation for background canvases
   ============================================================================= */

/**
 * Matrix Effect Configuration
 */
const MATRIX_CONFIG = {
    primary: {
        canvasId: 'matrix-bg',
        charColor: '#ff5555',
        overlayColor: 'rgba(18, 18, 18, 0.05)',
        charSet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
        fontSize: 14,
        fps: 20,
        resetChance: 0.975
    },
    secondary: {
        canvasId: 'matrix-rain',
        charColor: '#999999',
        overlayColor: 'rgba(0, 0, 0, 0.05)',
        charSet: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        fontSize: 14,
        fps: 20,
        resetChance: 0.975
    }
};

/**
 * MatrixEffect Class - Handles the Matrix-style animation on a canvas
 */
class MatrixEffect {
    constructor(config) {
        this.canvas = document.getElementById(config.canvasId);
        if (!this.canvas) {
            console.warn(`Canvas with ID "${config.canvasId}" not found`);
            return;
        }

        this.ctx = this.canvas.getContext('2d');
        if (!this.ctx) {
            console.error(`Could not get 2D context for canvas "${config.canvasId}"`);
            return;
        }

        this.charColor = config.charColor;
        this.overlayColor = config.overlayColor;
        this.charSet = config.charSet;
        this.fontSize = config.fontSize;
        this.fps = config.fps;
        this.resetChance = config.resetChance;
        
        this.interval = 1000 / this.fps;
        this.lastTime = 0;
        this.animationId = null;
        this.columns = 0;
        this.drops = [];

        this.init();
    }

    /**
     * Initialize the canvas and start animation
     */
    init() {
        this.resizeCanvas();
        this.bindEvents();
        this.start();
    }

    /**
     * Resize canvas to fit window and recalculate columns
     */
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.columns = Math.ceil(this.canvas.width / this.fontSize);
        this.drops = Array(this.columns)
            .fill(0)
            .map(() => Math.random() * (this.canvas.height / this.fontSize));
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        this.resizeHandler = () => this.resizeCanvas();
        window.addEventListener('resize', this.resizeHandler);
    }

    /**
     * Draw a single frame of the animation
     */
    draw() {
        // Apply fading overlay
        this.ctx.fillStyle = this.overlayColor;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw characters
        this.ctx.fillStyle = this.charColor;
        this.ctx.font = `${this.fontSize}px monospace`;

        for (let i = 0; i < this.drops.length; i++) {
            const char = this.charSet.charAt(
                Math.floor(Math.random() * this.charSet.length)
            );
            const x = i * this.fontSize;
            const y = this.drops[i] * this.fontSize;

            this.ctx.fillText(char, x, y);

            // Reset drop to top if it reaches bottom
            if (y > this.canvas.height && Math.random() > this.resetChance) {
                this.drops[i] = 0;
            }

            this.drops[i]++;
        }
    }

    /**
     * Animation loop with FPS limiting
     */
    animate(timestamp) {
        const deltaTime = timestamp - this.lastTime;

        if (deltaTime > this.interval) {
            this.lastTime = timestamp - (deltaTime % this.interval);
            this.draw();
        }

        this.animationId = requestAnimationFrame((ts) => this.animate(ts));
    }

    /**
     * Start the animation
     */
    start() {
        if (!this.animationId) {
            this.animationId = requestAnimationFrame((ts) => this.animate(ts));
        }
    }

    /**
     * Stop the animation
     */
    stop() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    /**
     * Cleanup and destroy the effect
     */
    destroy() {
        this.stop();
        window.removeEventListener('resize', this.resizeHandler);
    }
}

/**
 * Initialize matrix effects when DOM is ready
 */
document.addEventListener('DOMContentLoaded', () => {
    // Create primary matrix effect
    const primaryEffect = new MatrixEffect(MATRIX_CONFIG.primary);
    
    // Create secondary matrix effect
    const secondaryEffect = new MatrixEffect(MATRIX_CONFIG.secondary);

    // Store references globally for potential cleanup
    window.matrixEffects = {
        primary: primaryEffect,
        secondary: secondaryEffect
    };

    // Pause animations when tab is hidden (saves battery)
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            Object.values(window.matrixEffects).forEach(effect => effect?.stop());
        } else {
            Object.values(window.matrixEffects).forEach(effect => effect?.start());
        }
    });

    // Optional: Cleanup on page unload (for SPAs)
    window.addEventListener('beforeunload', () => {
        if (window.matrixEffects) {
            window.matrixEffects.primary?.destroy();
            window.matrixEffects.secondary?.destroy();
        }
    });
});

/* =============================================================================
   FEATURE TOGGLES - Hide elements based on feature-config.js settings
   ============================================================================= */

// Hide forums and games links if features are disabled
document.addEventListener('DOMContentLoaded', () => {
    if (typeof FEATURES !== 'undefined') {
        // Hide forums links if feature is disabled
        if (!FEATURES.forums) {
            const forumsMobile = document.getElementById('forums-link-mobile');
            const forumsDesktop = document.getElementById('forums-link-desktop');
            if (forumsMobile) forumsMobile.style.display = 'none';
            if (forumsDesktop) forumsDesktop.style.display = 'none';
        }
        
        // Hide games links if feature is disabled
        if (!FEATURES.games) {
            const gamesMobile = document.getElementById('games-link-mobile');
            const gamesDesktop = document.getElementById('games-link-desktop');
            if (gamesMobile) gamesMobile.style.display = 'none';
            if (gamesDesktop) gamesDesktop.style.display = 'none';
        }
    }
});

/* =============================================================================
   MOBILE NAVIGATION - Shared hamburger menu functions
   ============================================================================= */

/**
 * Toggles mobile hamburger menu open/closed
 */
window.toggleMenu = function() {
    const menu = document.getElementById('mobileMenu');
    const hamburger = document.querySelector('.hamburger');
    
    if (!menu || !hamburger) {
        console.warn('Mobile menu elements not found');
        return;
    }
    
    const isOpen = menu.style.display === 'block';
    
    menu.style.display = isOpen ? 'none' : 'block';
    hamburger.classList.toggle('active', !isOpen);
    hamburger.setAttribute('aria-expanded', !isOpen);
};

/**
 * Closes mobile hamburger menu
 */
window.closeMenu = function() {
    const menu = document.getElementById('mobileMenu');
    const hamburger = document.querySelector('.hamburger');
    
    if (!menu || !hamburger) {
        console.warn('Mobile menu elements not found');
        return;
    }
    
    menu.style.display = 'none';
    hamburger.classList.remove('active');
    hamburger.setAttribute('aria-expanded', 'false');
};

/* =============================================================================
   WALLET INITIALIZATION - Shared wallet manager setup
   ============================================================================= */

/**
 * Initializes wallet manager if available
 * Call this at the start of DOMContentLoaded in each page
 */
async function initWallet() {
    if (typeof initializeWalletManager !== 'undefined') {
        await initializeWalletManager();
    } else {
        console.error('Wallet manager not loaded');
    }
}

// Make it globally available
window.initWallet = initWallet;

/* =============================================================================
   HTML UTILITIES - Shared helper functions
   ============================================================================= */

/**
 * Escapes HTML special characters to prevent XSS attacks
 * @param {string} str - String to escape
 * @returns {string} Escaped string safe for HTML insertion
 */
function escapeHTML(str) {
    if (!str) return '';

    const escapeMap = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return str.replace(/[&<>"']/g, char => escapeMap[char]);
}

// Make it globally available
window.escapeHTML = escapeHTML;

/* =============================================================================
   CHECK-IN SYSTEM (used on home, community, forums, profile, games hub)
   The banner HTML must be present on the page for these to do anything.
   Coordination is event-driven: wallet-manager.js fires walletConnected
   and walletDisconnected events, and the listeners below show/hide the
   banner accordingly.
   ============================================================================= */

/**
 * Calculates points earned based on current streak day
 * Base: 1 | Weekly landmarks: 3 | Monthly landmarks: 5 | 90-day perfect: 10
 */
function calculateCheckInPoints(streakDay) {
    if (streakDay === 90) return 10;
    if (streakDay > 0 && streakDay % 30 === 0) return 5;
    if (streakDay > 0 && streakDay % 7  === 0) return 3;
    return 1;
}

/**
 * Looks up the currently active season.
 * Returns the season id, or null if no season is active.
 */
async function getActiveSeasonId(supabaseClient) {
    const { data, error } = await supabaseClient
        .from('seasons')
        .select('id')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();
    if (error || !data) return null;
    return data.id;
}

/**
 * Handles the daily check-in process
 */
async function handleCheckIn() {
    if (!FEATURES.checkIn) return;

    const supabaseClient = window.getSupabaseClient();
    const walletAddress = window.getWalletAddress();
    const profile = window.getUserProfile();

    if (!supabaseClient || !walletAddress || !profile) {
        alert('Please connect your wallet and create a profile to check in.');
        return;
    }

    try {
        const button = document.getElementById('checkin-btn');
        if (button) {
            button.disabled = true;
            button.textContent = 'Checking in...';
        }

        const seasonId = await getActiveSeasonId(supabaseClient);
        if (!seasonId) {
            alert('No active season right now. Check back soon.');
            if (button) { button.disabled = false; button.textContent = '✅ Check In'; }
            return;
        }

        const { data: lastCheckIn } = await supabaseClient
            .from('check_ins')
            .select('*')
            .eq('wallet_address', walletAddress)
            .order('checked_in_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        const now = new Date();

        if (lastCheckIn) {
            const lastDate = new Date(lastCheckIn.checked_in_at);
            const hoursSince = (now - lastDate) / (1000 * 60 * 60);

            if (hoursSince < 24) {
                const nextCheckin = new Date(lastDate.getTime() + 24 * 60 * 60 * 1000);
                const hoursLeft = Math.ceil((nextCheckin - now) / (1000 * 60 * 60));
                alert(`Already checked in today. Next check-in available in ${hoursLeft} hour${hoursLeft !== 1 ? 's' : ''}.`);
                updateCheckInButton(lastCheckIn);
                return;
            }
        }

        let newStreak = 1;
        if (lastCheckIn) {
            const lastDate = new Date(lastCheckIn.checked_in_at);
            const hoursSince = (now - lastDate) / (1000 * 60 * 60);
            if (hoursSince < 48) {
                newStreak = (lastCheckIn.streak_count || 0) + 1;
            }
        }

        const pointsEarned = calculateCheckInPoints(newStreak);
        const xpEarned = (typeof PROGRESSION_CONFIG !== 'undefined')
            ? (PROGRESSION_CONFIG.xp.dailyBonus || 10)
            : 10;

        await supabaseClient
            .from('check_ins')
            .insert({
                wallet_address: walletAddress,
                streak_count: newStreak,
                points_earned: pointsEarned,
                season_id: seasonId
            });

        await supabaseClient
            .from('season_points')
            .insert({
                wallet_address: walletAddress,
                season_id: seasonId,
                points: pointsEarned,
                point_type: 'activity',
                source: 'checkin'
            });

        const newXpTotal = (profile.lifetime_xp || 0) + xpEarned;
        await supabaseClient
            .from('profiles')
            .update({ lifetime_xp: newXpTotal })
            .eq('wallet_address', walletAddress);

        const isMilestone = newStreak === 7 || newStreak % 30 === 0 || newStreak === 90;
        const message = isMilestone
            ? `🔥 Day ${newStreak} streak! +${pointsEarned} points, +${xpEarned} XP earned.`
            : `✅ Checked in! Day ${newStreak} streak — +${pointsEarned} point${pointsEarned !== 1 ? 's' : ''}, +${xpEarned} XP.`;

        alert(message);
        updateCheckInButton({ streak_count: newStreak, checked_in_at: now.toISOString() });

    } catch (error) {
        console.error('Check-in error:', error);
        alert('Something went wrong. Please try again.');
        const button = document.getElementById('checkin-btn');
        if (button) {
            button.disabled = false;
            button.textContent = '✅ Check In';
        }
    }
}

/**
 * Updates the check-in button state based on last check-in
 */
function updateCheckInButton(lastCheckIn) {
    const button = document.getElementById('checkin-btn');
    const streakEl = document.getElementById('checkin-streak');
    if (!button) return;

    if (!lastCheckIn) {
        button.disabled = false;
        button.textContent = '✅ Check In';
        if (streakEl) streakEl.textContent = 'No streak yet — check in to start!';
        return;
    }

    const now = new Date();
    const lastDate = new Date(lastCheckIn.checked_in_at);
    const hoursSince = (now - lastDate) / (1000 * 60 * 60);
    const streak = lastCheckIn.streak_count || 0;

    const isMobile = window.innerWidth <= 768;
    if (hoursSince < 24) {
        button.disabled = true;
        button.textContent = isMobile ? '✅ Checked In' : '✅ Checked In Today';
        button.style.opacity = '0.6';
    } else {
        button.disabled = false;
        button.textContent = '✅ Check In';
        button.style.opacity = '1';
    }

    if (streakEl) {
        streakEl.textContent = `🔥 Current streak: ${streak} day${streak !== 1 ? 's' : ''}`;
    }
}

/**
 * Loads check-in status for the connected wallet
 */
async function loadCheckInStatus() {
    if (!FEATURES.checkIn) return;

    const supabaseClient = window.getSupabaseClient();
    const walletAddress = window.getWalletAddress();

    if (!supabaseClient || !walletAddress) return;

    try {
        const { data: lastCheckIn } = await supabaseClient
            .from('check_ins')
            .select('*')
            .eq('wallet_address', walletAddress)
            .order('checked_in_at', { ascending: false })
            .limit(1)
            .single();

        updateCheckInButton(lastCheckIn);
    } catch (error) {
        // No check-ins yet
        updateCheckInButton(null);
    }
}

// Make handleCheckIn callable from the banner button's onclick attribute
window.handleCheckIn = handleCheckIn;
window.loadCheckInStatus = loadCheckInStatus;

/**
 * Show banner + load status when wallet connects (fresh or restored).
 * If the page doesn't have the banner HTML, this silently does nothing.
 */
window.addEventListener('walletConnected', () => {
    if (typeof FEATURES === 'undefined' || !FEATURES.checkIn) return;
    const profile = window.getUserProfile && window.getUserProfile();
    if (!profile) return;
    const checkInSection = document.getElementById('checkin-section');
    if (checkInSection) {
        checkInSection.style.display = 'block';
        loadCheckInStatus();
    }
});

/**
 * Hide banner when wallet disconnects.
 */
window.addEventListener('walletDisconnected', () => {
    const checkInSection = document.getElementById('checkin-section');
    if (checkInSection) checkInSection.style.display = 'none';
});
