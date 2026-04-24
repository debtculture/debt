/* =============================================================================
   INDEX PAGE LOGIC
   Version: 3.0 - Fixed API Integration & Correct Circulating Supply Calculation
   ============================================================================= */

// =================================================================================
// --- CHECK-IN SYSTEM ---
// =================================================================================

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
 * Loads check-in status on page load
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

// Export for use
window.handleCheckIn = handleCheckIn;

// =================================================================================
// --- INITIALIZATION ---
// =================================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();
    await loadCheckInStatus();

    // Show check-in section only for connected users with profiles
    if (FEATURES.checkIn) {
        const profile = window.getUserProfile();
        const walletAddress = window.getWalletAddress();
        if (profile && walletAddress) {
            const checkInSection = document.getElementById('checkin-section');
            if (checkInSection) checkInSection.style.display = 'block';
        }
    }

    // Existing initialization code
    fetchTokenomicsData();
    
    // Initialize copy address keyboard support
    const contractAddress = document.querySelector('.contract-address');
    if (contractAddress) {
        contractAddress.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                copyAddress();
            }
        });
    }
});

// =================================================================================
// --- CONSTANTS ---
// =================================================================================

const LOCKED_TOKENS = 200363613.139407;

// =================================================================================
// --- TOKENOMICS DATA FETCHING ---
// =================================================================================

/**
 * Fetches tokenomics data - tries primary API first, falls back to DexScreener
 */
async function fetchTokenomicsData() {
    try {
        showTokenomicsLoading();
        
        // Try primary API first
        console.log('Attempting to fetch from /api/token-data...');
        try {
            const response = await fetch('/api/token-data?type=tokenomics');
            if (response.ok) {
                const data = await response.json();
                console.log('Primary API succeeded:', data);
                await processTokenomicsFromAPI(data);
                return; // Success, exit function
            }
        } catch (apiError) {
            console.log('Primary API failed, using DexScreener fallback:', apiError);
        }
        
        // Fallback to DexScreener public API
        await fetchFromDexScreener();
        
    } catch (error) {
        console.error('All tokenomics fetch attempts failed:', error);
        showTokenomicsError(error.message);
    }
}

/**
 * Process data from primary API
 * Updated to match new API response structure: { supply, decimals, uiAmount }
 */
async function processTokenomicsFromAPI(data) {
    // Validate API response structure
    if (!data || typeof data.uiAmount === 'undefined') {
        throw new Error('Invalid data structure from API - missing uiAmount');
    }
    
    // Get current supply directly from API (already in human-readable format)
    const currentSupply = data.uiAmount;
    
    // Calculate true circulating supply (current supply - locked tokens ONLY)
    // LP tokens are NOT subtracted as they are technically in circulation
    const circulatingSupply = currentSupply - LOCKED_TOKENS;
    const circulatingPercentage = (circulatingSupply / currentSupply) * 100;
    
    // Fetch DexScreener data for market cap and volume
    const dexData = await fetchDexData();
    const marketCap = dexData.marketCap;
    const volume24h = dexData.volume24h;
    
    updateTokenomicsUI({
        marketCap: formatLargeNumber(marketCap),
        volume24h: formatLargeNumber(volume24h),
        circulatingSupply: formatLargeNumber(circulatingSupply),
        circulatingPercentage: circulatingPercentage.toFixed(2)
    });
    
    console.log('Tokenomics loaded from API:', {
        currentSupply: formatLargeNumber(currentSupply),
        lockedTokens: formatLargeNumber(LOCKED_TOKENS),
        circulatingSupply: formatLargeNumber(circulatingSupply),
        circulatingPercentage: circulatingPercentage.toFixed(2) + '%'
    });
}

/**
 * Fetch data from DexScreener
 */
