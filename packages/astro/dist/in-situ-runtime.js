export function initSlotWireInSitu() {
    const cornerClasses = ['sw-pos-tr', 'sw-pos-br', 'sw-pos-bl', 'sw-pos-tl'];
    // 1. Sync Overlays Visibility
    const isHidden = sessionStorage.getItem('slotwire_hide_overlays') === 'true';
    if (isHidden) {
        document.documentElement.classList.add('slotwire-hide-overlays');
        if (!document.getElementById('sw-hide-style')) {
            const style = document.createElement('style');
            style.id = 'sw-hide-style';
            style.textContent = `
        .slotwire-hide-overlays .slotwire-ghost-card {
          border: none !important;
          background: transparent !important;
          margin: 0 !important;
          padding: 0 !important;
          box-shadow: none !important;
        }
        .slotwire-hide-overlays .sw-ghost-header,
        .slotwire-hide-overlays .sw-ghost-context-row,
        .slotwire-hide-overlays .sw-ghost-explainer-box,
        .slotwire-hide-overlays .slotwire-in-situ-badge,
        .slotwire-hide-overlays .slotwire-composite-popover {
          display: none !important;
        }
        .slotwire-hide-overlays .sw-ghost-fallback {
          border-top: none !important;
          margin-top: 0 !important;
          padding-top: 0 !important;
          opacity: 1 !important;
        }
        .slotwire-hide-overlays .slotwire-slot-container {
          outline: none !important;
        }
        .slotwire-hide-overlays .slotwire-ghost-card[data-slotwire-has-fallback="false"] {
          display: none !important;
        }
      `;
            document.head.appendChild(style);
        }
    }
    // 2. Setup Badges
    document.querySelectorAll('.slotwire-in-situ-badge').forEach((badge) => {
        if (badge.dataset.slotwireBound === 'true')
            return;
        badge.dataset.slotwireBound = 'true';
        const slotKey = badge.dataset.slotKey || '';
        if (slotKey) {
            const savedCorner = sessionStorage.getItem(`sw_pos_${slotKey}`);
            if (savedCorner && cornerClasses.includes(savedCorner)) {
                badge.classList.remove(...cornerClasses);
                badge.classList.add(savedCorner);
            }
        }
        if (slotKey && sessionStorage.getItem(`sw_min_${slotKey}`) === 'true') {
            badge.classList.add('is-minimized');
        }
        const minBtn = badge.querySelector('.slotwire-badge-minimize-btn');
        const expandPill = badge.querySelector('.slotwire-badge-minimized-pill');
        minBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            badge.classList.add('is-minimized');
            if (slotKey)
                sessionStorage.setItem(`sw_min_${slotKey}`, 'true');
        });
        expandPill?.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            badge.classList.remove('is-minimized');
            if (slotKey)
                sessionStorage.setItem(`sw_min_${slotKey}`, 'false');
        });
        const dragHandle = badge.querySelector('.slotwire-badge-drag');
        if (dragHandle) {
            let isDragging = false;
            let startX = 0;
            let startY = 0;
            let initialLeft = 0;
            let initialTop = 0;
            const onMouseDown = (e) => {
                e.preventDefault();
                e.stopPropagation();
                isDragging = true;
                startX = e.clientX;
                startY = e.clientY;
                const rect = badge.getBoundingClientRect();
                const containerRect = badge.parentElement?.getBoundingClientRect() || { left: 0, top: 0 };
                initialLeft = rect.left - containerRect.left;
                initialTop = rect.top - containerRect.top;
                badge.classList.remove(...cornerClasses);
                badge.style.right = 'auto';
                badge.style.bottom = 'auto';
                badge.style.left = `${initialLeft}px`;
                badge.style.top = `${initialTop}px`;
                const onMouseMove = (moveEvent) => {
                    if (!isDragging)
                        return;
                    const dx = moveEvent.clientX - startX;
                    const dy = moveEvent.clientY - startY;
                    badge.style.left = `${initialLeft + dx}px`;
                    badge.style.top = `${initialTop + dy}px`;
                };
                const onMouseUp = () => {
                    isDragging = false;
                    window.removeEventListener('mousemove', onMouseMove);
                    window.removeEventListener('mouseup', onMouseUp);
                };
                window.addEventListener('mousemove', onMouseMove);
                window.addEventListener('mouseup', onMouseUp);
            };
            dragHandle.addEventListener('mousedown', onMouseDown);
        }
    });
}
//# sourceMappingURL=in-situ-runtime.js.map