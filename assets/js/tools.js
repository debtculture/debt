/* =============================================================================
   TOOLS PAGE LOGIC - FINAL VERSION (2 Tools)
   ============================================================================= */

// =================================================================================
// --- CONFIGURATION ---
// =================================================================================

const TOKEN_MINT = '9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump';
const TRADABLE_SUPPLY = 940000000;
const FALLBACK_MCAP = '$100K';

// =================================================================================
// --- INITIALIZATION ---
// =================================================================================

document.addEventListener('DOMContentLoaded', async () => {
    // Initialize wallet manager
    await initWallet();

    // Fetch live market cap then generate initial tweet
    await fetchLiveMcap();
    generateTweet();
});

// =================================================================================
// --- LIVE MARKET CAP FETCH ---
// =================================================================================

let liveMcapLabel = FALLBACK_MCAP;

/**
 * Fetches current market cap from DexScreener and stores a
 * rounded, human-friendly label (e.g. "~$60K") in liveMcapLabel.
 * Falls back silently to FALLBACK_MCAP if anything goes wrong.
 */
async function fetchLiveMcap() {
    try {
        const response = await fetch(
            'https://api.dexscreener.com/latest/dex/tokens/' + TOKEN_MINT
        );
        if (!response.ok) throw new Error('DexScreener fetch failed');

        const data = await response.json();
        if (!data.pairs || data.pairs.length === 0) throw new Error('No pairs found');

        const rawMcap = parseFloat(data.pairs[0].fdv) || 0;
        if (rawMcap > 0) {
            liveMcapLabel = '~' + friendlyMcap(rawMcap);
        }
    } catch (err) {
        // Silent fallback — liveMcapLabel stays as FALLBACK_MCAP
        console.warn('Market cap fetch failed, using fallback:', err.message);
    }
}

/**
 * Converts a raw number to a rounded friendly label.
 * e.g. 58400 → "$58K", 1200000 → "$1.2M"
 * @param {number} num
 * @returns {string}
 */
