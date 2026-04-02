/* =============================================================================
   COMMUNITY PAGE LOGIC - Automated Badge System & Dynamic Rankings
   ============================================================================= */

// --- GLOBAL VARIABLES ---
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQteQaPjXe3IlPsj8KNtr-pY5nZO2WMSNk9jPfMGSMEdmQghWjvXiF0-7Zbi64kHza926Yyg9lhguH-/pub?output=csv';
let allData = [];
let memberStats = {};
let sortedMembers = [];
let currentCommunityIndex = 0;
let communityAutoRotateInterval;

/* =============================================================================
   INITIALIZATION
   ============================================================================= */

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();

    await fetchLeaderboardData();
    calculateMemberStats();
    sortMembersByPoints();

    generateNonFeaturedMembers();
    updateCommunityCarousel();
    resetCommunityAutoRotate();

    setupTabListeners();
    loadSeasonLeaderboard(1);
});

/* =============================================================================
   LEADERBOARD DATA FETCHING & PROCESSING
   ============================================================================= */

async function fetchLeaderboardData() {
    try {
        const response = await fetch(SHEET_URL);
        const csvText = await response.text();

        if (csvText.includes('<title>Google Sheets</title>')) {
            throw new Error('Failed to fetch data. Please ensure your Google Sheet is published to the web as a CSV.');
        }

        const rows = csvText.split('\n').slice(1);

        allData = rows.map(row => {
            const [username, event, points, date] = row.split(',').map(s => s.trim());
            return {
                username,
                event,
                points: parseInt(points, 10),
                date: new Date(date)
            };
        }).filter(row =>
            row.username &&
            !isNaN(row.points) &&
            row.date instanceof Date &&
            !isNaN(row.date)
        );

        console.log(`Fetched ${allData.length} leaderboard records`);
        return allData;
    } catch (error) {
        console.error('Error fetching leaderboard data:', error);
        document.getElementById('leaderboard-loading').textContent =
            'Error loading data. Please try again later.';
        return [];
    }
}

function calculateMemberStats() {
    memberStats = {};

    members.forEach(member => {
        const memberData = allData.filter(d => d.username === member.name);
        const totalPoints = memberData.reduce((sum, d) => sum + d.points, 0);
        const eventCount = memberData.length;

        memberStats[member.name] = {
            totalPoints,
            eventCount,
            allTimeRank: 0,
            monthlyRank: 0,
            monthlyWins: [],
            badges: []
        };
    });

    const sortedByPoints = Object.entries(memberStats)
        .sort(([, a], [, b]) => b.totalPoints - a.totalPoints);

    sortedByPoints.forEach(([name, stats], index) => {
        memberStats[name].allTimeRank = index + 1;
    });

    calculateMonthlyWinners();
    calculateCurrentMonthlyRanks();
    assignBadges();

    console.log('Member stats calculated:', memberStats);
}

function calculateMonthlyWinners() {
    const monthlyData = {};

    allData.forEach(record => {
        const monthKey = `${record.date.getFullYear()}-${record.date.getMonth()}`;
        if (!monthlyData[monthKey]) monthlyData[monthKey] = [];
        monthlyData[monthKey].push(record);
    });

    Object.entries(monthlyData).forEach(([monthKey, records]) => {
        const [year, month] = monthKey.split('-').map(Number);
        const monthName = new Date(year, month).toLocaleString('default', { month: 'long' });

        const monthlyScores = {};
        records.forEach(record => {
            monthlyScores[record.username] = (monthlyScores[record.username] || 0) + record.points;
        });

        const sorted = Object.entries(monthlyScores).sort(([, a], [, b]) => b - a);

        sorted.slice(0, 3).forEach(([username, points], index) => {
            const place = index + 1;
            if (memberStats[username]) {
                memberStats[username].monthlyWins.push({ month: monthName, year, place });
            }
        });
    });
}

