/* =============================================================================
   FORUMS PAGE - Community discussion board
   Version: 3.0
   ============================================================================= */

// =================================================================================
// --- INITIALIZATION ---
// =================================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();

    initializeCreatePostButton();
    loadForumPosts();

    // Auto-open create post modal if redirected from profile
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('createpost') === '1') {
        navigateToCreatePost();
    }

    // Re-check wallet state every second for up to 30 seconds
    // Catches wallet connections that happen after page load
    let checks = 0;
    const walletCheckInterval = setInterval(() => {
        checks++;
        const wallet = localStorage.getItem('walletAddress');
        const hasConnectPrompt = document.querySelector('.connect-wallet-prompt');

        if (wallet && hasConnectPrompt) {
            initializeCreatePostButton();
        }

        if (checks >= 30) {
            clearInterval(walletCheckInterval);
        }
    }, 1000);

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

// =================================================================================
// --- CREATE POST BUTTON ---
// =================================================================================

function initializeCreatePostButton() {
    const forumActions = document.getElementById('forum-actions');
    const userWallet = localStorage.getItem('walletAddress');

    if (userWallet) {
        forumActions.innerHTML = `
            <button class="create-post-btn" onclick="navigateToCreatePost()">
                ➕ Create New Post
            </button>
        `;
    } else {
        forumActions.innerHTML = `
            <div class="forum-info-message">
                <button class="connect-wallet-prompt" onclick="openWalletModal()">
                    🔗 Connect Wallet
                </button>
                <span style="margin-left: 10px;">to create posts and join the discussion</span>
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

    const balance = await window.fetchTokenBalance();
    if (balance < GATING_CONFIG.FORUM_POST_MIN) {
        alert(`You need Rebel rank or higher (${GATING_CONFIG.FORUM_POST_MIN.toLocaleString()} $DEBT) to create posts. Current balance: ${balance.toLocaleString()}`);
        return;
    }

    openCreatePostModal();
};

// =================================================================================
// --- DATA LOADING ---
// =================================================================================

async function loadForumPosts() {
    try {
        const { data: posts, error } = await supabaseClient
            .from('posts')
            .select(`
                *,
                author:profiles(username, wallet_address),
                comments(count)
            `)
            .order('created_at', { ascending: false });

        if (error) throw error;

        renderPosts(posts);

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
            <p style="padding: 40px; text-align: center; color: #888;">
                No posts have been created yet. Be the first to start a discussion!
            </p>
        `;
        return;
    }

    const postHtml = posts.map(post => {
        const lastActivity = new Date(post.created_at).toLocaleString();
        const replyCount = post.comments[0]?.count || 0;
        const authorUsername = post.author?.username || 'Unknown';
        const authorWallet = post.author?.wallet_address || '#';

        return `
            <div class="post-row" role="listitem">
                <div class="post-title">
                    <a href="post.html?id=${post.id}" aria-label="View post: ${escapeHTML(post.title)}">
                        ${escapeHTML(post.title)}
                    </a>
                </div>
                <div class="post-author">
                    <a href="profile.html?user=${authorWallet}" aria-label="View ${authorUsername}'s profile">
                        ${escapeHTML(authorUsername)}
                    </a>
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
        <p style="color: #ff5555; padding: 40px; text-align: center;">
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
    // Close any open emoji panels
    document.querySelectorAll('.emoji-picker-panel').forEach(p => p.style.display = 'none');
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
        const { data: profile, error: profileError } = await supabaseClient
            .from('profiles')
            .select('id')
            .eq('wallet_address', userWallet)
            .single();

        if (profileError || !profile) throw new Error('Profile not found. Please create your profile first.');

        const { error } = await supabaseClient
            .from('posts')
            .insert({
                title: title,
                content: content,
                author_id: profile.id
            });

        if (error) throw error;

        closeCreatePostModal();
        await loadForumPosts();

    } catch (error) {
        console.error('Error creating post:', error);
        alert(`Failed to create post: ${error.message}`);
    } finally {
        submitBtn.textContent = 'Post';
        submitBtn.disabled = false;
    }
}

// =================================================================================
// --- EMOJI HELPERS (shared with modal) ---
// =================================================================================

function toggleEmojiPicker(panelId) {
    const panel = document.getElementById(panelId);
    if (!panel) return;
    const isOpen = panel.style.display !== 'none';
    // Close all open panels first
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
