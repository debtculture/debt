/* =============================================================================
   FORUMS PAGE - Community discussion board
   Version: 4.0 - Tiered section system
   ============================================================================= */

// =================================================================================
// --- STATE ---
// =================================================================================

let currentSection = 'general';
let currentUserBalance = 0;

// =================================================================================
// --- INITIALIZATION ---
// =================================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();

    // Register wallet-connect listener FIRST, before any gate early-return.
    // This handles: (a) user connects from the gate, (b) account switch mid-session.
    window.addEventListener('walletConnected', async () => {
        // Remove any gate currently displayed
        document.querySelectorAll('.forum-gate').forEach(el => el.remove());

        // Un-hide anything the gate hid
        document.querySelectorAll('.forum-sections, .post-list-container, #forum-actions, #forum-filters')
        .forEach(el => { el.style.display = ''; });

        await hydrateForumsPage();
    });

    // When wallet disconnects mid-session, re-render the gate rather than
    // leaving forum content visible to someone who's no longer authed.
    window.addEventListener('walletDisconnected', async () => {
        await hydrateForumsPage();
    });
    await hydrateForumsPage();

    // Close emoji panel when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.emoji-toggle-btn') && !e.target.closest('.emoji-picker-panel')) {
            document.querySelectorAll('.emoji-picker-panel').forEach(p => p.style.display = 'none');
        }
    });

    // Close modal on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeCreatePostModal();
    });
});

async function hydrateForumsPage() {
    const forumWallet = localStorage.getItem('walletAddress');
    if (!forumWallet) {
        showForumGate('wallet');
        return;
    }

    const supabaseClient = window.getSupabaseClient();
    if (supabaseClient) {
        const { data: profileCheck } = await supabaseClient
            .from('profiles')
            .select('id')
            .eq('wallet_address', forumWallet)
            .single();
        if (!profileCheck) {
            showForumGate('profile');
            return;
        }
    }

    // Force a fresh tier check — important on account switch where the
    // old tier is still cached in wallet-manager.
    if (window.isWalletConnected && window.isWalletConnected()) {
        const tierData = await window.refreshAccessTier();
        currentUserBalance = tierData?.access_tier_balance || 0;
    }

    initFilterControls();
    renderSectionTabs();
    initializeCreatePostButton();
    loadForumPosts(currentSection);

    // Auto-open create post modal if redirected from profile
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('createpost') === '1') {
        navigateToCreatePost();
    }
}

function showForumGate(reason) {
    const message = reason === 'wallet'
        ? { icon: '🔒', title: 'Connect your wallet', desc: 'You need a connected wallet and profile to access the forums. After connecting, refresh the page if it does not update automatically.', btnText: 'Connect Wallet', btnAction: `document.getElementById('wallet-connect-btn')?.click()` }
        : { icon: '📝', title: 'Create a profile first', desc: 'You need a $DEBT profile to access the forums. It only takes a second.', btnText: 'Create Profile', btnAction: `window.location.href='profile.html?user=' + localStorage.getItem('walletAddress')` };

    // Hide ALL forum content, not just the first match.
    document.querySelectorAll('.forum-sections, .post-list-container, #forum-actions, #forum-filters')
        .forEach(el => { el.style.display = 'none'; });

    // Remove any gate already on the page (prevents stacking when state flips
    // disconnect → connect → disconnect without a refresh).
    document.querySelectorAll('.forum-gate').forEach(el => el.remove());

    const gate = document.createElement('div');
    gate.className = 'forum-gate';
    gate.style.cssText = 'text-align:center;padding:60px 20px;';
    gate.innerHTML = `
        <div style="font-size:2.5rem;margin-bottom:16px;">${message.icon}</div>
        <h2 style="color:#ff5555;margin-bottom:10px;">${message.title}</h2>
        <p style="color:#888;margin-bottom:24px;max-width:400px;margin-left:auto;margin-right:auto;">${message.desc}</p>
        <button class="create-post-btn" onclick="${message.btnAction}">${message.btnText}</button>
    `;

    const anchor = document.getElementById('forum-actions') || document.querySelector('main');
    anchor?.after(gate);
}

// =================================================================================
// --- SECTION MANAGEMENT ---
// =================================================================================

function getSectionConfig(sectionId) {
    if (typeof FORUM_SECTIONS === 'undefined') return null;
    return FORUM_SECTIONS.find(s => s.id === sectionId) || null;
}

function canAccessSection(sectionId) {
    const section = getSectionConfig(sectionId);
    if (!section) return true;
    return currentUserBalance >= section.readMin;
}

