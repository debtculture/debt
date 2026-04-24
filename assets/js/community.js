/* =============================================================================
   COMMUNITY PAGE LOGIC - Supabase-powered Hall of Fame & Leaderboard
   Reads profiles and season_points directly. No more Google Sheets / hardcoded
   member list. Level display uses the global xpToLevel() / getLevelTitle()
   from progression-config.js, so it always matches profile / trivia / games.
   ============================================================================= */

// =============================================================================
// SEASON CONFIG — edit this when seasons change
// =============================================================================

const SEASON_CONFIG = {
    currentSeasonId: 1,  // which season is "current" (used for default selection)
    seasons: {
        1: {
            label: 'Season 1 — Genesis Era',
            dates: 'Jul 1, 2026 → Sep 30, 2026'
        },
        2: {
            label: 'Season 2 — Rebellion Era',
            dates: 'Oct 1, 2026 → Dec 31, 2026'
        }
    }
};

// Fallback image when a profile has no pfp_url — uses the site logo
const DEFAULT_PFP = 'https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto/v1748445162/d53de7cc-4e1a-4f44-99c0-4442b755faed_oylcn6.png';

// =============================================================================
// GLOBAL STATE
// =============================================================================

let allMembers = [];              // merged profile + season-points data
let sortedMembers = [];           // sorted for display (by lifetime_xp desc)
let currentCommunityIndex = 0;    // which member is shown in the featured card
let communityAutoRotateInterval;  // handle for auto-rotate timer

// =============================================================================
// INITIALIZATION
// =============================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();

    showHofLoading();
    setupSeasonDropdown();
    setupTabListeners();

    await loadCommunityData();

    generateNonFeaturedMembers();
    updateCommunityCarousel();
    resetCommunityAutoRotate();

    loadSeasonLeaderboard(SEASON_CONFIG.currentSeasonId);
});

// =============================================================================
// DATA FETCHING
// =============================================================================

/**
 * Loads everyone who has created a profile + current-season point totals,
 * merges them into a single member list, then sorts.
 */
async function loadCommunityData() {
    const [profiles, seasonTotals] = await Promise.all([
        fetchAllProfiles(),
        fetchSeasonTotals(SEASON_CONFIG.currentSeasonId)
    ]);

    allMembers = buildMemberList(profiles, seasonTotals);
    sortMembers();
}

/**
 * Fetches every row from the profiles table.
 * Returns an empty array on error so the page can still render an empty state.
 */
async function fetchAllProfiles() {
    const supabaseClient = window.getSupabaseClient?.();
    if (!supabaseClient) {
        console.error('Supabase client not available');
        return [];
    }

    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('wallet_address, username, pfp_url, token_rank, badges, lifetime_xp, prestige');

        if (error) throw error;
        return data || [];
    } catch (err) {
        console.error('Error fetching profiles:', err);
        return [];
    }
}

/**
 * Fetches season_points for one season, aggregated by wallet_address.
 * Returns { wallet_address: totalPoints } map.
 */
async function fetchSeasonTotals(seasonId) {
    const supabaseClient = window.getSupabaseClient?.();
    if (!supabaseClient) return {};

    try {
        const { data, error } = await supabaseClient
            .from('season_points')
            .select('wallet_address, points')
            .eq('season_id', seasonId);

        if (error) throw error;

        const totals = {};
        (data || []).forEach(row => {
            totals[row.wallet_address] = (totals[row.wallet_address] || 0) + row.points;
        });
        return totals;
    } catch (err) {
        console.error('Error fetching season totals:', err);
        return {};
    }
}

/**
 * Merges raw profile rows with current-season point totals into the shape
 * the rest of the page expects.
 */
function buildMemberList(profiles, seasonTotals) {
    return profiles.map(p => ({
        wallet_address: p.wallet_address,
        username:       p.username || 'Anonymous',
        pfp_url:        p.pfp_url || DEFAULT_PFP,
        token_rank:     p.token_rank || 'Civilian',
        badges:         Array.isArray(p.badges) ? p.badges : [],
        lifetime_xp:    p.lifetime_xp || 0,
        prestige:       p.prestige || 0,
        season_points:  seasonTotals[p.wallet_address] || 0
    }));
}

