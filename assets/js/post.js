/* =============================================================================
   POST PAGE - Individual post viewing and interaction
   ============================================================================= */

// =================================================================================
// --- CONFIGURATION & INITIALIZATION ---
// =================================================================================

// Global state
let loggedInUserProfile = null;
let currentPostData = null;

// Emoji set
const FORUM_EMOJIS = [
    '🔥','💀','🚀','💎','🤝','👀','😂','💯','🧠','⚡',
    '🛡️','⚔️','🏴','📢','🎯','👑','🌊','💸','🤡','🙏'
];

// =================================================================================
// --- UTILITY FUNCTIONS ---
// =================================================================================

function getPostIdFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('id');
}

function isPostOwner() {
    return loggedInUserProfile &&
           currentPostData &&
           loggedInUserProfile.id === currentPostData.author.id;
}

// =================================================================================
// --- MAIN INITIALIZATION ---
// =================================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();
    await fetchAllUsers();
    loadPostData();

    // If the wallet disconnects while on a post, kick to the same gate
    // forums.html shows. Post content can't be read without a connected wallet.
    window.addEventListener('walletDisconnected', () => {
        showPostWalletGate();
    });

    // If a wallet connects (including switching accounts) while on a post,
    // reload the post data so gated content re-evaluates correctly.
    window.addEventListener('walletConnected', () => {
        loadPostData();
    });

    // Close emoji panels when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.emoji-toggle-btn') && !e.target.closest('.emoji-picker-panel')) {
            document.querySelectorAll('.emoji-picker-panel').forEach(p => p.style.display = 'none');
        }
    });
});

function showPostWalletGate() {
    const postContainer = document.getElementById('post-container');
    if (!postContainer) return;
    postContainer.setAttribute('aria-busy', 'false');
    postContainer.innerHTML = `
        <div style="text-align:center;padding:60px 20px;">
            <div style="font-size:2.5rem;margin-bottom:16px;">🔒</div>
            <h2 style="color:#ff5555;margin-bottom:10px;">Connect your wallet</h2>
            <p style="color:#888;margin-bottom:24px;max-width:400px;margin-left:auto;margin-right:auto;">
                You need a connected wallet to view posts. Connect to continue.
            </p>
            <button class="cta-button" onclick="document.getElementById('wallet-connect-btn')?.click()">
                Connect Wallet
            </button>
            <a href="forums.html" class="cta-button" style="background:transparent;border:0.5px solid rgba(255,255,255,0.15);margin-left:10px;">
                Back to Forums
            </a>
        </div>
    `;
}

// =================================================================================
// --- DATA LOADING ---
// =================================================================================

async function loadPostData() {
    showLoadingState();

    const postId = getPostIdFromUrl();

    if (!postId) {
        showNoPostIdState();
        return;
    }

    await Promise.all([
        loadLoggedInUserProfile(),
        fetchAllUsers()
    ]);

    try {
        const postData = await fetchPostData(postId);

        if (!postData) {
            showPostNotFoundState();
            return;
        }

        currentPostData = postData;

        // Gate check — if post belongs to a restricted section, verify viewer has access
        if (typeof FORUM_SECTIONS !== 'undefined' && postData.category && postData.category !== 'general') {
            const section = FORUM_SECTIONS.find(s => s.id === postData.category);
            if (section) {
                let viewerBalance = 0;
                if (window.isWalletConnected && window.isWalletConnected()) {
                    viewerBalance = await window.fetchTokenBalance();
                }
                if (viewerBalance < section.readMin) {
                    showLockedPostState(section);
                    return;
                }
            }
        }

        renderPost(postData);

    } catch (error) {
        console.error('Error fetching post data:', error);
        showErrorState();
    }
}

async function loadLoggedInUserProfile() {
    const loggedInUserWallet = localStorage.getItem('walletAddress');
    if (!loggedInUserWallet) return;

    try {
        const { data } = await supabaseClient
            .from('profiles')
            .select('*')
            .eq('wallet_address', loggedInUserWallet)
            .single();

        if (data) loggedInUserProfile = data;
    } catch (error) {
        console.error('Error loading logged-in user profile:', error);
    }
}

async function fetchPostData(postId) {
    const { data, error } = await supabaseClient
        .from('posts')
        .select(`
            *,
            author:profiles(*, token_rank),
            comments(*, profiles(*, token_rank)),
            post_votes(*)
        `)
        .eq('id', postId)
        .single();

    if (error) throw error;
    return data;
}