function renderSectionTabs() {
    const tabs = document.querySelectorAll('.section-tab');
    tabs.forEach(tab => {
        const sectionId = tab.dataset.section;
        const section = getSectionConfig(sectionId);
        if (!section) return;

        const hasAccess = canAccessSection(sectionId);

        // Update active state
        tab.classList.toggle('active', sectionId === currentSection);

        // Update lock indicator
        if (section.locked) {
            if (hasAccess) {
                tab.classList.remove('locked-tab');
                tab.innerHTML = `${section.icon} ${section.label}`;
            } else {
                tab.classList.add('locked-tab');
                tab.innerHTML = `${section.icon} ${section.label} 🔒`;
            }
        }
    });
}

window.switchSection = async function(sectionId) {
    const section = getSectionConfig(sectionId);

    // Refresh balance before checking access on tab click
    if (window.isWalletConnected && window.isWalletConnected()) {
        currentUserBalance = await window.fetchTokenBalance();
    }

    if (section && !canAccessSection(sectionId)) {
        showLockedSection(section);
        // Update tab active state visually but show locked content
        document.querySelectorAll('.section-tab').forEach(t => t.classList.remove('active'));
        document.querySelector(`[data-section="${sectionId}"]`)?.classList.add('active');
        return;
    }

    currentSection = sectionId;
    renderSectionTabs();
    initializeCreatePostButton();
    loadForumPosts(sectionId);
};

function showLockedSection(section) {
    const postList = document.getElementById('post-list');

    // Generate blurred fake posts as teasers
    const fakePosts = [
        { title: '████████ ████ ███ ████████', author: '?????', replies: '?' },
        { title: '███ ████ ████ ██ ████', author: '?????', replies: '?' },
        { title: '████████ ██████ ████', author: '?????', replies: '?' },
    ];

    const fakeHtml = fakePosts.map(() => `
        <div class="post-row locked-post" style="filter:blur(4px);pointer-events:none;user-select:none;opacity:0.5;">
            <div class="post-title">████████ ████ ███ ████████████</div>
            <div class="post-author">?????</div>
            <div class="post-replies">?</div>
            <div class="post-activity">??/??/????</div>
        </div>
    `).join('');

    const rankName = section.rankRequired || 'higher';
    const minFormatted = section.readMin.toLocaleString();

    postList.innerHTML = `
        <div class="section-locked-banner">
            <div class="locked-icon">🔒</div>
            <h3 class="locked-title">${section.label} is locked</h3>
            <p class="locked-desc">${section.description}</p>
            <p class="locked-requirement">
                Requires <strong style="color:#ff5555;">${rankName} rank</strong>
                &mdash; hold at least ${minFormatted} $DEBT to unlock
            </p>
            <a
                href="https://raydium.io/swap/?inputMint=So11111111111111111111111111111111111111112&outputMint=9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump"
                target="_blank"
                rel="noopener noreferrer"
                class="create-post-btn"
                style="display:inline-block;margin-top:12px;text-decoration:none;"
            >
                Get $DEBT
            </a>
        </div>
        ${fakeHtml}
    `;
}

// =================================================================================
// --- CREATE POST BUTTON ---
// =================================================================================

function initializeCreatePostButton() {
    const forumActions = document.getElementById('forum-actions');
    const userWallet = localStorage.getItem('walletAddress');
    const section = getSectionConfig(currentSection);
    const postMin = section ? section.postMin : GATING_CONFIG.FORUM_POST_MIN;

    if (!userWallet) {
        forumActions.innerHTML = `
            <div class="forum-info-message">
                <button class="connect-wallet-prompt" onclick="openWalletModal()">
                    🔗 Connect Wallet
                </button>
                <span style="margin-left:10px;">to join the discussion — refresh after connecting if needed</span>
            </div>
        `;
        return;
    }

    if (currentUserBalance >= postMin) {
        forumActions.innerHTML = `
            <button class="create-post-btn" onclick="navigateToCreatePost()">
                ➕ Create New Post
            </button>
        `;
    } else {
        forumActions.innerHTML = `
            <div class="forum-info-message">
                <span style="color:#888;">
                    Need ${postMin.toLocaleString()} $DEBT to post here
                    &mdash; your balance: ${currentUserBalance.toLocaleString()}
                </span>
            </div>
        `;
    }
}

window.navigateToCreatePost = async function() {
    const userWallet = localStorage.getItem('walletAddress');
    if (!userWallet) {
        alert('Please connect your wallet first');
        return;
    }

    const section = getSectionConfig(currentSection);
    const postMin = section ? section.postMin : GATING_CONFIG.FORUM_POST_MIN;
    const balance = await window.fetchTokenBalance();
    currentUserBalance = balance;

    if (balance < postMin) {
        const rankName = section?.rankRequired || 'higher rank';
        alert(`You need ${rankName} rank (${postMin.toLocaleString()} $DEBT) to post here. Current balance: ${balance.toLocaleString()}`);
        return;
    }

    openCreatePostModal();
};