function calculateCurrentMonthlyRanks() {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const currentMonthData = allData.filter(d =>
        d.date.getFullYear() === currentYear &&
        d.date.getMonth() === currentMonth
    );

    const monthlyScores = {};
    currentMonthData.forEach(record => {
        monthlyScores[record.username] = (monthlyScores[record.username] || 0) + record.points;
    });

    const sorted = Object.entries(monthlyScores).sort(([, a], [, b]) => b - a);
    sorted.forEach(([username, points], index) => {
        if (memberStats[username]) memberStats[username].monthlyRank = index + 1;
    });

    members.forEach(member => {
        if (!monthlyScores[member.name]) memberStats[member.name].monthlyRank = null;
    });
}

/* =============================================================================
   BADGE ASSIGNMENT
   ============================================================================= */

function assignBadges() {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    members.forEach(member => {
        const stats = memberStats[member.name];
        const badges = [];

        // 1. Season Badges (highest priority — shown first)
        if (member.season1Gold === true) badges.push({ type: 'season-1-gold' });
        if (member.season1Silver === true) badges.push({ type: 'season-1-silver' });
        if (member.season1Bronze === true) badges.push({ type: 'season-1-bronze' });

        // 2. Special Badges
        if (member.whaleAlert === true) badges.push({ type: 'whale-alert' });
        if (member.merchPurch === true) badges.push({ type: 'merch-purch' });

        // Diamond Hands — held for 6+ months
        if (member.holderSince && member.holderSince !== 'TBD') {
            const holderDate = new Date(member.holderSince);
            const sixMonthsAgo = new Date();
            sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
            if (holderDate <= sixMonthsAgo) badges.push({ type: 'diamond-hands' });
        }

        // 3. Milestone Badges (highest only)
        if (stats.totalPoints >= 2000) badges.push({ type: 'milestone-2000' });
        else if (stats.totalPoints >= 1000) badges.push({ type: 'milestone-1000' });
        else if (stats.totalPoints >= 500) badges.push({ type: 'milestone-500' });
        else if (stats.totalPoints >= 250) badges.push({ type: 'milestone-250' });
        else if (stats.totalPoints >= 100) badges.push({ type: 'milestone-100' });
        else if (stats.totalPoints >= 50) badges.push({ type: 'milestone-50' });

        stats.badges = badges;
        stats.hasProfile = (member.walletAddress !== 'WALLET_ADDRESS_HERE');
    });
}

/* =============================================================================
   LEVEL SYSTEM
   ============================================================================= */

// Badge base XP values
const BADGE_XP = {
    'season-1-gold': 40, 'season-2-gold': 40, 'season-3-gold': 40,
    'season-1-silver': 28, 'season-2-silver': 28, 'season-3-silver': 28,
    'season-1-bronze': 20, 'season-2-bronze': 20, 'season-3-bronze': 20,
    'whale-alert': 25,
    'diamond-hands': 18,
    'merch-purch': 8,
    'milestone-2000': 30,
    'milestone-1000': 20,
    'milestone-500': 12,
    'milestone-250': 8,
    'milestone-100': 4,
    'milestone-50': 2
};

// XP thresholds for levels 1-100
// Defined at key levels, interpolated between
const LEVEL_THRESHOLDS = [
    { level: 1,   xp: 0 },
    { level: 10,  xp: 80 },
    { level: 20,  xp: 250 },
    { level: 30,  xp: 550 },
    { level: 40,  xp: 1000 },
    { level: 50,  xp: 1700 },
    { level: 60,  xp: 2700 },
    { level: 70,  xp: 4200 },
    { level: 80,  xp: 6500 },
    { level: 90,  xp: 10000 },
    { level: 99,  xp: 15000 },
    { level: 100, xp: 20000 }
];

/**
 * Gets prestige XP multiplier
 */
function getPrestigeMultiplier(prestige) {
    if (!prestige || prestige <= 0) return 1.0;
    return Math.min(1.0 + (prestige * 0.10), 1.50);
}

/**
 * Calculates total XP for a member
 */