async function fetchDexData() {
    try {
        const response = await fetch('https://api.dexscreener.com/latest/dex/tokens/9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump');
        if (!response.ok) throw new Error('DexScreener API failed');
        
        const data = await response.json();
        if (!data.pairs || data.pairs.length === 0) {
            throw new Error('No pairs found');
        }
        
        const pair = data.pairs[0]; // Get first/main pair
        return {
            priceUsd: parseFloat(pair.priceUsd) || 0,
            volume24h: parseFloat(pair.volume?.h24) || 0,
            marketCap: parseFloat(pair.fdv) || 0,
            liquidityUsd: parseFloat(pair.liquidity?.usd) || 0,
            liquidityBase: parseFloat(pair.liquidity?.base) || 0
        };
    } catch (error) {
        console.error('Error fetching from DexScreener:', error);
        return { priceUsd: 0, volume24h: 0, marketCap: 0, liquidityUsd: 0, liquidityBase: 0 };
    }
}

/**
 * Fetch all data from DexScreener (fallback method)
 */
async function fetchFromDexScreener() {
    console.log('Using DexScreener as primary data source');
    
    const dexData = await fetchDexData();
    
    const marketCap = dexData.marketCap;
    const volume24h = dexData.volume24h;
    const priceUsd = dexData.priceUsd;
    
    // Fetch accurate current supply using Solana web3
    let currentSupply;
    try {
        const connection = new solanaWeb3.Connection('https://api.mainnet-beta.solana.com');
        const mint = new solanaWeb3.PublicKey('9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump');
        const supplyResponse = await connection.getTokenSupply(mint);
        currentSupply = supplyResponse.value.uiAmount;
    } catch (web3Error) {
        console.error('Web3 supply fetch failed, using Dex estimate:', web3Error);
        currentSupply = priceUsd > 0 ? marketCap / priceUsd : 1000000000;
    }
    
    // Calculate true circulating supply (current supply - locked tokens ONLY)
    // LP tokens are NOT subtracted as they are technically in circulation
    const circulatingSupply = currentSupply - LOCKED_TOKENS;
    const circulatingPercentage = (circulatingSupply / currentSupply) * 100;
    
    updateTokenomicsUI({
        marketCap: formatLargeNumber(marketCap),
        volume24h: formatLargeNumber(volume24h),
        circulatingSupply: formatLargeNumber(circulatingSupply),
        circulatingPercentage: circulatingPercentage.toFixed(2)
    });
    
    console.log('DexScreener data loaded successfully:', {
        marketCap: formatLargeNumber(marketCap),
        volume24h: formatLargeNumber(volume24h),
        price: priceUsd,
        circulatingSupply: formatLargeNumber(circulatingSupply)
    });
}

/**
 * Shows loading state in tokenomics cards
 */
function showTokenomicsLoading() {
    const loadingText = 'Loading...';
    const elements = ['market-cap', 'volume-24h', 'circulating-supply'];
    
    elements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = loadingText;
            element.style.color = '#999';
        }
    });
}

/**
 * Updates tokenomics UI elements with fetched data
 */
function updateTokenomicsUI(data) {
    const elements = {
        'market-cap': `$${data.marketCap}`,
        'volume-24h': `$${data.volume24h}`,
        'circulating-supply': `${data.circulatingSupply} (${data.circulatingPercentage}%)`
    };
    
    Object.entries(elements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
            element.style.color = '#ff5555'; // Red color for values
        }
    });
}

/**
 * Shows error state in tokenomics cards
 */
function showTokenomicsError(errorMsg) {
    console.error('Tokenomics error:', errorMsg);
    
    const errorText = 'Data unavailable';
    const elements = ['market-cap', 'volume-24h', 'circulating-supply'];
    
    elements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = errorText;
            element.style.color = '#ff5555';
        }
    });
}

/**
 * Formats large numbers with abbreviations (K, M, B)
 */
function formatLargeNumber(num) {
    if (isNaN(num) || num === null || num === undefined) {
        return '0';
    }
    
    const absNum = Math.abs(num);
    
    if (absNum >= 1000000000) {
        return (num / 1000000000).toFixed(2) + 'B';
    }
    if (absNum >= 1000000) {
        return (num / 1000000).toFixed(2) + 'M';
    }
    if (absNum >= 1000) {
        return (num / 1000).toFixed(2) + 'K';
    }
    return num.toLocaleString(undefined, { 
        minimumFractionDigits: 0, 
        maximumFractionDigits: 2 
    });
}