// =================================================================================
// --- DATA LOADING ---
// =================================================================================

async function loadForumPosts(section = 'general') {
    const postList = document.getElementById('post-list');
    postList.innerHTML = '<p class="loading-message">Loading posts...</p>';

    const sort = localStorage.getItem('forum-sort') || 'newest';
    const tag  = localStorage.getItem('forum-tag') || '';

    try {
        let query = supabaseClient
            .from('posts')
            .select(`
                *,
                author:profiles(username, wallet_address, lifetime_xp),
                comments(count),
                post_votes(vote_type)
            `)
            .eq('category', section);

        if (tag) query = query.eq('tag', tag);

        // Newest/Oldest can be sorted server-side. Upvoted/Commented need
        // client-side sorting because they derive from joined tables.
        if (sort === 'newest') {
            query = query.order('created_at', { ascending: false });
        } else if (sort === 'oldest') {
            query = query.order('created_at', { ascending: true });
        } else {
            // Default server order for join-based sorts; we'll re-sort in JS.
            query = query.order('created_at', { ascending: false });
        }

        const { data: posts, error } = await query;
        if (error) throw error;

        let finalPosts = posts || [];

        if (sort === 'upvoted') {
            finalPosts = finalPosts.map(p => ({
                ...p,
                _voteTotal: (p.post_votes || []).reduce((acc, v) => acc + v.vote_type, 0)
            })).sort((a, b) => b._voteTotal - a._voteTotal);
        } else if (sort === 'commented') {
            finalPosts = finalPosts.map(p => ({
                ...p,
                _commentCount: (p.comments?.[0]?.count) || 0
            })).sort((a, b) => b._commentCount - a._commentCount);
        }

        renderPosts(finalPosts);

    } catch (error) {
        console.error('Error fetching forum posts:', error);
        showErrorState();
    }
}

// =================================================================================
// --- RENDERING FUNCTIONS ---
// =================================================================================

function renderPosts(posts) {
    const postList = document.getElementById('post-list');

    if (!posts || posts.length === 0) {
        postList.innerHTML = `
            <p style="padding:40px;text-align:center;color:#888;">
                No posts here yet. Be the first to start a discussion!
            </p>
        `;
        return;
    }

    const postHtml = posts.map(post => {
        const lastActivity = new Date(post.created_at).toLocaleString();
        const replyCount = post.comments[0]?.count || 0;
        const authorUsername = post.author?.username || 'Unknown';
        const authorWallet = post.author?.wallet_address || '#';
        const authorXp = post.author?.lifetime_xp || 0;
        const authorLevel = typeof xpToLevel === 'function' ? xpToLevel(authorXp) : null;
        const authorBadge = authorLevel ? `<span class="lb-level-badge">Lv.${authorLevel}</span>` : '';
        const tagBadge = renderTagBadge(post.tag);
        return `
            <div class="post-row" role="listitem">
                <div class="post-title">
                    <a href="post.html?id=${post.id}" aria-label="View post: ${escapeHTML(post.title)}">
                        ${escapeHTML(post.title)}
                    </a>
                    ${tagBadge}
                </div>
                <div class="post-author">
                    <a href="profile.html?user=${authorWallet}" aria-label="View ${escapeHTML(authorUsername)}'s profile">
                        ${escapeHTML(authorUsername)}
                    </a>
                    ${authorBadge}
                </div>
                <div class="post-replies" aria-label="${replyCount} replies">
                    ${replyCount}
                </div>
                <div class="post-activity" aria-label="Last activity: ${lastActivity}">
                    ${lastActivity}
                </div>
            </div>
        `;
    }).join('');

    postList.innerHTML = postHtml;
}

function showErrorState() {
    const postList = document.getElementById('post-list');
    postList.innerHTML = `
        <p style="color:#ff5555;padding:40px;text-align:center;">
            Error loading posts. Please try refreshing the page.
        </p>
    `;
}

// =================================================================================
// --- CREATE POST MODAL ---
// =================================================================================

function openCreatePostModal() {
    const modal = document.getElementById('create-post-modal');
    if (!modal) return;
    document.getElementById('modal-post-title').value = '';
    document.getElementById('modal-post-content').value = '';
    document.querySelectorAll('.emoji-picker-panel').forEach(p => p.style.display = 'none');

    // Populate section dropdown with sections user can access
    const categorySelect = document.getElementById('modal-post-category');
    if (categorySelect && typeof FORUM_SECTIONS !== 'undefined') {
        categorySelect.innerHTML = FORUM_SECTIONS
            .filter(s => currentUserBalance >= s.postMin)
            .map(s => `<option value="${s.id}" ${s.id === currentSection ? 'selected' : ''}>${s.icon} ${s.label}</option>`)
            .join('');
    }

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    document.getElementById('modal-post-title').focus();
}