function calculateMemberXP(member, stats) {
    // Points contribution
    const pointsXP = (stats.totalPoints || 0) * 1.8;

    // Badge XP with 20% diminishing returns per repeat type
    const badgeCounts = {};
    let badgeXP = 0;

    (stats.badges || []).forEach(badge => {
        const baseXP = BADGE_XP[badge.type] || 0;
        if (baseXP === 0) return;

        const count = badgeCounts[badge.type] || 0;
        const diminished = baseXP * Math.pow(0.8, count);
        badgeXP += diminished;
        badgeCounts[badge.type] = count + 1;
    });

    // Prestige multiplier
    const prestige = member.prestige || 0;
    const multiplier = getPrestigeMultiplier(prestige);

    return Math.floor((pointsXP + badgeXP) * multiplier);
}

/**
 * Converts XP to level 1-100 using smooth interpolation
 */
function xpToLevel(xp) {
    if (xp <= 0) return 1;

    for (let i = 0; i < LEVEL_THRESHOLDS.length - 1; i++) {
        const current = LEVEL_THRESHOLDS[i];
        const next = LEVEL_THRESHOLDS[i + 1];

        if (xp >= current.xp && xp < next.xp) {
            // Linear interpolation between thresholds
            const progress = (xp - current.xp) / (next.xp - current.xp);
            const levelRange = next.level - current.level;
            return Math.floor(current.level + (progress * levelRange));
        }
    }

    return 100;
}

/**
 * Returns the title label for the card-level badge (top left)
 */
function getLevel(points) {
    if (points >= 500) return 'Legend';
    if (points >= 200) return 'Champion';
    if (points >= 100) return 'Elite';
    if (points >= 50) return 'Rising Star';
    return 'Member';
}

/* =============================================================================
   MEMBER SORTING
   ============================================================================= */

function sortMembersByPoints() {
    // All members go into HOF now — no team filter
    const zeroZeroMembers = members.filter(m => {
        const points = memberStats[m.name]?.totalPoints || 0;
        const badges = memberStats[m.name]?.badges?.length || 0;
        return points === 0 && badges === 0;
    });

    const activeMembers = members.filter(m => {
        const points = memberStats[m.name]?.totalPoints || 0;
        const badges = memberStats[m.name]?.badges?.length || 0;
        return points > 0 || badges > 0;
    });

    activeMembers.sort((a, b) => {
        const aPoints = memberStats[a.name]?.totalPoints || 0;
        const bPoints = memberStats[b.name]?.totalPoints || 0;
        const aBadges = memberStats[a.name]?.badges?.length || 0;
        const bBadges = memberStats[b.name]?.badges?.length || 0;
        if (bPoints !== aPoints) return bPoints - aPoints;
        return bBadges - aBadges;
    });

    // Fisher-Yates shuffle for 0/0 members
    for (let i = zeroZeroMembers.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [zeroZeroMembers[i], zeroZeroMembers[j]] = [zeroZeroMembers[j], zeroZeroMembers[i]];
    }

    sortedMembers = [...activeMembers, ...zeroZeroMembers];
}

/* =============================================================================
   DYNAMIC MEMBER GRID GENERATION
   ============================================================================= */

function generateNonFeaturedMembers() {
    const wrapper = document.getElementById('hof-rows-wrapper');
    if (!wrapper) return;

    wrapper.innerHTML = '';

    // Desktop rows (6 per row)
    const desktopRowSize = 6;
    const desktopRows = Math.ceil(sortedMembers.length / desktopRowSize);

    for (let i = 0; i < desktopRows; i++) {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'hof-row-desktop';
        const start = i * desktopRowSize;
        const end = Math.min(start + desktopRowSize, sortedMembers.length);
        for (let j = start; j < end; j++) {
            rowDiv.appendChild(createMemberElement(sortedMembers[j], j));
        }
        wrapper.appendChild(rowDiv);
    }

    // Mobile rows (4 per row)
    const mobileRowSize = 4;
    const mobileRows = Math.ceil(sortedMembers.length / mobileRowSize);

    for (let i = 0; i < mobileRows; i++) {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'hof-row-mobile';
        const start = i * mobileRowSize;
        const end = Math.min(start + mobileRowSize, sortedMembers.length);
        for (let j = start; j < end; j++) {
            rowDiv.appendChild(createMemberElement(sortedMembers[j], j));
        }
        wrapper.appendChild(rowDiv);
    }

    // Inject HOF blurb below the grid, above the badge glossary
    const blurb = document.createElement('p');
    blurb.className = 'hof-blurb';
    blurb.textContent = 'Want your name in the $DEBT Hall of Fame? Hold strong, hit Spaces, drop memes, & recruit maniacs.';
    wrapper.appendChild(blurb);

    // Wire up click listeners after generation
    document.querySelectorAll('.hof-member').forEach(memberEl => {
        memberEl.addEventListener('click', () => {
            currentCommunityIndex = parseInt(memberEl.dataset.index);
            updateCommunityCarousel();
            resetCommunityAutoRotate();
            document.querySelector('.hof-carousel').scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });
        });
    });
}