// =================================================================================
// --- CONTRACT ADDRESS COPY FUNCTIONALITY ---
// =================================================================================

/**
 * Copies contract address to clipboard
 */
function copyAddress() {
    const contractAddress = '9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump';
    const addressElement = document.querySelector('.contract-address');
    const addressTextFull = addressElement.querySelector('.address-text');
    const addressTextMobile = addressElement.querySelector('.address-text-mobile');
    const copyIcon = addressElement.querySelector('.copy-icon');
    
    navigator.clipboard.writeText(contractAddress)
        .then(() => {
            // Visual feedback
            addressElement.classList.add('copied');
            
            // Store original text
            const originalTextFull = addressTextFull ? addressTextFull.textContent : '';
            const originalTextMobile = addressTextMobile ? addressTextMobile.textContent : '';
            
            // Update to "Copied!"
            if (addressTextFull) addressTextFull.textContent = 'Copied!';
            if (addressTextMobile) addressTextMobile.textContent = 'Copied!';
            if (copyIcon) copyIcon.textContent = '✓';
            
            // Reset after 2 seconds
            setTimeout(() => {
                addressElement.classList.remove('copied');
                if (addressTextFull) addressTextFull.textContent = originalTextFull;
                if (addressTextMobile) addressTextMobile.textContent = originalTextMobile;
                if (copyIcon) copyIcon.textContent = '📋';
            }, 2000);
        })
        .catch(err => {
            console.error('Failed to copy address:', err);
            alert('Failed to copy address. Please copy manually: ' + contractAddress);
        });
}

// =================================================================================
// --- X SPACE COUNTDOWN SYSTEM ---
// =================================================================================

/**
 * Schedule config — times in EST (UTC-5 standard, UTC-4 daylight saving)
 * day: 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
 */
const SPACES_SCHEDULE = [
    { id: 'space-tuesday',   day: 2, hour: 13, minute: 0,  name: 'Tuesdaze Hangout',    emoji: '🌪️', duration: 120 },
    { id: 'space-wednesday', day: 3, hour: 13, minute: 0,  name: 'Wild Wednesday',       emoji: '🤪', duration: 120 },
    { id: 'space-thursday',  day: 4, hour: 19, minute: 0,  name: 'Thirsty Thursday',     emoji: '🍻', duration: 180 },
    { id: 'space-saturday',  day: 6, hour: 11, minute: 0,  name: 'Morning Mental Floss', emoji: '🧠', duration: 180 }
];

/**
 * Gets the next upcoming space and ms until it starts
 */
function getNextSpace() {
    const now = new Date();

    // Convert current time to EST
    const estOffset = getESTOffset();
    const nowEST = new Date(now.getTime() + estOffset);
    const currentDay = nowEST.getDay();
    const currentHour = nowEST.getHours();
    const currentMinute = nowEST.getMinutes();

    let soonest = null;
    let soonestMs = Infinity;

    SPACES_SCHEDULE.forEach(space => {
        // Days until this space (0 = today, 1 = tomorrow, etc.)
        let daysUntil = space.day - currentDay;
        if (daysUntil < 0) daysUntil += 7;

        // If same day, check if it's already passed (use space duration as grace period)
        if (daysUntil === 0) {
            const minutesPast = (currentHour * 60 + currentMinute) - (space.hour * 60 + space.minute);
            if (minutesPast > space.duration) daysUntil = 7; // Move to next week
        }

        const msUntil = (daysUntil * 24 * 60 * 60 * 1000)
            + ((space.hour - (daysUntil === 0 ? currentHour : 0)) * 60 * 60 * 1000)
            + ((space.minute - (daysUntil === 0 ? currentMinute : 0)) * 60 * 1000)
            - (daysUntil === 0 ? nowEST.getSeconds() * 1000 : 0);

        // Simpler: just compute absolute next occurrence
        const nextOccurrence = new Date(nowEST);
        nextOccurrence.setDate(nowEST.getDate() + daysUntil);
        nextOccurrence.setHours(space.hour, space.minute, 0, 0);

        const diff = nextOccurrence - nowEST;

        if (diff < soonestMs) {
            soonestMs = diff;
            soonest = space;
        }
    });

    return { space: soonest, msUntil: soonestMs };
}