function closeCreatePostModal() {
    const modal = document.getElementById('create-post-modal');
    if (!modal) return;
    modal.style.display = 'none';
    document.body.style.overflow = '';
}

function modalFormatText(tag) {
    const textarea = document.getElementById('modal-post-content');
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = textarea.value.substring(start, end);
    const replacement = `[${tag}]${selected}[/${tag}]`;
    textarea.value = textarea.value.substring(0, start) + replacement + textarea.value.substring(end);
    textarea.focus();
    textarea.selectionStart = start + `[${tag}]`.length;
    textarea.selectionEnd = textarea.selectionStart + selected.length;
}

async function submitModalPost() {
    const title = document.getElementById('modal-post-title').value.trim();
    const content = document.getElementById('modal-post-content').value.trim();
    const submitBtn = document.querySelector('.modal-submit-btn');
    if (!title) { alert('Please enter a post title'); return; }
    if (!content) { alert('Please enter post content'); return; }
    const userWallet = localStorage.getItem('walletAddress');
    if (!userWallet) { alert('Wallet not connected'); return; }
    submitBtn.textContent = 'Posting...';
    submitBtn.disabled = true;
    try {
        const categorySelect = document.getElementById('modal-post-category');
        const selectedCategory = categorySelect ? categorySelect.value : currentSection;
        const tagSelect = document.getElementById('modal-post-tag');
        const selectedTag = tagSelect && tagSelect.value ? tagSelect.value : null;

        const { error } = await supabaseClient.rpc('create_post', {
            p_wallet_address: userWallet,
            p_title:   title,
            p_content: content,
            p_category: selectedCategory,
            p_tag:     selectedTag
        });
        if (error) throw error;
        closeCreatePostModal();
        await loadForumPosts(currentSection);
    } catch (error) {
        console.error('Error creating post:', error);
        alert(`Failed to create post: ${error.message || 'Please try again.'}`);
    } finally {
        submitBtn.textContent = 'Post';
        submitBtn.disabled = false;
    }
}

// =================================================================================
// --- EMOJI HELPERS ---
// =================================================================================

function toggleEmojiPicker(panelId) {
    const panel = document.getElementById(panelId);
    if (!panel) return;
    const isOpen = panel.style.display !== 'none';
    document.querySelectorAll('.emoji-picker-panel').forEach(p => p.style.display = 'none');
    if (!isOpen) panel.style.display = 'flex';
}

function insertEmoji(inputId, emoji) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = input.value.substring(0, start) + emoji + input.value.substring(end);
    input.focus();
    input.selectionStart = input.selectionEnd = start + emoji.length;
}

// =================================================================================
// --- FILTER CONTROLS (sort + tag) ---
// =================================================================================

function initFilterControls() {
    const sortEl = document.getElementById('forum-sort');
    const tagEl  = document.getElementById('forum-tag');
    if (sortEl) sortEl.value = localStorage.getItem('forum-sort') || 'newest';
    if (tagEl)  tagEl.value  = localStorage.getItem('forum-tag')  || '';
}

function onSortChanged() {
    const sortEl = document.getElementById('forum-sort');
    if (!sortEl) return;
    localStorage.setItem('forum-sort', sortEl.value);
    loadForumPosts(currentSection);
}

function onTagChanged() {
    const tagEl = document.getElementById('forum-tag');
    if (!tagEl) return;
    localStorage.setItem('forum-tag', tagEl.value);
    loadForumPosts(currentSection);
}

// =================================================================================
// --- TAG BADGE RENDERING ---
// =================================================================================

const TAG_META = {
    'crypto':           { icon: '🪙', label: 'Crypto' },
    'diy-homesteading': { icon: '🔨', label: 'DIY / Homesteading' },
    'food-cooking':     { icon: '🍳', label: 'Food & Cooking' },
    'markets':          { icon: '📈', label: 'Markets' },
    'memes':            { icon: '😂', label: 'Memes' },
    'off-topic':        { icon: '💬', label: 'Off-Topic' },
    'politics':         { icon: '🏛️', label: 'Politics' },
    'pop-culture':      { icon: '🎬', label: 'Pop Culture' },
    'shitpost':         { icon: '🤡', label: 'Shitpost' },
    'tech':             { icon: '💻', label: 'Tech' }
};

function renderTagBadge(tag) {
    if (!tag) return '';
    const meta = TAG_META[tag];
    if (!meta) return '';
    return `<span class="post-tag-badge" style="display:inline-block;margin-left:8px;padding:2px 8px;background:rgba(255,85,85,0.1);border:0.5px solid rgba(255,85,85,0.3);border-radius:4px;font-size:0.7rem;color:#ff9999;font-weight:600;vertical-align:middle;">${meta.icon} ${meta.label}</span>`;
}
