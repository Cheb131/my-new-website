(function () {
    const STORAGE_KEY = 'tqsSelectedSkills';

    function loadSavedSkills() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveSkills(list) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch {
            // Bỏ qua nếu trình duyệt chặn localStorage
        }
    }

    function extractItemsFromDom(container) {
        return Array.from(container.querySelectorAll('.selected-item')).map(el => {
            const clone = el.cloneNode(true);
            clone.querySelectorAll('.delete-btn').forEach(b => b.remove());
            return {
                html: clone.innerHTML.trim(),
                borderColor: el.style.borderLeftColor || ''
            };
        });
    }

    function renderSavedIntoContainer(container, list, onDelete) {
        container.innerHTML = '';
        if (!list.length) {
            container.innerHTML = '<div class="empty-msg">Chưa có kỹ năng nào được chọn. Hãy vào trang Kỹ năng để chọn.</div>';
            return;
        }
        list.forEach((entry, idx) => {
            const item = document.createElement('div');
            item.className = 'selected-item';
            if (entry.borderColor) item.style.borderLeftColor = entry.borderColor;
            item.innerHTML = entry.html || '';
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'delete-btn';
            delBtn.textContent = '✖';
            delBtn.addEventListener('click', () => onDelete(idx));
            item.appendChild(delBtn);
            container.appendChild(item);
        });
    }

    function initSelectedDock() {
        if (document.getElementById('selectedDock')) return;

        const existingList = document.getElementById('selectedList');
        const isSkillPage = Boolean(existingList);
        const oldBox = existingList
            ? existingList.closest('.selected-panel, .selected-section, .selected-skills')
            : null;

        const style = document.createElement('style');
        style.id = 'selected-dock-style';
        style.textContent = `
            .sel-dock {
                position: fixed;
                right: 18px;
                bottom: 18px;
                z-index: 950;
                display: flex;
                flex-direction: column;
                align-items: flex-end;
                gap: 10px;
                font-family: system-ui, -apple-system, sans-serif;
            }

            .sel-dock-toggle {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 10px 16px;
                border-radius: 999px;
                border: 1.5px solid #ffcc00;
                background: rgba(22, 16, 14, 0.96);
                color: #ffcc00;
                font-weight: 700;
                font-size: 13.5px;
                cursor: pointer;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.65);
                backdrop-filter: blur(8px);
                transition: transform 0.16s ease, background 0.16s ease;
            }

            .sel-dock-toggle:hover {
                transform: translateY(-2px);
                background: rgba(40, 28, 22, 0.98);
            }

            .sel-dock-toggle.pulse {
                animation: selDockPulse 0.45s ease;
            }

            @keyframes selDockPulse {
                0% { transform: scale(1); }
                50% { transform: scale(1.08); box-shadow: 0 0 18px rgba(255, 204, 0, 0.65); }
                100% { transform: scale(1); }
            }

            .sel-dock-badge {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-width: 22px;
                height: 22px;
                padding: 0 6px;
                border-radius: 999px;
                background: #ffcc00;
                color: #120d0c;
                font-size: 12px;
                font-weight: 800;
                box-sizing: border-box;
            }

            .sel-dock-panel {
                width: 340px;
                max-width: calc(100vw - 28px);
                max-height: 62vh;
                display: none;
                flex-direction: column;
                background: rgba(20, 15, 13, 0.97);
                border: 1px solid rgba(255, 204, 0, 0.55);
                border-radius: 14px;
                box-shadow: 0 14px 36px rgba(0, 0, 0, 0.78);
                overflow: hidden;
                backdrop-filter: blur(10px);
            }

            .sel-dock.open .sel-dock-panel {
                display: flex;
            }

            .sel-dock-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 10px 14px;
                background: #271e1a;
                border-bottom: 1px solid rgba(255, 204, 0, 0.3);
                color: #ffcc00;
                font-size: 13.5px;
                font-weight: 700;
                gap: 8px;
            }

            .sel-dock-actions {
                display: flex;
                align-items: center;
                gap: 6px;
            }

            .sel-dock-close,
            .sel-dock-clear {
                background: transparent;
                border: 1px solid rgba(255, 204, 0, 0.4);
                color: #ffcc00;
                border-radius: 6px;
                padding: 2px 8px;
                font-size: 12px;
                cursor: pointer;
            }

            .sel-dock-clear {
                border-color: rgba(239, 68, 68, 0.5);
                color: #f87171;
            }

            .sel-dock-close:hover {
                background: rgba(255, 204, 0, 0.15);
            }

            .sel-dock-clear:hover {
                background: rgba(239, 68, 68, 0.15);
            }

            .sel-dock-body {
                padding: 10px 12px;
                overflow-y: auto;
                max-height: calc(62vh - 46px);
                text-align: left;
                color: #ece4da;
            }

            .sel-dock-body #selectedList,
            .sel-dock-body .sel-dock-list {
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                background: transparent !important;
                box-shadow: none !important;
            }

            .sel-dock-body .selected-item {
                background: #1f1816;
                border: 1px solid #3d302a;
                border-left: 3px solid #ffcc00;
                border-radius: 8px;
                padding: 9px 30px 9px 11px;
                margin-bottom: 8px;
                font-size: 12.8px;
                line-height: 1.5;
                position: relative;
                white-space: pre-line;
            }

            .sel-dock-body .selected-item:last-child {
                margin-bottom: 0;
            }

            .sel-dock-body .delete-btn {
                position: absolute;
                top: 6px;
                right: 6px;
                background: transparent;
                border: none;
                color: #f87171;
                cursor: pointer;
                font-size: 12px;
                padding: 2px 4px;
            }

            .sel-dock-body .empty-msg {
                color: #a69282;
                font-size: 12.5px;
                text-align: center;
                padding: 14px 8px;
                font-style: italic;
            }

            @media (max-width: 520px) {
                .sel-dock {
                    right: 12px;
                    bottom: 12px;
                }
                .sel-dock-panel {
                    width: calc(100vw - 24px);
                    max-height: 55vh;
                }
                .sel-dock-body {
                    max-height: calc(55vh - 46px);
                }
            }
        `;
        document.head.appendChild(style);

        const dock = document.createElement('div');
        dock.id = 'selectedDock';
        dock.className = 'sel-dock';
        dock.innerHTML = `
            <div class="sel-dock-panel" id="selDockPanel">
                <div class="sel-dock-header">
                    <span>📜 Kỹ năng đã chọn</span>
                    <div class="sel-dock-actions">
                        <button type="button" class="sel-dock-clear" id="selDockClearBtn" title="Xóa tất cả">Xóa hết</button>
                        <button type="button" class="sel-dock-close" id="selDockCloseBtn">Ẩn ▾</button>
                    </div>
                </div>
                <div class="sel-dock-body" id="selDockBody"></div>
            </div>
            <button type="button" class="sel-dock-toggle" id="selDockToggleBtn">
                <span>📜 Đã chọn</span>
                <span class="sel-dock-badge" id="selDockCount">0</span>
            </button>
        `;

        document.body.appendChild(dock);

        const body = document.getElementById('selDockBody');
        const toggleBtn = document.getElementById('selDockToggleBtn');
        const closeBtn = document.getElementById('selDockCloseBtn');
        const clearBtn = document.getElementById('selDockClearBtn');
        const countBadge = document.getElementById('selDockCount');

        function toggleDock(forceState) {
            const willOpen = typeof forceState === 'boolean' ? forceState : !dock.classList.contains('open');
            dock.classList.toggle('open', willOpen);
        }

        toggleBtn.addEventListener('click', () => toggleDock());
        closeBtn.addEventListener('click', () => toggleDock(false));

        let lastCount = 0;
        let isApplyingSaved = false;

        function updateBadgeAndPulse(currentCount) {
            countBadge.textContent = String(currentCount);
            if (currentCount > lastCount && !dock.classList.contains('open')) {
                toggleBtn.classList.remove('pulse');
                void toggleBtn.offsetWidth;
                toggleBtn.classList.add('pulse');
            }
            lastCount = currentCount;
        }

        const listEl = isSkillPage ? existingList : document.createElement('div');
        if (!isSkillPage) listEl.className = 'sel-dock-list';
        body.appendChild(listEl);

        if (oldBox && oldBox !== document.body && oldBox.querySelectorAll('.selected-item, #selectedList').length === 0) {
            oldBox.style.display = 'none';
        }

        function deleteAt(idx) {
            const current = loadSavedSkills();
            current.splice(idx, 1);
            saveSkills(current);
            isApplyingSaved = true;
            renderSavedIntoContainer(listEl, current, deleteAt);
            isApplyingSaved = false;
            updateBadgeAndPulse(current.length);
        }

        clearBtn.addEventListener('click', () => {
            if (!confirm('Xóa toàn bộ kỹ năng đã chọn?')) return;
            saveSkills([]);
            isApplyingSaved = true;
            listEl.innerHTML = '<div class="empty-msg">Chưa có kỹ năng nào được chọn. Hãy vào trang Kỹ năng để chọn.</div>';
            isApplyingSaved = false;
            updateBadgeAndPulse(0);
        });

        // Khôi phục dữ liệu đã lưu từ localStorage khi mở trang (/ky-nang, /deck, /tuong/...)
        const saved = loadSavedSkills();
        if (isSkillPage) {
            const domNow = extractItemsFromDom(listEl);
            if (domNow.length === 0 && saved.length > 0) {
                isApplyingSaved = true;
                renderSavedIntoContainer(listEl, saved, deleteAt);
                isApplyingSaved = false;
                updateBadgeAndPulse(saved.length);
            } else {
                updateBadgeAndPulse(domNow.length);
            }

            const observer = new MutationObserver(() => {
                if (isApplyingSaved) return;
                const items = extractItemsFromDom(listEl);
                saveSkills(items);
                updateBadgeAndPulse(items.length);
            });
            observer.observe(listEl, { childList: true, subtree: true });
        } else {
            renderSavedIntoContainer(listEl, saved, deleteAt);
            updateBadgeAndPulse(saved.length);
        }

        // Đồng bộ real-time giữa các tab (vd: mở /ky-nang và /deck song song)
        window.addEventListener('storage', (e) => {
            if (e.key !== STORAGE_KEY) return;
            const latest = loadSavedSkills();
            isApplyingSaved = true;
            renderSavedIntoContainer(listEl, latest, deleteAt);
            isApplyingSaved = false;
            updateBadgeAndPulse(latest.length);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSelectedDock);
    } else {
        initSelectedDock();
    }
})();