// =============================================================================
// SORTING
// =============================================================================

/**
 * Sort: prestige desc, then lifetime_xp desc, then username alphabetical.
 * Prestige is future-proofing (currently 0 for all users).
 */
function sortMembers() {
    sortedMembers = [...allMembers].sort((a, b) => {
        if (b.prestige !== a.prestige)       return b.prestige - a.prestige;
        if (b.lifetime_xp !== a.lifetime_xp) return b.lifetime_xp - a.lifetime_xp;
        return (a.username || '').localeCompare(b.username || '');
    });
}

// =============================================================================
// HALL OF FAME GRID
// =============================================================================

function showHofLoading() {
    const wrapper = document.getElementById('hof-rows-wrapper');
    if (wrapper) {
        wrapper.innerHTML = '<p style="text-align:center; color:#888; padding:40px 20px;">Loading members...</p>';
    }
}

function generateNonFeaturedMembers() {
    const wrapper = document.getElementById('hof-rows-wrapper');
    if (!wrapper) return;

    wrapper.innerHTML = '';

    // Empty state — no profiles yet
    if (sortedMembers.length === 0) {
        wrapper.innerHTML = `
            <p class="hof-blurb" style="text-align:center; padding:40px 20px;">
                No profiles yet. Connect your wallet and create a profile to become a founding member of the rebellion.
            </p>
        `;
        return;
    }

    // Desktop grid — 6 per row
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

    // Mobile grid — 4 per row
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

    // Recruiting blurb
    const blurb = document.createElement('p');
    blurb.className = 'hof-blurb';
    blurb.textContent = 'Want your name on this page? Create your profile, grind the season leaderboard, and rise through the ranks.';
    wrapper.appendChild(blurb);

    // Click-to-feature behavior
    document.querySelectorAll('.hof-member').forEach(memberEl => {
        memberEl.addEventListener('click', () => {
            currentCommunityIndex = parseInt(memberEl.dataset.index);
            updateCommunityCarousel();
            resetCommunityAutoRotate();
            document.querySelector('.hof-carousel')?.scrollIntoView({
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

    const safeName = (typeof escapeHTML === 'function') ? escapeHTML(member.username) : member.username;

    memberDiv.innerHTML = `
        <div class="hof-bubble">
            <div class="hof-inner-bubble">
                <img src="${member.pfp_url}"
                     alt="${safeName} profile picture"
                     width="100"
                     height="100"
                     loading="lazy">
            </div>
        </div>
        <div class="hof-title">${safeName}</div>
    `;

    return memberDiv;
}

// =============================================================================
// FEATURED MEMBER CAROUSEL
// =============================================================================

function updateCommunityCarousel() {
    const carousel   = document.querySelector('.hof-carousel');
    const profileBtn = document.getElementById('hof-profile-btn');
    const featuredCard = document.querySelector('#hof-featured .trading-card');

    // Hide the featured card + button entirely when nobody has a profile
    if (sortedMembers.length === 0) {
        if (carousel)   carousel.style.display   = 'none';
        if (profileBtn) profileBtn.style.display = 'none';
        return;
    }
    if (carousel)   carousel.style.display   = '';
    if (profileBtn) profileBtn.style.display = '';

    if (!featuredCard) return;

    const memberData = sortedMembers[currentCommunityIndex];
    if (!memberData) return;

    // -- PFP link (opens profile page) --
    const pfpLink = featuredCard.querySelector('.pfp-link');
    if (pfpLink) {
        pfpLink.href = `profile.html?user=${memberData.wallet_address}`;
    }

    // -- PFP image (fade in) --
    const pfpImg = featuredCard.querySelector('.card-pfp-square img');
    if (pfpImg) {
        pfpImg.style.opacity = '0';
        pfpImg.onload = () => {
            pfpImg.style.transition = 'opacity 0.3s ease';
            pfpImg.style.opacity = '1';
        };
        pfpImg.onerror = () => {
            pfpImg.src = DEFAULT_PFP;
        };
        pfpImg.src = memberData.pfp_url;
        pfpImg.alt = `${memberData.username} profile picture`;
    }

    // Shrink the square image box if there are a lot of badges to display
    const pfpSquare = featuredCard.querySelector('.card-pfp-square');
    if (pfpSquare) {
        pfpSquare.style.height = memberData.badges.length >= 8 ? '155px' : '185px';
    }

    // -- Level title in the top-left corner of card header --
    const level     = (typeof xpToLevel === 'function') ? xpToLevel(memberData.lifetime_xp) : 1;
    const levelName = (typeof getLevelTitle === 'function') ? getLevelTitle(level) : 'Rookie';

    const levelBadge = featuredCard.querySelector('.card-level');
    if (levelBadge) levelBadge.textContent = levelName;

    // -- Level + prestige display in the top-right corner of card header --
    const profileBadge = featuredCard.querySelector('.card-profile-badge');
    if (profileBadge) {
        profileBadge.className = 'card-profile-badge card-level-display';
        const prestige = memberData.prestige;
        profileBadge.setAttribute(
            'title',
            `Level ${level} — ${memberData.lifetime_xp.toLocaleString()} XP${prestige > 0 ? ` — Prestige ${prestige}` : ''}`
        );
        profileBadge.textContent = prestige > 0 ? `☠${prestige} Lv.${level}` : `Lv.${level}`;
        profileBadge.style.cssText = 'display: block;';
    }

    // -- Username --
    const nameEl = featuredCard.querySelector('.hof-name');
    if (nameEl) nameEl.textContent = memberData.username;

    // -- Token rank line (inserted after name if not already present) --
    let rankEl = featuredCard.querySelector('.card-token-rank');
    if (!rankEl && nameEl) {
        rankEl = document.createElement('p');
        rankEl.className = 'card-token-rank';
        nameEl.parentNode.insertBefore(rankEl, nameEl.nextSibling);
    }
    const rankColor = RANK_TIERS.find(t => t.rank === memberData.token_rank)?.color || '#666666';
    if (rankEl) {
        rankEl.textContent = `◈ ${memberData.token_rank}`;
        rankEl.style.color = rankColor;
    }

    // -- Badges row --
    const badgesContainer = featuredCard.querySelector('.hof-badges');
    if (badgesContainer) {
        badgesContainer.innerHTML = '';
        memberData.badges.forEach(badgeType => {
            badgesContainer.appendChild(createBadgeElement(badgeType));
        });
    }

    // -- Stats section: Lifetime XP · Season Points · Rank --
    const statsSection = featuredCard.querySelector('.special-ability');
    if (statsSection) {
        statsSection.innerHTML = `
            <p class="ability-title">Lifetime XP: <span class="ability-content" style="display:inline;">${memberData.lifetime_xp.toLocaleString()}</span></p>
            <p class="ability-title" style="margin-top:6px;">Season Points: <span class="ability-content" style="display:inline;">${memberData.season_points.toLocaleString()}</span></p>
            <p class="ability-title" style="margin-top:6px;">Rank: <span class="ability-content" style="display:inline; color:${rankColor};">${memberData.token_rank}</span></p>
        `;
    }

    // -- "View Profile" button below carousel --
    if (profileBtn) {
        profileBtn.href = `profile.html?user=${memberData.wallet_address}`;
        profileBtn.textContent = 'View Profile';
    }

    // -- Highlight the currently-featured member in the grid --
    document.querySelectorAll('.hof-member .hof-bubble').forEach(bubble => {
        bubble.classList.remove('active-member');
    });
    document.querySelectorAll(`.hof-member[data-index="${currentCommunityIndex}"] .hof-bubble`)
        .forEach(el => el.classList.add('active-member'));
}

/**
 * Builds a single badge DOM element from a badge-type string.
 * Supabase stores profiles.badges as an array of strings, e.g. ['whale-alert'].
 */
function createBadgeElement(badgeType) {
    const badgeEl = document.createElement('div');
    badgeEl.className = `badge badge-${badgeType}`;

    const tooltips = {
        'season-1-gold':   'Season 1 Champion: Finished 1st overall in the Genesis Era',
        'season-1-silver': 'Season 1 Runner-Up: Finished 2nd overall in the Genesis Era',
        'season-1-bronze': 'Season 1 Third Place: Finished 3rd overall in the Genesis Era',
        'season-2-gold':   'Season 2 Champion: Finished 1st overall in the Rebellion Era',
        'season-2-silver': 'Season 2 Runner-Up: Finished 2nd overall in the Rebellion Era',
        'season-2-bronze': 'Season 2 Third Place: Finished 3rd overall in the Rebellion Era',
        'whale-alert':     'Whale Alert: Holds 1%+ of token supply',
        'diamond-hands':   'Diamond Hands: Held $DEBT for 6+ months',
        'merch-purch':     'Merch Purchased: Supported the rebellion with official $DEBT merchandise',
        'milestone-2000':  'Milestone: 2,000+ Points',
        'milestone-1000':  'Milestone: 1,000+ Points',
        'milestone-500':   'Milestone: 500+ Points',
        'milestone-250':   'Milestone: 250+ Points',
        'milestone-100':   'Milestone: 100+ Points',
        'milestone-50':    'Milestone: 50+ Points'
    };

    badgeEl.setAttribute('title', tooltips[badgeType] || badgeType);
    return badgeEl;
}

function rotateHof(direction) {
    const total = sortedMembers.length;
    if (total === 0) return;

    if (direction === 'left') {
        currentCommunityIndex = (currentCommunityIndex - 1 + total) % total;
    } else {
        currentCommunityIndex = (currentCommunityIndex + 1) % total;
    }
    updateCommunityCarousel();
    resetCommunityAutoRotate();
}

function resetCommunityAutoRotate() {
    clearInterval(communityAutoRotateInterval);
    if (sortedMembers.length > 1) {
        communityAutoRotateInterval = setInterval(() => rotateHof('right'), 9000);
    }
}

// Expose to inline HTML handlers
window.rotateHof = rotateHof;

// =============================================================================
// SEASON DROPDOWN
// =============================================================================

function setupSeasonDropdown() {
    const dropdown = document.getElementById('season-dropdown');
    const datesEl  = document.getElementById('season-dates');
    if (!dropdown) return;

    // Populate options from SEASON_CONFIG
    dropdown.innerHTML = '';
    Object.entries(SEASON_CONFIG.seasons).forEach(([id, info]) => {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = info.label;
        if (parseInt(id) === SEASON_CONFIG.currentSeasonId) {
            opt.selected = true;
        }
        dropdown.appendChild(opt);
    });

    // Set initial date label
    if (datesEl) {
        datesEl.textContent = SEASON_CONFIG.seasons[SEASON_CONFIG.currentSeasonId]?.dates || '';
    }
}

function handleSeasonChange() {
    const seasonId = parseInt(document.getElementById('season-dropdown').value);
    const datesEl  = document.getElementById('season-dates');
    if (datesEl) datesEl.textContent = SEASON_CONFIG.seasons[seasonId]?.dates || '';
    loadSeasonLeaderboard(seasonId);
}
window.handleSeasonChange = handleSeasonChange;

// =============================================================================
// LEADERBOARD (bottom of page) — Season & All-Time
// =============================================================================

async function resolveUsernames(walletAddresses) {
    const supabaseClient = window.getSupabaseClient?.();
    if (!supabaseClient) return {};

    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('wallet_address, username');
        if (error) throw error;

        const map = {};
        (data || []).forEach(p => {
            map[p.wallet_address] = p.username;
        });
        return map;
    } catch (err) {
        console.error('Error resolving usernames:', err);
        return {};
    }
}

async function loadSeasonLeaderboard(seasonId) {
    const loadingEl = document.getElementById('leaderboard-loading');
    const tbody     = document.getElementById('leaderboard-body');
    if (!loadingEl || !tbody) return;

    loadingEl.textContent = 'Loading...';
    loadingEl.style.display = 'block';
    tbody.innerHTML = '';

    const supabaseClient = window.getSupabaseClient?.();
    if (!supabaseClient) {
        loadingEl.textContent = 'Unable to connect. Please refresh the page.';
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from('season_points')
            .select('wallet_address, points')
            .eq('season_id', seasonId);

        if (error) throw error;

        const totals = {};
        (data || []).forEach(row => {
            totals[row.wallet_address] = (totals[row.wallet_address] || 0) + row.points;
        });

        const usernameMap = await resolveUsernames(Object.keys(totals));

        const sorted = Object.entries(totals)
            .map(([wallet, points]) => ({
                username: usernameMap[wallet] || shortenWallet(wallet),
                points
            }))
            .sort((a, b) => b.points - a.points);

        renderLeaderboard(sorted);
    } catch (err) {
        console.error('Error loading season leaderboard:', err);
        loadingEl.textContent = 'Error loading leaderboard. Please try again.';
    }
}

async function loadAllTimeLeaderboard() {
    const loadingEl = document.getElementById('leaderboard-loading');
    const tbody     = document.getElementById('leaderboard-body');
    if (!loadingEl || !tbody) return;

    loadingEl.textContent = 'Loading...';
    loadingEl.style.display = 'block';
    tbody.innerHTML = '';

    const supabaseClient = window.getSupabaseClient?.();
    if (!supabaseClient) {
        loadingEl.textContent = 'Unable to connect. Please refresh the page.';
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from('season_points')
            .select('wallet_address, points');

        if (error) throw error;

        const totals = {};
        (data || []).forEach(row => {
            totals[row.wallet_address] = (totals[row.wallet_address] || 0) + row.points;
        });

        const usernameMap = await resolveUsernames(Object.keys(totals));

        const sorted = Object.entries(totals)
            .map(([wallet, points]) => ({
                username: usernameMap[wallet] || shortenWallet(wallet),
                points
            }))
            .sort((a, b) => b.points - a.points);

        renderLeaderboard(sorted);
    } catch (err) {
        console.error('Error loading all-time leaderboard:', err);
        loadingEl.textContent = 'Error loading leaderboard. Please try again.';
    }
}

function shortenWallet(address) {
    if (!address || address.length < 10) return address;
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

function renderLeaderboard(scores) {
    const tbody     = document.getElementById('leaderboard-body');
    const loadingEl = document.getElementById('leaderboard-loading');
    if (!tbody || !loadingEl) return;

    tbody.innerHTML = '';

    if (scores.length === 0) {
        loadingEl.textContent = 'No season points yet — Season 1 kicks off July 1, 2026.';
        loadingEl.style.display = 'block';
        return;
    }

    loadingEl.style.display = 'none';

    // Competition ranking with tie support (1, 2, 2, 4, ...)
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
        if (currentRank === 1)      row.classList.add('rank-1');
        else if (currentRank === 2) row.classList.add('rank-2');
        else if (currentRank === 3) row.classList.add('rank-3');

        let rankContent = currentRank;
        if (previousPoints !== null && score.points === previousPoints) rankContent = 'T' + currentRank;
        if (currentRank === 1)      rankContent = '🥇 ' + rankContent;
        else if (currentRank === 2) rankContent = '🥈 ' + rankContent;
        else if (currentRank === 3) rankContent = '🥉 ' + rankContent;

        const safeUsername = (typeof escapeHTML === 'function') ? escapeHTML(score.username) : score.username;

        row.innerHTML = `
            <td class="rank-cell">${rankContent}</td>
            <td class="user-cell">${safeUsername}</td>
            <td class="points-cell">${score.points}</td>
        `;

        tbody.appendChild(row);
        previousPoints = score.points;
    });
}

function setupTabListeners() {
    const tabs = document.querySelectorAll('.leaderboard-tab-btn');
    const seasonSelector = document.getElementById('season-selector');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            if (tab.dataset.period === 'season') {
                if (seasonSelector) seasonSelector.style.display = 'block';
                const seasonId = parseInt(document.getElementById('season-dropdown').value);
                loadSeasonLeaderboard(seasonId);
            } else if (tab.dataset.period === 'all-time') {
                if (seasonSelector) seasonSelector.style.display = 'none';
                loadAllTimeLeaderboard();
            }
        });
    });
}

// =============================================================================
// GLOSSARY TOGGLES (unchanged from previous version)
// =============================================================================

function toggleLeaderboardGlossary() {
    const content = document.getElementById('leaderboardGlossary');
    if (!content) return;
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
window.toggleLeaderboardGlossary = toggleLeaderboardGlossary;

function toggleBadgeGlossary() {
    const content = document.getElementById('badgeGlossary');
    if (!content) return;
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
window.toggleBadgeGlossary = toggleBadgeGlossary;