// =================================================================================
// --- UI STATE FUNCTIONS ---
// =================================================================================

function showLoadingState() {
    const postContainer = document.getElementById('post-container');
    postContainer.setAttribute('aria-busy', 'true');
    postContainer.innerHTML = '<div class="loading-container"><p>Loading post...</p></div>';
}

function showNoPostIdState() {
    const postContainer = document.getElementById('post-container');
    postContainer.setAttribute('aria-busy', 'false');
    postContainer.innerHTML = `
        <div class="error-container">
            <h2>Post Not Found</h2>
            <p>No post ID was provided in the URL.</p>
        </div>
    `;
}

function showPostNotFoundState() {
    const postContainer = document.getElementById('post-container');
    postContainer.setAttribute('aria-busy', 'false');
    postContainer.innerHTML = `
        <div class="error-container">
            <h2>Post Not Found</h2>
            <p>This post does not exist or has been deleted.</p>
        </div>
    `;
}

function showErrorState() {
    const postContainer = document.getElementById('post-container');
    postContainer.setAttribute('aria-busy', 'false');
    postContainer.innerHTML = `
        <div class="error-container">
            <h2>Error</h2>
            <p>This post could not be loaded. Please try again later.</p>
        </div>
    `;
}

function showLockedPostState(section) {
    const postContainer = document.getElementById('post-container');
    postContainer.setAttribute('aria-busy', 'false');
    postContainer.innerHTML = `
        <div style="text-align:center;padding:60px 20px;">
            <div style="font-size:2.5rem;margin-bottom:16px;">🔒</div>
            <h2 style="color:#ff5555;margin-bottom:10px;">${section.icon} ${section.label}</h2>
            <p style="color:#888;margin-bottom:8px;max-width:400px;margin-left:auto;margin-right:auto;">
                ${section.description}
            </p>
            <p style="color:#666;font-size:0.85rem;margin-bottom:24px;">
                Requires <strong style="color:#ff5555;">${section.rankRequired} rank</strong>
                — hold at least ${section.readMin.toLocaleString()} $DEBT to read this post
            </p>
            <a
                href="https://raydium.io/swap/?inputMint=So11111111111111111111111111111111111111112&amp;outputMint=9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump"
                target="_blank"
                rel="noopener noreferrer"
                class="cta-button"
                style="margin-right:10px;"
            >
                Get $DEBT
            </a>
            <a href="forums.html" class="cta-button" style="background:transparent;border:0.5px solid rgba(255,255,255,0.15);">
                Back to Forums
            </a>
        </div>
    `;
}

// =================================================================================
// --- RENDERING FUNCTIONS ---
// =================================================================================

function renderPost(post) {
    const postContainer = document.getElementById('post-container');
    postContainer.setAttribute('aria-busy', 'false');

    document.title = `${escapeHTML(post.title)} - Debt Culture`;

    const isOwner = isPostOwner();

    const html = `
        <div class="post-item">
            ${renderPostHeader(post)}
            ${renderPostBody(post)}
            ${renderCommentsSection(post, isOwner)}
            ${renderCommentForm(post)}
        </div>
    `;

    postContainer.innerHTML = html;
}

function renderPostHeader(post) {
    const pfpHtml = post.author.pfp_url
        ? `<img src="${post.author.pfp_url}" alt="${post.author.username}" class="post-author-pfp">`
        : '<div class="post-author-pfp-placeholder"></div>';

    const postDate = new Date(post.created_at).toLocaleString();
    const editedDate = post.updated_at
        ? `<span class="post-edited-date"> • Edited: ${new Date(post.updated_at).toLocaleString()}</span>`
        : '';

    return `
        <div class="post-header">
            ${pfpHtml}
            <div class="post-author-info">
                <a href="profile.html?user=${post.author.wallet_address}" class="post-author-name footer-link">
                    ${post.author.username}
                </a>
                <span class="comment-rank" style="color: ${RANK_TIERS.find(t => t.rank === (post.author.token_rank || 'Civilian'))?.color || '#666666'};">◈ ${post.author.token_rank || 'Civilian'}</span>
                <small class="post-timestamp">${postDate}${editedDate}</small>
            </div>
        </div>
    `;
}