function friendlyMcap(num) {
    if (num >= 1_000_000_000) return `$${Math.round(num / 1_000_000_000)}B`;
    if (num >= 1_000_000)     return `$${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000)         return `$${Math.round(num / 1_000)}K`;
    return `$${Math.round(num)}`;
}

/**
 * Calculates how many months old the token is from launch date
 * Returns a friendly string like "20 months" or "2 years"
 */
function tokenAge() {
    const launch = new Date('2024-07-21');
    const now = new Date();
    const months = (now.getFullYear() - launch.getFullYear()) * 12 
                 + (now.getMonth() - launch.getMonth());
    if (months >= 24) {
        const years = (months / 12).toFixed(1);
        return `${years} years`;
    }
    return `${months} months`;
}

// =================================================================================
// --- TWEET GENERATOR ---
// =================================================================================

/**
 * Returns the full tweet array with the live mcap label injected.
 * Called at generation time so the label is always fresh.
 */
function getTweets() {
    const mc = liveMcapLabel;
    return [
        `Don't fade $DEBT. Doxxed Dev, LP Burned, 16+ months old. A real community at a ${mc} mcap. The floor is concrete, the narrative is undefeated. You're still early.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Tired of rugs? @DebtCulture's $DEBT is the answer.\n✅ Doxxed Founder\n✅ LP Burned\n✅ 16+ Months Strong\nA safe floor at ${mc} mcap is a gift.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The system is a lie. @DebtCulture is the truth. $DEBT isn't just a memecoin; it's a movement. "Don't Ever Believe Them." An easy bet on #Solana.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Looking for a real community that's been building for over a year? Check out @DebtCulture. $DEBT is the play. Doxxed dev, burned LP, ${mc} mcap. As safe as it gets.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The alpha is simple: $DEBT.\n16 months old. Doxxed leader. Burned LP. ${mc} mc.\n@DebtCulture is the real deal.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Why are people still sleeping on @DebtCulture? $DEBT has been here for 16 months, has a doxxed dev, and burned LP. The risk/reward at ${mc} mcap is insane.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Don't get fooled by fakes. The original $DEBT rebellion is @DebtCulture. 16+ months of building, doxxed founder, and a community that never quit. This is the one.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `This might be the last time you see @DebtCulture's $DEBT under ${mc} market cap. A 16-month-old project with this foundation won't stay this low forever.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The @DebtCulture community is one of the strongest on #Solana. Fully doxxed dev, locked treasury, and a 16-month track record. $DEBT is programmed to win.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Alpha: $DEBT\nWhy: Doxxed dev, burned LP, 16mo history, cult community, ${mc} mc.\nThe real rebellion is at @DebtCulture.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Stop gambling on 1-hour old coins. Invest in a real community with @DebtCulture and $DEBT. 16+ months strong, doxxed dev, burned LP, only ${mc} mcap. This is the ground floor.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `$DEBT by @DebtCulture has survived every market condition for 16 months. That's not luck, that's a foundation. Doxxed, safe, undervalued at ${mc}.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The narrative is unmatched: "Don't Ever Believe Them." $DEBT isn't just a token, it's a rebellion against the debt-based system. Join @DebtCulture.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `When $DEBT hit $340K mcap with ZERO marketing, I knew this was special. Now at ${mc} with a stronger foundation? Easy decision.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `66M+ tokens burned. 150M locked in treasury. Doxxed founder. 16 months of building. $DEBT by @DebtCulture is the safest play on Solana right now.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `You want a 100x? Start with a project that won't rug. $DEBT checks every box: doxxed, burned LP, renounced, 16mo track record. Still only ${mc} mcap.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The War Room on Telegram is where real $DEBT holders coordinate. No paper hands, just conviction. Join @DebtCulture and see what we're building.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Don't Ever Believe Them. The central banks lied. The politicians lied. $DEBT is the truth. 16 months of rebellion on #Solana.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `If you're looking for the next 50-100x, you need three things: safety, narrative, and low mcap. $DEBT has all three. @DebtCulture is the play.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The founder of @DebtCulture is doxxed and has been building for 16+ months. That's not a dev, that's a leader. $DEBT is different.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Renounced contract. 0% tax. LP burned forever. Treasury locked until 2026. This is what real tokenomics looks like. $DEBT by @DebtCulture.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Every day $DEBT survives is proof of concept. 16 months in crypto is a lifetime. The community is diamond-handed. @DebtCulture is inevitable.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The copycats keep trying to steal the $DEBT name, but there's only one original: @DebtCulture. 16 months of receipts. Don't get fooled.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `At ${mc} mcap, $DEBT is criminally undervalued. The website alone is worth more than that. This won't last. @DebtCulture.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Bull market survivors are rare. $DEBT has been through it all for 16 months. Doxxed, safe, undervalued. The smart money is accumulating.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `You don't need another rug. You need $DEBT. Fully doxxed founder, burned LP, locked treasury, 16+ month track record. @DebtCulture is the way.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The rebellion against the debt system isn't just a narrative, it's a movement. $DEBT by @DebtCulture has been building this for over a year.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `$DEBT hit $340K with zero marketing. Imagine what happens when the world finds out. Still only ${mc} mcap. @DebtCulture.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `Looking for a low-risk, high-reward play? $DEBT checks all the safety boxes and sits at ${mc}. This is the definition of asymmetric upside.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`,
        `The floor is concrete. The narrative is undefeated. The community is diamond-handed. $DEBT by @DebtCulture is the safest bet in crypto.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`
    ];
}

let currentTweet = '';

function generateTweet() {
    const tweets = getTweets();
    const randomIndex = Math.floor(Math.random() * tweets.length);
    currentTweet = tweets[randomIndex];
    document.getElementById('tweet-display').textContent = currentTweet;
}

function copyTweet() {
    if (!currentTweet) {
        alert('Generate a tweet first!');
        return;
    }

    navigator.clipboard.writeText(currentTweet)
        .then(() => {
            const copyBtn = document.querySelector('.tool-btn.secondary');
            const originalText = copyBtn.textContent;
            copyBtn.textContent = 'Copied!';
            copyBtn.style.background = 'rgba(85, 255, 85, 0.2)';
            copyBtn.style.borderColor = '#55ff55';
            copyBtn.style.color = '#55ff55';

            setTimeout(() => {
                copyBtn.textContent = originalText;
                copyBtn.style.background = '';
                copyBtn.style.borderColor = '';
                copyBtn.style.color = '';
            }, 2000);
        })
        .catch(err => {
            console.error('Failed to copy tweet:', err);
            alert('Failed to copy. Please select and copy manually.');
        });
}