function createMemberElement(member, index) {
    const memberDiv = document.createElement('div');
    memberDiv.className = 'hof-member';
    memberDiv.dataset.index = index;
    memberDiv.dataset.xLink = member.xLink;

    memberDiv.innerHTML = `
        <div class="hof-bubble">
            <div class="hof-inner-bubble">
                <img src="${member.img}"
                     alt="${member.name} profile picture"
                     width="100"
                     height="100"
                     loading="lazy">
            </div>
        </div>
        <div class="hof-title">${member.name}</div>
    `;

    return memberDiv;
}

/* =============================================================================
   HALL OF FAME CAROUSEL LOGIC
   ============================================================================= */

function updateCommunityCarousel() {
    const featuredCard = document.querySelector('#hof-featured .trading-card');
    if (!featuredCard) return;

    const memberData = sortedMembers[currentCommunityIndex];
    if (!memberData) return;

    const stats = memberStats[memberData.name];

    const pfpLink = featuredCard.querySelector('.pfp-link');
    if (memberData.walletAddress && memberData.walletAddress !== 'WALLET_ADDRESS_HERE') {
        pfpLink.href = `profile.html?user=${memberData.walletAddress}`;
    } else {
        pfpLink.href = memberData.xLink;
    }

    const pfpImg = featuredCard.querySelector('.card-pfp-square img');
    pfpImg.src = memberData.img;
    pfpImg.alt = `${memberData.name} profile picture`;

    // Dynamically adjust image height based on badge count
    const nonProfileBadges = (stats.badges || []).filter(b => b.type !== 'profile-pioneer');
    const pfpSquare = featuredCard.querySelector('.card-pfp-square');
    pfpSquare.style.height = nonProfileBadges.length >= 8 ? '155px' : '185px';

    const levelBadge = featuredCard.querySelector('.card-level');
    levelBadge.textContent = getLevel(stats.totalPoints);

    // Calculate and display level in top right
    const memberXP = calculateMemberXP(memberData, stats);
    const memberLevel = xpToLevel(memberXP);
    const prestige = memberData.prestige || 0;

    const profileBadge = featuredCard.querySelector('.card-profile-badge');
    profileBadge.style.display = 'block';
    profileBadge.className = 'card-profile-badge card-level-display';
    profileBadge.setAttribute('title', `Level ${memberLevel} — ${memberXP} XP${prestige > 0 ? ` — Prestige ${prestige}` : ''}`);
    profileBadge.textContent = prestige > 0 ? `☠${prestige} Lv.${memberLevel}` : `Lv.${memberLevel}`;
    profileBadge.style.cssText = '';

    featuredCard.querySelector('.hof-name').textContent = memberData.name;

    // Add or update token rank line
    let rankEl = featuredCard.querySelector('.card-token-rank');
    if (!rankEl) {
        rankEl = document.createElement('p');
        rankEl.className = 'card-token-rank';
        const nameEl = featuredCard.querySelector('.hof-name');
        nameEl.parentNode.insertBefore(rankEl, nameEl.nextSibling);
    }
    const memberRank = memberData.token_rank || 'Civilian';
    const rankColor = RANK_TIERS.find(t => t.rank === memberRank)?.color || '#666666';
    rankEl.textContent = `◈ ${memberRank}`;
    rankEl.style.color = rankColor;

    const badgesContainer = featuredCard.querySelector('.hof-badges');
    badgesContainer.innerHTML = '';
    if (stats.badges && stats.badges.length > 0) {
        stats.badges.forEach(badge => badgesContainer.appendChild(createBadgeElement(badge)));
    }

    const statsSection = featuredCard.querySelector('.special-ability');
    statsSection.innerHTML = `
        <p class="ability-title">Holder Since: <span class="ability-content" style="display:inline;">${memberData.holderSince || 'TBD'}</span></p>
        <p class="ability-title" style="margin-top:6px;">Total Points: <span class="ability-content" style="display:inline;">${stats.totalPoints}</span></p>
        <p class="ability-title" style="margin-top:6px;">All-Time Rank: <span class="ability-content" style="display:inline;">#${stats.allTimeRank}</span></p>
    `;

    document.querySelectorAll('.hof-member .hof-bubble').forEach(bubble => {
        bubble.classList.remove('active-member');
    });
    document.querySelectorAll(`.hof-member[data-index="${currentCommunityIndex}"] .hof-bubble`)
        .forEach(el => el.classList.add('active-member'));
}

