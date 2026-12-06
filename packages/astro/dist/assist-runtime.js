import { initInspector, startVisualElementPicker } from './inspector-core.js';
import { initQuickEditDrawer } from './client.js';
export function setupAssistPill() {
    const container = document.getElementById('slotwire-assist-container');
    const bubble = document.getElementById('slotwire-assist-bubble');
    const modal = document.getElementById('slotwire-inspector-modal');
    const dragHandle = document.getElementById('sw-pill-drag');
    const countBadge = document.getElementById('sw-slot-count');
    if (container) {
        const adminUrl = container.dataset.adminUrl || '/admin';
        initQuickEditDrawer({ adminUrl });
    }
    if (!container || !bubble || !modal)
        return;
    if (bubble.dataset.swInitialized === 'true')
        return;
    bubble.dataset.swInitialized = 'true';
    bubble.style.display = '';
    const adminUrl = container.dataset.adminUrl || '/admin';
    const provider = container.dataset.provider || 'cms';
    const envTag = container.dataset.envTag || 'DEV';
    let isLockedOpen = false;
    let isDragging = false;
    let hoverTimer = null;
    let hideTimer = null;
    // 1. Position Modal anchored directly to floating pill (never skewed or off-screen)
    function updateModalPosition() {
        if (!modal || !bubble)
            return;
        const margin = 12;
        const modalWidth = Math.min(480, window.innerWidth - margin * 2);
        const bubbleRect = bubble.getBoundingClientRect();
        modal.style.width = `${modalWidth}px`;
        modal.style.transform = 'translateY(0)';
        // Horizontal Anchoring relative to pill
        const isRightAligned = bubbleRect.left + bubbleRect.width / 2 > window.innerWidth / 2;
        if (isRightAligned) {
            const rightOffset = Math.max(margin, Math.min(window.innerWidth - modalWidth - margin, window.innerWidth - bubbleRect.right));
            modal.style.right = `${rightOffset}px`;
            modal.style.left = 'auto';
        }
        else {
            const leftOffset = Math.max(margin, Math.min(window.innerWidth - modalWidth - margin, bubbleRect.left));
            modal.style.left = `${leftOffset}px`;
            modal.style.right = 'auto';
        }
        // Vertical Anchoring relative to pill (prefer above pill if in bottom half)
        const isBottomAligned = bubbleRect.top + bubbleRect.height / 2 > window.innerHeight / 2;
        if (isBottomAligned) {
            const bottomOffset = window.innerHeight - bubbleRect.top + 10;
            modal.style.bottom = `${bottomOffset}px`;
            modal.style.top = 'auto';
            const maxAvailableH = bubbleRect.top - margin - 10;
            modal.style.maxHeight = `${Math.max(260, Math.round(maxAvailableH))}px`;
        }
        else {
            const topOffset = bubbleRect.bottom + 10;
            modal.style.top = `${topOffset}px`;
            modal.style.bottom = 'auto';
            const maxAvailableH = window.innerHeight - bubbleRect.bottom - margin - 10;
            modal.style.maxHeight = `${Math.max(260, Math.round(maxAvailableH))}px`;
        }
    }
    function openInspector() {
        clearTimeout(hideTimer);
        clearTimeout(hoverTimer);
        updateModalPosition();
        modal?.classList.add('sw-open');
    }
    function scheduleCloseInspector() {
        if (isLockedOpen)
            return;
        clearTimeout(hoverTimer);
        hideTimer = setTimeout(() => {
            if (!isLockedOpen) {
                modal?.classList.remove('sw-open');
            }
        }, 280);
    }
    function closeInspectorImmediately() {
        isLockedOpen = false;
        clearTimeout(hoverTimer);
        clearTimeout(hideTimer);
        modal?.classList.remove('sw-open');
    }
    // 2. Deliberate Hover Trigger with 280ms threshold (Prevents Accidental Triggers)
    bubble.addEventListener('mouseenter', (e) => {
        if (isDragging || isLockedOpen)
            return;
        if (e.target.closest('#sw-pill-drag'))
            return;
        clearTimeout(hideTimer);
        hoverTimer = setTimeout(() => {
            if (!isDragging) {
                openInspector();
            }
        }, 280);
    });
    bubble.addEventListener('mouseleave', () => {
        clearTimeout(hoverTimer);
        scheduleCloseInspector();
    });
    modal.addEventListener('mouseenter', () => {
        clearTimeout(hideTimer);
    });
    modal.addEventListener('mouseleave', () => {
        scheduleCloseInspector();
    });
    // 3. Click Triggers (Lock / Unlock open)
    bubble.addEventListener('click', (e) => {
        if (e.target.closest('#sw-pill-drag'))
            return;
        clearTimeout(hoverTimer);
        isLockedOpen = !isLockedOpen;
        if (isLockedOpen) {
            openInspector();
        }
        else {
            closeInspectorImmediately();
        }
    });
    // 4. Drag & Drop Repositioning
    let dragStartX = 0;
    let dragStartY = 0;
    let bubbleInitialLeft = 0;
    let bubbleInitialTop = 0;
    const savedPos = localStorage.getItem('slotwire_pill_pos');
    if (savedPos) {
        try {
            const { top, left } = JSON.parse(savedPos);
            bubble.style.top = `${top}px`;
            bubble.style.left = `${left}px`;
            bubble.style.bottom = 'auto';
            bubble.style.right = 'auto';
        }
        catch { }
    }
    if (dragHandle) {
        dragHandle.addEventListener('mouseenter', () => {
            clearTimeout(hoverTimer);
        });
        dragHandle.addEventListener('mousedown', (e) => {
            isDragging = true;
            clearTimeout(hoverTimer);
            if (!isLockedOpen) {
                closeInspectorImmediately();
            }
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            const rect = bubble.getBoundingClientRect();
            bubbleInitialLeft = rect.left;
            bubbleInitialTop = rect.top;
            bubble.style.bottom = 'auto';
            bubble.style.right = 'auto';
            bubble.style.left = `${bubbleInitialLeft}px`;
            bubble.style.top = `${bubbleInitialTop}px`;
            document.body.style.userSelect = 'none';
            e.preventDefault();
            e.stopPropagation();
        });
        document.addEventListener('mousemove', (e) => {
            if (!isDragging)
                return;
            const dx = e.clientX - dragStartX;
            const dy = e.clientY - dragStartY;
            const newLeft = Math.max(12, Math.min(window.innerWidth - bubble.offsetWidth - 12, bubbleInitialLeft + dx));
            const newTop = Math.max(12, Math.min(window.innerHeight - bubble.offsetHeight - 12, bubbleInitialTop + dy));
            bubble.style.left = `${newLeft}px`;
            bubble.style.top = `${newTop}px`;
            updateModalPosition();
        });
        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                document.body.style.userSelect = '';
                const rect = bubble.getBoundingClientRect();
                localStorage.setItem('slotwire_pill_pos', JSON.stringify({ top: Math.round(rect.top), left: Math.round(rect.left) }));
                updateModalPosition();
            }
        });
    }
    // 5. Initialize Shared Inspector Inside Modal
    const siteId = container.dataset.siteId || '';
    initInspector(modal, {
        adminUrl,
        envTag,
        provider,
        siteId,
        showCloseBtn: true,
        showRequestSlotBtn: true,
        onRequestSlot: () => {
            closeInspectorImmediately();
            startVisualElementPicker(() => {
                openInspector();
            });
        },
        onClose: () => {
            closeInspectorImmediately();
        },
        onSlotCountChange: (count) => {
            if (countBadge)
                countBadge.textContent = String(count);
        },
    });
    window.addEventListener('resize', () => {
        if (modal.classList.contains('sw-open')) {
            updateModalPosition();
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeInspectorImmediately();
        }
    });
    document.addEventListener('click', (e) => {
        if (isLockedOpen &&
            modal.classList.contains('sw-open') &&
            !modal.contains(e.target) &&
            !bubble.contains(e.target)) {
            closeInspectorImmediately();
        }
    });
}
//# sourceMappingURL=assist-runtime.js.map