/**
 * Returns EST offset in ms from UTC
 * Handles daylight saving time automatically
 */
function getESTOffset() {
    const now = new Date();
    // Use Intl to detect if we're in EDT (UTC-4) or EST (UTC-5)
    const estTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
    return estTime - now;
}

/**
 * Formats ms into HH:MM:SS or "X days HH:MM:SS"
 */
function formatCountdown(ms) {
    if (ms <= 0) return 'LIVE NOW';

    const totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = n => String(n).padStart(2, '0');

    if (days > 0) {
        return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Updates the banner and all schedule card countdowns
 */
function updateCountdowns() {
    const { space: nextSpace, msUntil } = getNextSpace();
    if (!nextSpace) return;

    // Update banner
    const nameEl = document.getElementById('next-space-name');
    const countdownEl = document.getElementById('next-space-countdown');
    if (nameEl) nameEl.textContent = `${nextSpace.emoji} ${nextSpace.name}`;
    if (countdownEl) {
        const { space: nextSpaceCheck } = getNextSpace();
        const nowEST = new Date(new Date().getTime() + getESTOffset());
        const currentDay = nowEST.getDay();
        const minutesPast = (nowEST.getHours() * 60 + nowEST.getMinutes()) - (nextSpace.hour * 60 + nextSpace.minute);
        const isLive = currentDay === nextSpace.day && minutesPast >= 0 && minutesPast <= nextSpace.duration;
        countdownEl.textContent = isLive ? 'LIVE NOW 🔴' : formatCountdown(msUntil);
    }

    // Update individual cards
    SPACES_SCHEDULE.forEach(space => {
        const card = document.getElementById(space.id);
        if (!card) return;

        // Remove next-up highlight from all cards
        card.classList.remove('next-up');

        // Get or create countdown element in card
        let countdownSpan = card.querySelector('.schedule-countdown');
        if (!countdownSpan) {
            countdownSpan = document.createElement('span');
            countdownSpan.className = 'schedule-countdown';
            card.appendChild(countdownSpan);
        }

        if (space.id === nextSpace.id) {
            card.classList.add('next-up');
            countdownSpan.textContent = formatCountdown(msUntil);
        } else {
            // Calculate time until this specific space
            const { msUntil: thisMs } = getTimeUntilSpace(space);
            countdownSpan.textContent = formatCountdown(thisMs);
        }
    });
}

/**
 * Gets ms until a specific space
 */
function getTimeUntilSpace(space) {
    const now = new Date();
    const estOffset = getESTOffset();
    const nowEST = new Date(now.getTime() + estOffset);
    const currentDay = nowEST.getDay();
    const currentHour = nowEST.getHours();
    const currentMinute = nowEST.getMinutes();

    let daysUntil = space.day - currentDay;
    if (daysUntil < 0) daysUntil += 7;

    if (daysUntil === 0) {
        const minutesPast = (currentHour * 60 + currentMinute) - (space.hour * 60 + space.minute);
        if (minutesPast > space.duration) daysUntil = 7;
    }

    const nextOccurrence = new Date(nowEST);
    nextOccurrence.setDate(nowEST.getDate() + daysUntil);
    nextOccurrence.setHours(space.hour, space.minute, 0, 0);

    return { msUntil: nextOccurrence - nowEST };
}

// Start the countdown on page load and tick every second
document.addEventListener('DOMContentLoaded', () => {
    updateCountdowns();
    setInterval(updateCountdowns, 1000);
});