function createBadgeElement(badge) {
    const badgeEl = document.createElement('div');
    badgeEl.className = `badge badge-${badge.type}`;

    let tooltip = '';

    if (badge.type === 'monthly-first') {
        const monthList = badge.months.map(m => `${m.month} ${m.year}`).join(', ');
        tooltip = `1st Place: ${monthList}`;
        if (badge.count > 1) badgeEl.classList.add('multi-badge');
    } else if (badge.type === 'monthly-second') {
        const monthList = badge.months.map(m => `${m.month} ${m.year}`).join(', ');
        tooltip = `2nd Place: ${monthList}`;
        if (badge.count > 1) badgeEl.classList.add('multi-badge');
    } else if (badge.type === 'monthly-third') {
        const monthList = badge.months.map(m => `${m.month} ${m.year}`).join(', ');
        tooltip = `3rd Place: ${monthList}`;
        if (badge.count > 1) badgeEl.classList.add('multi-badge');
    } else if (badge.type === 'milestone-2000') {
        tooltip = 'Milestone: 2,000+ Points';
    } else if (badge.type === 'milestone-1000') {
        tooltip = 'Milestone: 1,000+ Points';
    } else if (badge.type === 'milestone-500') {
        tooltip = 'Milestone: 500+ Points';
    } else if (badge.type === 'milestone-250') {
        tooltip = 'Milestone: 250+ Points';
    } else if (badge.type === 'milestone-100') {
        tooltip = 'Milestone: 100+ Points';
    } else if (badge.type === 'milestone-50') {
        tooltip = 'Milestone: 50+ Points';
    } else if (badge.type === 'whale-alert') {
        tooltip = 'Whale Alert: Holds 1%+ of token supply';
    } else if (badge.type === 'merch-purch') {
        tooltip = 'Merch Purchased: Supported the rebellion with official $DEBT merchandise';
    } else if (badge.type === 'diamond-hands') {
        tooltip = 'Diamond Hands: Held $DEBT for 6+ months';
    } else if (badge.type === 'season-1-gold') {
        tooltip = 'Season 1 Champion: Finished 1st overall in the Genesis Era';
    } else if (badge.type === 'season-1-silver') {
        tooltip = 'Season 1 Runner-Up: Finished 2nd overall in the Genesis Era';
    } else if (badge.type === 'season-1-bronze') {
        tooltip = 'Season 1 Third Place: Finished 3rd overall in the Genesis Era';
    } else if (badge.type === 'season-2-gold') {
        tooltip = 'Season 2 Champion: Finished 1st overall in the Rebellion Era';
    } else if (badge.type === 'season-2-silver') {
        tooltip = 'Season 2 Runner-Up: Finished 2nd overall in the Rebellion Era';
    } else if (badge.type === 'season-2-bronze') {
        tooltip = 'Season 2 Third Place: Finished 3rd overall in the Rebellion Era';
    }

    badgeEl.setAttribute('title', tooltip);

    if (badge.count && badge.count > 1) {
        const countEl = document.createElement('span');
        countEl.className = 'badge-count';
        countEl.textContent = badge.count;
        badgeEl.appendChild(countEl);
    }

    return badgeEl;
}