function renderPostBody(post) {
    const processedContent = parseUserTags(parseFormatting(post.content));
    const voteHtml = renderVoteSection(post);
    const isOwner = isPostOwner();

    const ownerActionsHtml = isOwner ? `
        <div class="post-owner-actions">
            <button class="post-edit-btn" onclick="showEditPostForm(${post.id})">✏️ Edit Post</button>
            <button class="post-delete-btn" onclick="deletePost(${post.id})">🗑️ Delete Post</button>
        </div>
    ` : '';

    return `
        <div class="post-body" id="post-body-${post.id}">
            <h1 class="post-title" id="post-title-display-${post.id}">${escapeHTML(post.title)}</h1>
            <p class="post-content" id="post-content-display-${post.id}">${processedContent}</p>
            ${voteHtml}
            ${ownerActionsHtml}
        </div>
    `;
}

function renderVoteSection(post) {
    const voteTotal = post.post_votes.reduce((acc, vote) => acc + vote.vote_type, 0);

    if (!loggedInUserProfile) {
        return `
            <div class="vote-container">
                <span class="vote-count">${voteTotal} points</span>
            </div>
        `;
    }

    const userVote = post.post_votes.find(v => v.user_id === loggedInUserProfile.id);
    const upvoteClass = userVote && userVote.vote_type === 1 ? 'vote-btn up active' : 'vote-btn up';
    const downvoteClass = userVote && userVote.vote_type === -1 ? 'vote-btn down active' : 'vote-btn down';

    return `
        <div class="vote-container">
            <button onclick="handleVote(${post.id}, 1)" class="${upvoteClass}" aria-label="Upvote">👍</button>
            <span class="vote-count">${voteTotal}</span>
            <button onclick="handleVote(${post.id}, -1)" class="${downvoteClass}" aria-label="Downvote">👎</button>
        </div>
    `;
}

function renderCommentsSection(post, isOwner) {
    const commentTree = buildCommentTree(post.comments);
    const commentsHtml = renderCommentsHtml(commentTree, post.id, isOwner, loggedInUserProfile);

    if (!commentsHtml) {
        return `
            <div class="comments-section">
                <p class="comments-empty">No comments yet. Be the first to comment!</p>
            </div>
        `;
    }

    return `<div class="comments-section">${commentsHtml}</div>`;
}

function renderCommentForm(post) {
    if (!loggedInUserProfile) return '';

    const balance = window.getCachedTokenBalance() || 0;
    if (balance < GATING_CONFIG.FORUM_COMMENT_MIN) {
        return `
            <div class="comment-form-locked">
                <div class="comment-form-locked-inner">
                    <span class="comment-lock-icon">🔒</span>
                    <p class="comment-lock-text">Commenting requires <strong>Initiate rank</strong> or higher</p>
                    <p class="comment-lock-sub">${GATING_CONFIG.FORUM_COMMENT_MIN.toLocaleString()} $DEBT minimum</p>
                </div>
            </div>
        `;
    }

    const emojiButtons = FORUM_EMOJIS.map(emoji =>
        `<button type="button" class="emoji-btn" onclick="insertEmoji('comment-input-${post.id}', '${emoji}')">${emoji}</button>`
    ).join('');

    return `
        <div class="add-comment-form">
            <div class="comment-form-toolbar">
                <button type="button" class="comment-format-btn" onclick="commentFormatText('b', 'comment-input-${post.id}')" title="Bold"><b>B</b></button>
                <button type="button" class="comment-format-btn" onclick="commentFormatText('i', 'comment-input-${post.id}')" title="Italic"><em>I</em></button>
                <button type="button" class="comment-format-btn" onclick="commentFormatText('u', 'comment-input-${post.id}')" title="Underline"><u>U</u></button>
                <div class="comment-emoji-wrap">
                    <button type="button" class="emoji-toggle-btn" onclick="toggleEmojiPicker('comment-emoji-panel-${post.id}')" title="Emoji">😊</button>
                    <div class="emoji-picker-panel" id="comment-emoji-panel-${post.id}" style="display:none;">
                        ${emojiButtons}
                    </div>
                </div>
            </div>
            <textarea
                id="comment-input-${post.id}"
                placeholder="Add a comment..."
                class="comment-input comment-textarea"
                rows="4"
            ></textarea>
            <button onclick="submitComment(${post.id})" class="cta-button comment-submit">Submit</button>
        </div>
    `;
}

