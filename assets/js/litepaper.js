/* =============================================================================
   LITEPAPER PAGE - Mobile navigation and page interactions
   Version: 2.0 (Optimized)
   ============================================================================= */

// =================================================================================
// --- INITIALIZATION ---
// =================================================================================

/**
 * Initialize litepaper page functionality
 * Currently handles mobile menu setup
 */
document.addEventListener('DOMContentLoaded', async () => {
    // Initialize wallet manager first
    await initWallet();
    
    // Mobile menu is initialized via onclick handlers in HTML
    // No additional initialization needed at this time
    
    // Future enhancements could include:
    // - Smooth scrolling to sections
    // - Table of contents navigation
    // - Copy-to-clipboard for contract address
    // - Reading progress indicator
});

// =================================================================================
// --- TABLE OF CONTENTS ---
// =================================================================================

function toggleTOC() {
    const list = document.getElementById('toc-list');
    const arrow = document.getElementById('toc-arrow');
    const isOpen = list.classList.contains('open');

    if (isOpen) {
        list.classList.remove('open');
        arrow.classList.remove('open');
    } else {
        list.classList.add('open');
        arrow.classList.add('open');
    }
}

function closeTOC() {
    const list = document.getElementById('toc-list');
    const arrow = document.getElementById('toc-arrow');
    list.classList.remove('open');
    arrow.classList.remove('open');
}