function rotateHof(direction) {
    const totalMembers = sortedMembers.length;
    if (direction === 'left') {
        currentCommunityIndex = (currentCommunityIndex - 1 + totalMembers) % totalMembers;
    } else {
        currentCommunityIndex = (currentCommunityIndex + 1) % totalMembers;
    }
    updateCommunityCarousel();
    resetCommunityAutoRotate();
}

function resetCommunityAutoRotate() {
    clearInterval(communityAutoRotateInterval);
    communityAutoRotateInterval = setInterval(() => rotateHof('right'), 5000);
}

/* =============================================================================
   SUPABASE LEADERBOARD FUNCTIONS
   ============================================================================= */

async function resolveUsernames(walletAddresses) {
    try {
        const supabaseClient = window.getSupabaseClient();
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('wallet_address, username');

        if (error) throw error;

        const map = {};
        if (data) {
            data.forEach(profile => {
                map[profile.wallet_address] = profile.username;
            });
        }
        return map;
    } catch (e) {
        return {};
    }
}

async function loadSeasonLeaderboard(seasonId) {
    const loadingEl = document.getElementById('leaderboard-loading');
    const tbody = document.getElementById('leaderboard-body');
    loadingEl.textContent = 'Loading...';
    loadingEl.style.display = 'block';
    tbody.innerHTML = '';

    try {
        const supabaseClient = window.getSupabaseClient();
        const { data, error } = await supabaseClient
            .from('season_points')
            .select('wallet_address, points')
            .eq('season_id', seasonId);

        if (error) throw error;

        // Aggregate points per wallet
        const totals = {};
        data.forEach(row => {
            totals[row.wallet_address] = (totals[row.wallet_address] || 0) + row.points;
        });

        // Resolve wallet addresses to usernames
        const usernameMap = await resolveUsernames(Object.keys(totals));

        const sorted = Object.entries(totals)
            .map(([wallet, points]) => ({
                username: usernameMap[wallet] || wallet,
                points
            }))
            .sort((a, b) => b.points - a.points);

        renderLeaderboard(sorted);
    } catch (error) {
        console.error('Error loading season leaderboard:', error);
        loadingEl.textContent = 'Error loading leaderboard. Please try again.';
    }
}

async function loadAllTimeLeaderboard() {
    const loadingEl = document.getElementById('leaderboard-loading');
    const tbody = document.getElementById('leaderboard-body');
    loadingEl.textContent = 'Loading...';
    loadingEl.style.display = 'block';
    tbody.innerHTML = '';

    try {
        const supabaseClient = window.getSupabaseClient();
        const { data, error } = await supabaseClient
            .from('season_points')
            .select('wallet_address, points');

        if (error) throw error;

        // Aggregate all points across all seasons
        const totals = {};
        data.forEach(row => {
            totals[row.wallet_address] = (totals[row.wallet_address] || 0) + row.points;
        });

        // Resolve wallet addresses to usernames
        const usernameMap = await resolveUsernames(Object.keys(totals));

        const sorted = Object.entries(totals)
            .map(([wallet, points]) => ({
                username: usernameMap[wallet] || wallet,
                points
            }))
            .sort((a, b) => b.points - a.points);

        renderLeaderboard(sorted);
    } catch (error) {
        console.error('Error loading all-time leaderboard:', error);
        loadingEl.textContent = 'Error loading leaderboard. Please try again.';
    }
}

const SEASON_DATES = {
    1: 'Oct 1, 2025 → Apr 30, 2026',
    2: 'May 1, 2026 → Oct 31, 2026'
};

function handleSeasonChange() {
    const seasonId = parseInt(document.getElementById('season-dropdown').value);
    const datesEl = document.getElementById('season-dates');
    if (datesEl) datesEl.textContent = SEASON_DATES[seasonId] || '';
    loadSeasonLeaderboard(seasonId);
}

/* =============================================================================
   LEADERBOARD DISPLAY LOGIC
   ============================================================================= */

