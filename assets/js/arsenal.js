/* =============================================================================
   ARSENAL PAGE - Media Gallery with Lightbox
   ============================================================================= */

document.addEventListener('DOMContentLoaded', async () => {
    await initWallet();

    const filterButtons = document.querySelectorAll('.filter-btn');
    const mediaGrid = document.querySelector('.media-grid');
    const mediaItems = mediaGrid.querySelectorAll('.media-item');

    // --- Sort Grid Items Alphabetically on Load ---
    const sortedItems = Array.from(mediaItems).sort((a, b) => {
        const titleA = a.querySelector('.media-title').textContent.trim().toLowerCase();
        const titleB = b.querySelector('.media-title').textContent.trim().toLowerCase();
        return titleA < titleB ? -1 : titleA > titleB ? 1 : 0;
    });
    sortedItems.forEach(item => mediaGrid.appendChild(item));

    // --- Setup Filter Buttons with Counts ---
    filterButtons.forEach(button => {
        const filter = button.dataset.filter;
        const count = filter === 'all'
            ? mediaItems.length
            : document.querySelectorAll(`.media-item[data-category="${filter}"]`).length;

        if (count > 0) button.textContent += ` (${count})`;

        button.addEventListener('click', () => {
            filterButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            sortedItems.forEach(item => {
                item.style.display =
                    (filter === 'all' || item.dataset.category === filter) ? 'flex' : 'none';
            });
        });
    });

    // --- Lazy Loading (native) ---
    // Remove custom IntersectionObserver - browser native loading="lazy" handles this
    // For items using data-src (custom lazy), keep the observer
    const lazyImages = document.querySelectorAll('img[data-src]');
    if (lazyImages.length > 0) {
        const imgObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.src = img.dataset.src;
                    img.onload = () => img.classList.add('loaded');
                    observer.unobserve(img);
                }
            });
        });
        lazyImages.forEach(img => imgObserver.observe(img));
    }

    // --- Build & Inject Lightbox ---
    buildLightbox();

    // --- Wire up click on every media item ---
    sortedItems.forEach(item => {
       const overlay = item.querySelector('.media-overlay');
       const downloadBtn = item.querySelector('.overlay-btn');

       // Update download button to show text
       if (downloadBtn) {
           downloadBtn.innerHTML = '⬇️ Download';
       }

       // Inject Preview button before download button
       if (overlay && downloadBtn) {
           const previewBtn = document.createElement('button');
           previewBtn.className = 'overlay-btn overlay-preview-btn';
           previewBtn.innerHTML = '▶ Preview';
           previewBtn.addEventListener('click', (e) => {
               e.stopPropagation();
               openLightbox(item);
           });
           overlay.insertBefore(previewBtn, downloadBtn);
       }

    // Also open lightbox when clicking the item background (not buttons)
    item.addEventListener('click', (e) => {
        if (e.target.closest('.overlay-btn')) return;
        openLightbox(item);
    });

    item.style.cursor = 'pointer';
});

    // --- Clipboard helper ---
    window.copyToClipboard = function(elementId) {
        const preElement = document.getElementById(elementId);
        if (!preElement) return;
        navigator.clipboard.writeText(preElement.innerText).then(() => {
            const button = preElement.nextElementSibling;
            const originalText = button.textContent;
            button.textContent = 'Copied!';
            setTimeout(() => { button.textContent = originalText; }, 2000);
        }).catch(() => alert('Failed to copy.'));
    };
});

/* =============================================================================
   LIGHTBOX
   ============================================================================= */

let currentDownloadUrl = '';

function buildLightbox() {
    if (document.getElementById('arsenal-lightbox')) return;

    const lightbox = document.createElement('div');
    lightbox.id = 'arsenal-lightbox';
    lightbox.className = 'arsenal-lightbox';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', 'Media preview');

    lightbox.innerHTML = `
        <div class="lightbox-backdrop"></div>
        <div class="lightbox-container">
            <button class="lightbox-close" aria-label="Close preview">✕</button>
            <div class="lightbox-media" id="lightbox-media"></div>
            <div class="lightbox-footer">
                <p class="lightbox-title" id="lightbox-title"></p>
                <a class="lightbox-download" id="lightbox-download" download target="_blank" rel="noopener noreferrer">
                    ⬇️ Download
                </a>
            </div>
        </div>
    `;

    document.body.appendChild(lightbox);

    // Close on backdrop click
    lightbox.querySelector('.lightbox-backdrop').addEventListener('click', closeLightbox);

    // Close button
    lightbox.querySelector('.lightbox-close').addEventListener('click', closeLightbox);

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeLightbox();
    });
}

function openLightbox(item) {
    const lightbox = document.getElementById('arsenal-lightbox');
    const mediaContainer = document.getElementById('lightbox-media');
    const titleEl = document.getElementById('lightbox-title');
    const downloadEl = document.getElementById('lightbox-download');

    const category = item.dataset.category;
    const title = item.querySelector('.media-title').textContent.trim();
    const downloadBtn = item.querySelector('a.overlay-btn');
    const downloadUrl = downloadBtn ? downloadBtn.href : '';

    // Clear previous content
    mediaContainer.innerHTML = '';

    if (category === 'video') {
        // Videos: use the download URL (mp4) as source
        const video = document.createElement('video');
        video.src = downloadUrl.replace('fl_attachment/', '');
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.className = 'lightbox-video';
        mediaContainer.appendChild(video);

    } else if (category === 'gif') {
        // GIFs: check if it's a video element or img
        const existingVideo = item.querySelector('video');
        const existingImg = item.querySelector('img[data-src], img.loaded');

        if (existingVideo) {
            const video = document.createElement('video');
            video.src = existingVideo.src;
            video.autoplay = true;
            video.loop = true;
            video.muted = true;
            video.playsInline = true;
            video.className = 'lightbox-video';
            mediaContainer.appendChild(video);
        } else {
            const src = existingImg?.src || existingImg?.dataset?.src || '';
            const img = document.createElement('img');
            img.src = src;
            img.alt = title;
            img.className = 'lightbox-image';
            mediaContainer.appendChild(img);
        }

    } else {
        // Images and memes
        const existingImg = item.querySelector('img[data-src], img.loaded');
        const src = existingImg?.src || existingImg?.dataset?.src || '';
        const img = document.createElement('img');
        img.src = src;
        img.alt = title;
        img.className = 'lightbox-image';
        mediaContainer.appendChild(img);
    }

    // Set title and download
    titleEl.textContent = title;
    downloadEl.href = downloadUrl;
    downloadEl.download = title;

    // Show lightbox
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeLightbox() {
    const lightbox = document.getElementById('arsenal-lightbox');
    if (!lightbox) return;

    // Stop any playing video
    const video = lightbox.querySelector('video');
    if (video) {
        video.pause();
        video.src = '';
    }

    lightbox.classList.remove('active');
    document.body.style.overflow = '';
}
