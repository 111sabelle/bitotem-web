document.addEventListener('DOMContentLoaded', () => {
    const grid        = document.getElementById('allTotemCatalogGrid');
    const statusEl    = document.getElementById('allTotemCatalogStatus');
    const matrixSlider= document.getElementById('totemCatalogMatrixSlider');
    const matrixValue = document.getElementById('totemCatalogMatrixValue');
    const viewport    = document.getElementById('allTotemCatalogViewport');
    if (!grid) return;

    const TOTAL        = 10000;
    const MATRIX_LEVELS = [2, 3, 4, 6, 8, 10, 12, 16, 20, 32, 40, 50, 80, 100];
    const DEFAULT_INDEX = Number(matrixSlider?.value ?? 8);
    let matrixLevelIndex = Number.isFinite(DEFAULT_INDEX) ? DEFAULT_INDEX : 8;
    let page       = 0;
    let totalPages = 1;
    let activeList = null;   // null = 全部 10000 个正序；数组 = 自定义顺序

    function decodeDigit(digit) {
        switch (digit) {
            case 0: return { darkStart: 0, darkEnd: 0 };
            case 1: return { darkStart: 1, darkEnd: 1 };
            case 2: return { darkStart: 2, darkEnd: 2 };
            case 3: return { darkStart: 3, darkEnd: 3 };
            case 4: return { darkStart: 0, darkEnd: 1 };
            case 5: return { darkStart: 1, darkEnd: 2 };
            case 6: return { darkStart: 2, darkEnd: 3 };
            case 7: return { darkStart: 0, darkEnd: 2 };
            case 8: return { darkStart: 1, darkEnd: 3 };
            case 9: return { darkStart: 0, darkEnd: 3 };
            default: return { darkStart: 0, darkEnd: 0 };
        }
    }

    function decodeCodeToPattern(code) {
        if (window.totemCodeUtils && typeof window.totemCodeUtils.decode === 'function') {
            const pattern = window.totemCodeUtils.decode(code);
            if (pattern && pattern.length === 4) return pattern;
        }
        return code.split('').map((ch) => decodeDigit(Number(ch)));
    }

    function getMatrixSize() {
        const idx = Math.min(Math.max(matrixLevelIndex, 0), MATRIX_LEVELS.length - 1);
        return MATRIX_LEVELS[idx];
    }

    function getItemsPerPage() {
        const n = getMatrixSize();
        return n * n;
    }

    function createItem(code) {
        const card = document.createElement('div');
        card.className = 'totem-catalog-item';
        card.dataset.code = code;                  // ← 供 catalog-page.js 点击使用

        const mini = document.createElement('div');
        mini.className = 'totem-catalog-mini';
        const pattern = decodeCodeToPattern(code);

        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 4; col++) {
                const cell = document.createElement('span');
                const columnPattern = pattern[col];
                const isDark = columnPattern && row >= columnPattern.darkStart && row <= columnPattern.darkEnd;
                cell.className = `totem-catalog-cell ${isDark ? 'is-dark' : 'is-light'}`;
                mini.appendChild(cell);
            }
        }
        card.appendChild(mini);
        return card;
    }

    // Gap = exactly 10% of cell size, equal on all sides.
    // Grid outer size S is fixed; cell = S/(1.1n+0.1), gap = S/(11n+1)
    function updateGap() {
        const n    = getMatrixSize();
        const size = grid.offsetWidth;
        if (size <= 0) return;
        const gap  = size / (11 * n + 1);
        grid.style.gap     = gap + 'px';
        grid.style.padding = gap + 'px';
    }

    // Re-run gap whenever the grid's rendered size changes (e.g. window resize)
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => requestAnimationFrame(updateGap)).observe(grid);
    }

    function updateMatrixMeta() {
        const n = getMatrixSize();
        grid.style.setProperty('--catalog-matrix-size', String(n));
        if (matrixValue) matrixValue.textContent = `${n}×${n}`;
    }

    function renderCurrentPage() {
        updateMatrixMeta();
        requestAnimationFrame(updateGap);
        const perPage = getItemsPerPage();
        const total   = activeList ? activeList.length : TOTAL;
        totalPages    = Math.max(1, Math.ceil(total / perPage));
        page          = Math.min(Math.max(page, 0), totalPages - 1);

        const start = page * perPage;
        const end   = Math.min(start + perPage, total);

        grid.innerHTML = '';
        const fragment = document.createDocumentFragment();
        for (let i = start; i < end; i++) {
            const code = activeList ? activeList[i] : String(i).padStart(4, '0');
            fragment.appendChild(createItem(code));
        }
        grid.appendChild(fragment);

        if (statusEl) {
            const startCode = activeList ? activeList[start] : String(start).padStart(4, '0');
            const endCode   = activeList ? activeList[end - 1] : String(end - 1).padStart(4, '0');
            statusEl.textContent = `${page + 1} / ${totalPages}  ·  ${startCode}–${endCode}  ·  ${total} totems`;
        }
        // Hook: called after every page render (used by catalog.html to mark aligned items)
        if (typeof window.onCatalogPageRender === 'function') {
            window.onCatalogPageRender(grid);
        }
    }

    if (matrixSlider) {
        matrixSlider.addEventListener('input', () => {
            const nextIndex = Number(matrixSlider.value);
            if (!Number.isFinite(nextIndex)) return;
            matrixLevelIndex = nextIndex;
            page = 0;
            renderCurrentPage();
        });
    }

    if (viewport) {
        viewport.addEventListener('wheel', (event) => {
            const total = activeList ? activeList.length : TOTAL;
            const tp    = Math.max(1, Math.ceil(total / getItemsPerPage()));
            if (event.deltaY > 0 && page < tp - 1) {
                page += 1; renderCurrentPage(); event.preventDefault();
            } else if (event.deltaY < 0 && page > 0) {
                page -= 1; renderCurrentPage(); event.preventDefault();
            }
        }, { passive: false });
    }

    renderCurrentPage();

    // ── 对外暴露控制接口 ─────────────────────────────────────────────
    window.totemCatalogCtrl = {
        get page()       { return page; },
        get totalPages() { return totalPages; },
        itemsPerPage()   { return getItemsPerPage(); },
        goToPage(n) {
            page = Math.min(Math.max(n, 0), totalPages - 1);
            renderCurrentPage();
        },
        refresh() { renderCurrentPage(); },
        // 供 catalog-page.js 的筛选/排序使用
        setActiveList(list) {
            // null = 自然正序；任意非空数组（含全部10000个排序）均使用列表
            activeList = (list && list.length > 0) ? list : null;
            page = 0;
            renderCurrentPage();
        },
        getActiveList() { return activeList; },
    };
});