function calculateScores(data) {
    const scores = data.reduce((acc, record) => {
        acc[record.username] = (acc[record.username] || 0) + record.points;
        return acc;
    }, {});

    return Object.entries(scores)
        .map(([username, points]) => ({ username, points }))
        .sort((a, b) => b.points - a.points);
}

function renderLeaderboard(scores) {
    const tbody = document.getElementById('leaderboard-body');
    const loadingEl = document.getElementById('leaderboard-loading');

    tbody.innerHTML = '';

    if (scores.length === 0) {
        loadingEl.textContent = 'No data available for this period. The rebellion is just beginning.';
        loadingEl.style.display = 'block';
        return;
    }

    loadingEl.style.display = 'none';

    let currentRank = 1;
    let previousPoints = null;
    let tiedCount = 0;

    scores.forEach((score, index) => {
        if (previousPoints !== null && score.points === previousPoints) {
            tiedCount++;
        } else {
            if (tiedCount > 0) {
                currentRank += tiedCount + 1;
                tiedCount = 0;
            } else if (index > 0) {
                currentRank++;
            }
        }

        const row = document.createElement('tr');
        if (currentRank === 1) row.classList.add('rank-1');
        else if (currentRank === 2) row.classList.add('rank-2');
        else if (currentRank === 3) row.classList.add('rank-3');

        let rankContent = currentRank;
        if (previousPoints !== null && score.points === previousPoints) rankContent = 'T' + currentRank;
        if (currentRank === 1) rankContent = '🥇 ' + rankContent;
        else if (currentRank === 2) rankContent = '🥈 ' + rankContent;
        else if (currentRank === 3) rankContent = '🥉 ' + rankContent;

        row.innerHTML = `
            <td class="rank-cell">${rankContent}</td>
            <td class="user-cell">${score.username}</td>
            <td class="points-cell">${score.points}</td>
        `;

        tbody.appendChild(row);
        previousPoints = score.points;
    });
}

async function updateLeaderboard(period) {
    document.getElementById('leaderboard-loading').textContent = 'Calculating...';
    document.getElementById('leaderboard-loading').style.display = 'block';
    document.getElementById('leaderboard-body').innerHTML = '';

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    let filteredData = [];

    if (period === 'monthly') {
        filteredData = allData.filter(d =>
            d.date.getFullYear() === currentYear &&
            d.date.getMonth() === currentMonth
        );
    } else if (period === 'yearly') {
        filteredData = allData.filter(d => d.date.getFullYear() === currentYear);
    } else {
        filteredData = allData;
    }

    renderLeaderboard(calculateScores(filteredData));
}

function setupTabListeners() {
    const tabs = document.querySelectorAll('.leaderboard-tab-btn');
    const seasonSelector = document.getElementById('season-selector');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            if (tab.dataset.period === 'season') {
                seasonSelector.style.display = 'block';
                const seasonId = parseInt(document.getElementById('season-dropdown').value);
                loadSeasonLeaderboard(seasonId);
            } else if (tab.dataset.period === 'all-time') {
                seasonSelector.style.display = 'none';
                loadAllTimeLeaderboard();
            }
        });
    });
}

/* =============================================================================
   GLOSSARY TOGGLE FUNCTIONS
   ============================================================================= */

function toggleLeaderboardGlossary() {
    const content = document.getElementById('leaderboardGlossary');
    const header = content.previousElementSibling;
    const isActive = content.classList.toggle('active');
    header.classList.toggle('active', isActive);
    header.setAttribute('aria-expanded', isActive);
    if (isActive) {
        content.style.maxHeight = content.scrollHeight + 50 + 'px';
        content.style.padding = '25px';
    } else {
        content.style.maxHeight = '0';
        content.style.padding = '0 25px';
    }
}

function toggleBadgeGlossary() {
    const content = document.getElementById('badgeGlossary');
    const header = content.previousElementSibling;
    const isActive = content.classList.toggle('active');
    header.classList.toggle('active', isActive);
    header.setAttribute('aria-expanded', isActive);
    if (isActive) {
        content.style.maxHeight = content.scrollHeight + 30 + 'px';
        content.style.padding = '15px';
    } else {
        content.style.maxHeight = '0';
        content.style.padding = '0 15px';
    }
}
