/* =============================================================================
   TOOLS PAGE LOGIC - FINAL VERSION (2 Tools)
   ============================================================================= */

// =================================================================================
// --- CONFIGURATION ---
// =================================================================================

const TOKEN_MINT = '9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump';
const TRADABLE_SUPPLY = 933450168; // on-chain total supply after burns (getTokenSupply, Dec 2026)
const FALLBACK_MCAP = '$100K';

// =================================================================================
// --- INITIALIZATION ---
// =================================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();
    await fetchLiveMcap();
    generateTweet();
});

// =================================================================================
// --- LIVE MARKET CAP FETCH ---
// =================================================================================

let liveMcapLabel = FALLBACK_MCAP;

async function fetchLiveMcap() {
    try {
        const response = await fetch(
            'https://api.dexscreener.com/latest/dex/tokens/' + TOKEN_MINT
        );
        if (!response.ok) throw new Error('DexScreener fetch failed');
        const data = await response.json();
        if (!data.pairs || data.pairs.length === 0) throw new Error('No pairs found');
        const rawMcap = parseFloat(data.pairs[0].fdv) || 0;
        if (rawMcap > 0) liveMcapLabel = '~' + friendlyMcap(rawMcap);
    } catch (err) {
        console.warn('Market cap fetch failed, using fallback:', err.message);
    }
}

function friendlyMcap(num) {
    if (num >= 1_000_000_000) return `$${Math.round(num / 1_000_000_000)}B`;
    if (num >= 1_000_000)     return `$${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000)         return `$${Math.round(num / 1_000)}K`;
    return `$${Math.round(num)}`;
}

/**
 * Calculates how many months old the token is from launch date (July 21, 2024).
 * Returns a friendly string like "20 months" or "2.5 years".
 */
function tokenAge() {
    const launch = new Date('2024-07-21');
    const now = new Date();
    const months = (now.getFullYear() - launch.getFullYear()) * 12
                 + (now.getMonth() - launch.getMonth());
    if (months >= 24) {
        return `${(months / 12).toFixed(1)} years`;
    }
    return `${months} months`;
}

// =================================================================================
// --- TWEET GENERATOR ---
// =================================================================================

function getTweets() {
    // Brand lines only: no price talk, no market-cap targets, no "safe" or "100x" claims.
    const age = tokenAge();

    return [
        `Don't Ever Believe Them. That includes a homepage that flatters you. @DebtCulture`,
        `A burned pool is a fact you can open. "We're different" is a mood. Check the receipts. @DebtCulture`,
        `Skepticism that only points outward is a team jersey. Don't Ever Believe Them, including us. @DebtCulture`,
        `If the receipt isn't on the chain, it isn't a receipt yet. $DEBT by @DebtCulture`,
        `A green candle is not a character reference. Don't Ever Believe Them.`,
        `Don't outsource the checking. Not to them. Not to us. @DebtCulture`,
        `The system issued you a credit score and called it a personality. We issued a red slash. @DebtCulture`,
        `They raised the debt ceiling and called it governance. Don't Ever Believe Them.`,
        `My bank calls it a credit limit. The country calls it a plan. @DebtCulture`,
        `Inflation is a magic trick where your money learns to leave. Don't Ever Believe Them.`,
        `They said trust the process. The process was a press release. @DebtCulture`,
        `The country has a clock that only goes up. We have a slash. $DEBT by @DebtCulture`,
        `Still here, ${age} after launch. The assignment didn't change: Don't Ever Believe Them. @DebtCulture`,
        `Rankin Files: Wednesdays, 3 PM ET, live on X Spaces. Bring a receipt. @DebtCulture`,
        `The files are public. Take one from the Arsenal, post it, and skip the begging caption. @DebtCulture`,
        `Solana. Launched July 21, 2024. 0% tax, renounced mint, burned LP. Check it yourself; don't take our word for it.\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump`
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
    if (!currentTweet) generateTweet();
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
    resultDiv.textContent = usdValue.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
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
    const valueFormatted = usdValue.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    resultDiv.textContent = `At ${formatMarketCap(marketCap)}: ${valueFormatted}`;
    resultDiv.className = 'calc-result success';
}

function formatMarketCap(mcap) {
    if (mcap >= 1_000_000_000) return `$${(mcap / 1_000_000_000).toFixed(1)}B`;
    if (mcap >= 1_000_000)     return `$${(mcap / 1_000_000).toFixed(0)}M`;
    if (mcap >= 1_000)         return `$${(mcap / 1_000).toFixed(0)}K`;
    return `$${mcap}`;
}

window.importBalance = importBalance;