function tweetThis() {
    if (!currentTweet) {
        generateTweet();
    }
    const encoded = encodeURIComponent(currentTweet);
    window.open(`https://twitter.com/intent/tweet?text=${encoded}`, '_blank');
}

// =================================================================================
// --- MARKET CAP CALCULATOR ---
// =================================================================================

async function importBalance() {
    const tokenInput = document.getElementById('token-amount');
    const importBtn = document.querySelector('.import-balance-btn');
    const fullText = importBtn.querySelector('.import-btn-text-full');
    const shortText = importBtn.querySelector('.import-btn-text-short');

    // Check if wallet is connected
    const walletAddress = localStorage.getItem('walletAddress');
    if (!walletAddress) {
        const walletBtn = document.getElementById('wallet-connect-btn');
        if (walletBtn) walletBtn.click();
        return;
    }

    const originalFullText = fullText ? fullText.textContent : 'Import My Balance';
    const originalShortText = shortText ? shortText.textContent : 'Import';

    if (fullText) fullText.textContent = 'Fetching...';
    if (shortText) shortText.textContent = '...';
    importBtn.disabled = true;

    try {
        const balance = await window.fetchTokenBalance();
        tokenInput.value = balance;

        if (fullText) fullText.textContent = '✓ Imported';
        if (shortText) shortText.textContent = '✓';

        setTimeout(() => {
            if (fullText) fullText.textContent = originalFullText;
            if (shortText) shortText.textContent = originalShortText;
            importBtn.disabled = false;
        }, 2000);
    } catch (error) {
        console.error('Error importing balance:', error);
        if (fullText) fullText.textContent = 'Error';
        if (shortText) shortText.textContent = 'Error';

        setTimeout(() => {
            if (fullText) fullText.textContent = originalFullText;
            if (shortText) shortText.textContent = originalShortText;
            importBtn.disabled = false;
        }, 2000);
    }
}

function calculateValue() {
    const tokenAmount = parseFloat(document.getElementById('token-amount').value);
    const marketCap = parseFloat(document.getElementById('market-cap').value);
    const resultDiv = document.getElementById('calc-result');

    if (!tokenAmount || tokenAmount <= 0) {
        resultDiv.textContent = 'Please enter a valid token amount';
        resultDiv.className = 'calc-result error';
        return;
    }

    if (!marketCap || marketCap <= 0) {
        resultDiv.textContent = 'Please enter a valid market cap';
        resultDiv.className = 'calc-result error';
        return;
    }

    const usdValue = (tokenAmount / TRADABLE_SUPPLY) * marketCap;
    const formatted = usdValue.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    resultDiv.textContent = formatted;
    resultDiv.className = 'calc-result success';
}

function calculatePreset(marketCap) {
    const tokenAmount = parseFloat(document.getElementById('token-amount').value);
    const resultDiv = document.getElementById('calc-result');

    if (!tokenAmount || tokenAmount <= 0) {
        resultDiv.textContent = 'Please enter a token amount first';
        resultDiv.className = 'calc-result error';
        return;
    }

    const usdValue = (tokenAmount / TRADABLE_SUPPLY) * marketCap;
    const mcapFormatted = formatMarketCap(marketCap);
    const valueFormatted = usdValue.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    resultDiv.textContent = `At ${mcapFormatted}: ${valueFormatted}`;
    resultDiv.className = 'calc-result success';
}

function formatMarketCap(mcap) {
    if (mcap >= 1_000_000_000) return `$${(mcap / 1_000_000_000).toFixed(1)}B`;
    if (mcap >= 1_000_000)     return `$${(mcap / 1_000_000).toFixed(0)}M`;
    if (mcap >= 1_000)         return `$${(mcap / 1_000).toFixed(0)}K`;
    return `$${mcap}`;
}

window.importBalance = importBalance;