// =================================================================================
// --- EMOJI & FORMAT HELPERS ---
// =================================================================================

function insertEmoji(inputId, emoji) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = input.value.substring(0, start) + emoji + input.value.substring(end);
    input.focus();
    input.selectionStart = input.selectionEnd = start + emoji.length;
}

function toggleEmojiPicker(panelId) {
    const panel = document.getElementById(panelId);
    if (!panel) return;
    const isOpen = panel.style.display !== 'none';
    document.querySelectorAll('.emoji-picker-panel').forEach(p => p.style.display = 'none');
    if (!isOpen) panel.style.display = 'flex';
}

function commentFormatText(tag, inputId) {
    const textarea = document.getElementById(inputId);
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

// =================================================================================
// --- POST OWNER ACTIONS ---
// =================================================================================

function showEditPostForm(postId) {
    const post = currentPostData;
    if (!post) return;

    const titleEl = document.getElementById(`post-title-display-${postId}`);
    const contentEl = document.getElementById(`post-content-display-${postId}`);
    const actionsEl = document.querySelector('.post-owner-actions');

    if (!titleEl || !contentEl) return;

    titleEl.style.display = 'none';
    contentEl.style.display = 'none';
    actionsEl.style.display = 'none';

    const editForm = document.createElement('div');
    editForm.className = 'edit-post-form';
    editForm.id = 'edit-post-form';
    editForm.innerHTML = `
        <input type="text" id="edit-post-title-${postId}" class="edit-post-title-input" value="${escapeHTML(post.title)}">
        <div class="create-post-toolbar">
            <button type="button" onclick="editPostFormatText('b')"><b>B</b></button>
            <button type="button" onclick="editPostFormatText('i')"><em>I</em></button>
            <button type="button" onclick="editPostFormatText('u')"><u>U</u></button>
        </div>
        <textarea id="edit-post-content-${postId}" class="edit-post-content-input" rows="10">${post.content}</textarea>
        <div class="edit-post-actions">
            <button class="modal-cancel-btn" onclick="cancelEditPost(${postId})">Cancel</button>
            <button class="modal-submit-btn" onclick="saveEditPost(${postId})">Save Changes</button>
        </div>
    `;

    titleEl.parentNode.insertBefore(editForm, titleEl);
}

function cancelEditPost(postId) {
    const editForm = document.getElementById('edit-post-form');
    if (editForm) editForm.remove();
    document.getElementById(`post-title-display-${postId}`).style.display = '';
    document.getElementById(`post-content-display-${postId}`).style.display = '';
    document.querySelector('.post-owner-actions').style.display = '';
}

function editPostFormatText(tag) {
    const postId = currentPostData.id;
    const textarea = document.getElementById(`edit-post-content-${postId}`);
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

async function saveEditPost(postId) {
    const title = document.getElementById(`edit-post-title-${postId}`).value.trim();
    const content = document.getElementById(`edit-post-content-${postId}`).value.trim();
    const saveBtn = document.querySelector('.modal-submit-btn');
    if (!title) { alert('Title cannot be empty'); return; }
    if (!content) { alert('Content cannot be empty'); return; }
    saveBtn.textContent = 'Saving...';
    saveBtn.disabled = true;
    try {
        const { error } = await supabaseClient.rpc('update_post', {
            p_wallet_address: localStorage.getItem('walletAddress'),
            p_post_id: postId,
            p_title:   title,
            p_content: content
        });
        if (error) throw error;
        await loadPostData();
    } catch (error) {
        console.error('Error updating post:', error);
        alert(`Failed to update post: ${error.message || 'Please try again.'}`);
        saveBtn.textContent = 'Save Changes';
        saveBtn.disabled = false;
    }
}

async function deletePost(postId) {
    if (!loggedInUserProfile) {
        alert('Please connect your wallet first');
        return;
    }
    if (!confirm('Are you sure you want to delete this post? This cannot be undone.')) {
        return;
    }
    try {
        const { error } = await supabaseClient.rpc('delete_post', {
            p_wallet_address: localStorage.getItem('walletAddress'),
            p_post_id: postId
        });
        if (error) throw error;
        window.location.href = 'forums.html';
    } catch (error) {
        console.error('Error deleting post:', error);
        alert(`Failed to delete post: ${error.message || 'Please try again.'}`);
    }
}
