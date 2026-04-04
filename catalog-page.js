// 图腾全展示 · 全屏页面控制器
// 包含：分析引擎、排序/筛选、详情面板、跳码、键盘快捷键
(function () {
    'use strict';

    // ════════════════════════════════════════════════════════════════
    // 分析常量（与 totem-catalog.js 的 decodeDigit 保持一致）
    // ════════════════════════════════════════════════════════════════
    //  digit → darkStart, darkEnd
    const DS = [0,1,2,3, 0,1,2, 0,1, 0];   // darkStart
    const DE = [0,1,2,3, 1,2,3, 2,3, 3];   // darkEnd
    const DD = [1,1,1,1, 2,2,2, 3,3, 4];   // 黑格数/列

    // 竖向镜像：digit → 上下翻转后对应的 digit
    // mirror({s,e}) → {3-e, 3-s}
    //   0(0,0)↔3(3,3), 1(1,1)↔2(2,2), 4(0,1)↔6(2,3), 5(1,2)↔5, 7(0,2)↔8(1,3), 9↔9
    const UD_MIR = [3,2,1,0, 6,5,4, 8,7, 9];

    // digit 是否关于上下轴自对称（仅 5 和 9）
    const IS_UD_SYM = [0,0,0,0, 0,1,0, 0,0, 1];

    function dg(code) {
        return [+code[0], +code[1], +code[2], +code[3]];
    }

    // 快速分析（不需要构建完整格阵）
    function fastAna(a, b, c, d) {
        return {
            dark: DD[a] + DD[b] + DD[c] + DD[d],
            lr:   a === d && b === c,
            ud:   !!(IS_UD_SYM[a] & IS_UD_SYM[b] & IS_UD_SYM[c] & IS_UD_SYM[d]),
            r180: UD_MIR[a] === d && UD_MIR[b] === c,
        };
    }

    // 构建 grid[row][col] 布尔矩阵
    function buildGrid(a, b, c, d) {
        return Array.from({ length: 4 }, (_, r) =>
            [a, b, c, d].map(digit => r >= DS[digit] && r <= DE[digit])
        );
    }

    // 主对角线对称（\）：grid[r][c] === grid[c][r]
    function checkDiag(g) {
        for (let r = 0; r < 4; r++)
            for (let c = r + 1; c < 4; c++)
                if (g[r][c] !== g[c][r]) return false;
        return true;
    }

    // 反对角线对称（/）：grid[r][c] === grid[3-c][3-r]
    function checkAntiDiag(g) {
        for (let r = 0; r < 4; r++)
            for (let c = 0; c < 4; c++)
                if (g[r][c] !== g[3 - c][3 - r]) return false;
        return true;
    }

    // 趋势：7 个互斥穷举槽，每个图腾恰好命中其中一个
    // a = col0 digit，d = col3 digit；行号越小 = 视觉越高
    function computeTrends(a, d) {
        const ca  = (DS[a] + DE[a]) / 2;
        const cd  = (DS[d] + DE[d]) / 2;
        const absR = DE[d] < DS[a];                               // 绝对上升
        const absF = DS[d] > DE[a];                               // 绝对下降
        const relR = !absR && DS[d] < DS[a] && DE[d] <= DE[a];   // 相对上升（不含绝对）
        const relF = !absF && DS[d] > DS[a] && DE[d] >= DE[a];   // 相对下降（不含绝对）
        return {
            absRising:   absR,
            relRising:   relR,
            risingOsc:   !absR && !relR && cd < ca,   // 上升震荡：重心偏上但结构不满足相对/绝对
            absOsc:      cd === ca,                   // 绝对震荡：重心完全相等
            fallingOsc:  !absF && !relF && cd > ca,   // 下降震荡
            relFalling:  relF,
            absFalling:  absF,
        };
    }

    // ════════════════════════════════════════════════════════════════
    // 懒加载缓存（首次筛选/排序时初始化）
    // ════════════════════════════════════════════════════════════════
    let _cache = null, _rarities = null, _rankMap = null;

    // 稀有度统计：扫描全部缓存，统计各属性命中数量
    function getRarities() {
        if (_rarities) return _rarities;
        const c = getCache();
        const r = {
            lr: 0, ud: 0, r180: 0, diag: 0, antiDiag: 0, nosym: 0,
            dark: new Array(17).fill(0),
            trends: { absRising:0, relRising:0, risingOsc:0, absOsc:0, fallingOsc:0, relFalling:0, absFalling:0 },
        };
        for (const item of c) {
            if (item.lr)       r.lr++;
            if (item.ud)       r.ud++;
            if (item.r180)     r.r180++;
            if (item.diag)     r.diag++;
            if (item.antiDiag) r.antiDiag++;
            if (!item.lr && !item.ud && !item.r180 && !item.diag && !item.antiDiag) r.nosym++;
            r.dark[item.dark]++;
            for (const k of Object.keys(r.trends)) { if (item.trends[k]) r.trends[k]++; }
        }
        _rarities = r;
        return r;
    }

    // 计算单个缓存条目的综合稀有度分数（越小越稀有）
    function calcItemRarity(item, r) {
        const fracs = [r.dark[item.dark] / 10000];
        for (const [k, v] of Object.entries(item.trends)) {
            if (v) { fracs.push(r.trends[k] / 10000); break; }
        }
        if (item.lr)       fracs.push(r.lr       / 10000);
        if (item.ud)       fracs.push(r.ud       / 10000);
        if (item.r180)     fracs.push(r.r180     / 10000);
        if (item.diag)     fracs.push(r.diag     / 10000);
        if (item.antiDiag) fracs.push(r.antiDiag / 10000);
        if (!item.lr && !item.ud && !item.r180 && !item.diag && !item.antiDiag) fracs.push(r.nosym / 10000);
        return fracs.reduce((x, y) => x * y, 1);
    }

    // 稀有度排名表：稀有度分数最小的排名第 1
    function getRankMap() {
        if (_rankMap) return _rankMap;
        const c = getCache();
        const r = getRarities();
        const scored = c.map((item, i) => ({ i, frac: calcItemRarity(item, r) }));
        scored.sort((a, b) => a.frac - b.frac);
        _rankMap = new Array(10000);
        scored.forEach((s, rank) => { _rankMap[s.i] = rank + 1; });
        return _rankMap;
    }

    function getCache() {
        if (_cache) return _cache;
        _cache = Array.from({ length: 10000 }, (_, i) => {
            const code = String(i).padStart(4, '0');
            const [a, b, c, d] = dg(code);
            const f = fastAna(a, b, c, d);
            const g = buildGrid(a, b, c, d);
            f.diag     = checkDiag(g);
            f.antiDiag = checkAntiDiag(g);
            f.trends = computeTrends(a, d);
            return f;
        });
        return _cache;
    }

    // ════════════════════════════════════════════════════════════════
    // 状态
    // ════════════════════════════════════════════════════════════════
    let isOpen        = false;
    let currentSort   = 'id-asc';
    let activeFilters = new Map();   // key → display-label
    let selectedCode  = null;
    const detailExpandState = { count: false, sym: false, trend: false };
    const litCodes    = new Set();   // 已点亮的图腾 code

    // ── 图层系统 ──────────────────────────────────────────────────
    const LAYER_COLORS = ['#e25563','#ff9f45','#ffd166','#06d6a0','#c77dff','#4da6ff'];
    const LAYERS_STORAGE_KEY = 'bitotem_custom_layers_v1';
    const LIT_STORAGE_KEY    = 'bitotem_lit_codes_v1';
    let layerLitOn         = true;   // 已点亮层可见（高亮）
    let layerMatchedOn     = true;   // 已匹配层可见（高亮）
    let layerLitFilter     = false;  // 已点亮层是否参与筛选
    let layerMatchedFilter = false;  // 已匹配层是否参与筛选
    let layerFilterCodes   = null;   // null=不筛, Set<string>=图层并集
    let editingLayerId = null;       // 正在编辑的自定义图层 id
    let customLayers   = [];         // [{id, name, color, visible, filterActive, members: Set<string>}]
    let _layerListEl   = null;       // DOM 引用

    // ════════════════════════════════════════════════════════════════
    // DOM 引用
    // ════════════════════════════════════════════════════════════════
    let fp, openBtn, closeBtn, prevBtn, nextBtn;
    let codeInput, codeJumpBtn;
    let bgSlider, detailPanel, filterBarEl;
    let klineInput, klinePreview, klineMatchBtn, klineResult;
    let klModeBtns;
    let apiImportOpen, apiModal, apiNameInput, apiBaseInput, apiKeyInput, apiSecretInput, apiSaveBtn, apiCancelBtn, apiListEl;
    let subjectListEl, subjectLoadBtn, subjectMatchBtn, subjectResultEl, subjectPreviewEl;
    let imageSnapEl, apiSnapEl, subjectSnapEl, accountSnapEl;
    let klineImageData = null;
    let subjectData = null;
    let currentSubject = 'BTC';
    let currentPeriod = '1d';
    const subjectCache = new Map();
    let apiConfigs = [];
    const klineRecords = new Map(); // code -> [{time, score, source}]
    let matchCountByIdx = new Array(10000).fill(0); // idx -> 匹配次数
    let matchBucketCounts = new Map([[0, 10000]]);  // 匹配次数 -> 图腾数量
    let matchRankByIdx = new Array(10000).fill(1);  // idx -> 匹配次数排名（多到少）
    const modeSnapshots = { image: [], api: [], subject: [], account: [] };
    const REC_STORAGE_KEY = 'bitotem_kline_records_v1';
    const SNAP_STORAGE_KEY = 'bitotem_mode_snapshots_v1';
    const SUBJECTS = [
        { id: 'BTC',    name: 'BTC',    type: 'btc', hint: 'BTC/USDT，多源自动降级' },
        { id: 'ETH',    name: 'ETH',    type: 'eth', hint: 'ETH/USDT，多源自动降级' },
        { id: 'XAUUSD', name: 'XAUUSD', type: 'xau', hint: 'XAU/USDT，PAX Gold 代理，多源降级' },
        { id: 'NDX',    name: 'NDX',    type: 'ndx', hint: '纳斯达克100，stooq.com 免费数据' },
    ];

    function ctrl() { return window.totemCatalogCtrl; }

    function esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, ch => (
            ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'
        ));
    }

    function snapshotElByMode(mode) {
        if (mode === 'image') return imageSnapEl;
        if (mode === 'api') return apiSnapEl;
        if (mode === 'subject') return subjectSnapEl;
        if (mode === 'account') return accountSnapEl;
        return null;
    }

    function saveKlineRecords() {
        try {
            const obj = {};
            for (const [code, arr] of klineRecords) obj[code] = arr;
            localStorage.setItem(REC_STORAGE_KEY, JSON.stringify(obj));
        } catch {}
    }
    function rebuildMatchStats() {
        const counts = new Array(10000).fill(0);
        const buckets = new Map();
        for (let i = 0; i < 10000; i++) {
            const code = String(i).padStart(4, '0');
            const cnt = (klineRecords.get(code) || []).length;
            counts[i] = cnt;
            buckets.set(cnt, (buckets.get(cnt) || 0) + 1);
        }
        matchCountByIdx = counts;
        matchBucketCounts = buckets;
        const order = Array.from({ length: 10000 }, (_, i) => i)
            .sort((i, j) => counts[j] - counts[i] || i - j);
        const ranks = new Array(10000);
        order.forEach((idx, rank) => { ranks[idx] = rank + 1; });
        matchRankByIdx = ranks;
    }
    function getMatchCountByCode(code) {
        return matchCountByIdx[+code] || 0;
    }
    function getMatchBucketCount(cnt) {
        return matchBucketCounts.get(cnt) || 0;
    }
    function getMatchRankByCode(code) {
        return matchRankByIdx[+code] || 1;
    }
    function loadKlineRecords() {
        try {
            const raw = JSON.parse(localStorage.getItem(REC_STORAGE_KEY) || '{}');
            if (!raw || typeof raw !== 'object') return;
            for (const [code, arr] of Object.entries(raw)) {
                if (!Array.isArray(arr) || !/^\d{4}$/.test(code)) continue;
                klineRecords.set(code, arr.slice(-100));
            }
        } catch {}
        rebuildMatchStats();
    }

    // ── 已点亮 持久化 ─────────────────────────────────────────────
    function saveLitCodes() {
        try { localStorage.setItem(LIT_STORAGE_KEY, JSON.stringify([...litCodes])); } catch {}
    }
    function loadLitCodes() {
        try {
            const arr = JSON.parse(localStorage.getItem(LIT_STORAGE_KEY) || '[]');
            if (Array.isArray(arr)) arr.forEach(c => { if (/^\d{4}$/.test(c)) litCodes.add(c); });
        } catch {}
    }

    // ── 自定义图层 持久化 ─────────────────────────────────────────
    function saveCustomLayers() {
        try {
            const plain = customLayers.map(l => ({
                id: l.id, name: l.name, color: l.color, visible: l.visible,
                members: [...l.members]
            }));
            localStorage.setItem(LAYERS_STORAGE_KEY, JSON.stringify(plain));
        } catch {}
    }
    function loadCustomLayers() {
        try {
            const arr = JSON.parse(localStorage.getItem(LAYERS_STORAGE_KEY) || '[]');
            if (!Array.isArray(arr)) return;
            customLayers = arr.map(l => ({
                id: l.id || Date.now(),
                name: l.name || '图层',
                color: l.color || LAYER_COLORS[0],
                visible: l.visible !== false,
                filterActive: false,   // 筛选状态不持久化，每次打开默认关闭
                members: new Set((l.members || []).filter(c => /^\d{4}$/.test(c)))
            }));
        } catch {}
    }

    // ── 图层筛选：计算并集 → rebuildList ─────────────────────────
    function applyLayerFilter() {
        const anyOn = layerLitFilter || layerMatchedFilter ||
                      customLayers.some(l => l.filterActive);
        if (!anyOn) {
            layerFilterCodes = null;
        } else {
            const union = new Set();
            if (layerLitFilter)     litCodes.forEach(c => union.add(c));
            if (layerMatchedFilter) klineRecords.forEach((_, c) => union.add(c));
            for (const layer of customLayers) {
                if (layer.filterActive) layer.members.forEach(c => union.add(c));
            }
            layerFilterCodes = union;
        }
        rebuildList();
        renderLayerPanel();
    }

    function saveModeSnapshots() {
        try {
            localStorage.setItem(SNAP_STORAGE_KEY, JSON.stringify(modeSnapshots));
        } catch {}
    }
    function loadModeSnapshots() {
        try {
            const raw = JSON.parse(localStorage.getItem(SNAP_STORAGE_KEY) || '{}');
            if (!raw || typeof raw !== 'object') return;
            for (const mode of ['image', 'api', 'subject', 'account']) {
                const arr = Array.isArray(raw[mode]) ? raw[mode] : [];
                modeSnapshots[mode] = arr.slice(-200);
            }
        } catch {}
    }

    function renderModeSnapshots(mode) {
        const box = snapshotElByMode(mode);
        if (!box) return;
        const rows = modeSnapshots[mode] || [];
        if (!rows.length) {
            box.innerHTML = '<div class="cfp-snap-empty">暂无图腾快照记录</div>';
            return;
        }
        box.innerHTML = rows.slice().reverse().map((it, idx) => (
            `<button class="cfp-snap-item" data-code="${it.code}" title="点击跳转图腾 ${it.code}">
                <span class="cfp-snap-idx">#${rows.length - idx}</span>
                <span class="cfp-snap-code">BT ${it.code}</span>
                <span class="cfp-snap-meta">${esc(it.modeLabel || mode)} · ${esc(it.score)}</span>
                <span class="cfp-snap-time">${esc(it.time || '')}</span>
            </button>`
        )).join('');
    }
    function renderAllModeSnapshots() {
        renderModeSnapshots('image');
        renderModeSnapshots('api');
        renderModeSnapshots('subject');
        renderModeSnapshots('account');
    }
    function appendModeSnapshot(mode, payload) {
        if (!modeSnapshots[mode]) modeSnapshots[mode] = [];
        modeSnapshots[mode].push(payload);
        if (modeSnapshots[mode].length > 200) modeSnapshots[mode] = modeSnapshots[mode].slice(-200);
        saveModeSnapshots();
        renderModeSnapshots(mode);
    }

    // ════════════════════════════════════════════════════════════════
    // 排序 / 筛选 → 重建 activeList
    // ════════════════════════════════════════════════════════════════
    function rebuildList() {
        const c = getCache();
        let idx = Array.from({ length: 10000 }, (_, i) => i);

        // 图层筛选（并集），与标签筛选做 AND 交集
        if (layerFilterCodes !== null) {
            idx = idx.filter(i => layerFilterCodes.has(String(i).padStart(4, '0')));
        }

        // 标签筛选
        for (const [key] of activeFilters) {
            const [type, val] = key.split(':');
            idx = idx.filter(i => {
                const a = c[i];
                if (type === 'lr')       return a.lr;
                if (type === 'ud')       return a.ud;
                if (type === '180')      return a.r180;
                if (type === 'diag')     return a.diag;
                if (type === 'antiDiag') return a.antiDiag;
                if (type === 'trend') {
                    const t = a.trends;
                    if (val === 'abs-rising')   return t.absRising;
                    if (val === 'rel-rising')   return t.relRising;
                    if (val === 'rising-osc')   return t.risingOsc;
                    if (val === 'abs-osc')      return t.absOsc;
                    if (val === 'falling-osc')  return t.fallingOsc;
                    if (val === 'rel-falling')  return t.relFalling;
                    if (val === 'abs-falling')  return t.absFalling;
                    return true;
                }
                if (type === 'dark')  return a.dark === +val;
                if (type === 'nosym') return !a.lr && !a.ud && !a.r180 && !a.diag && !a.antiDiag;
                if (type === 'match') {
                    if (val === 'matched') return matchCountByIdx[i] > 0;
                    if (val === 'unmatched') return matchCountByIdx[i] === 0;
                }
                return true;
            });
        }

        // 排序
        if (currentSort !== 'id-asc') {
            const rankMap = (currentSort === 'rarity-asc' || currentSort === 'rarity-desc')
                ? getRankMap() : null;
            idx.sort((i, j) => {
                if (currentSort === 'id-desc')      return j - i;
                const di = c[i].dark, dj = c[j].dark;
                if (currentSort === 'dark-asc')     return di !== dj ? di - dj : i - j;
                if (currentSort === 'dark-desc')    return di !== dj ? dj - di : i - j;
                if (currentSort === 'rarity-asc')   return rankMap[i] - rankMap[j];
                if (currentSort === 'rarity-desc')  return rankMap[j] - rankMap[i];
                if (currentSort === 'match-asc')    return matchCountByIdx[i] !== matchCountByIdx[j] ? matchCountByIdx[i] - matchCountByIdx[j] : i - j;
                if (currentSort === 'match-desc')   return matchCountByIdx[i] !== matchCountByIdx[j] ? matchCountByIdx[j] - matchCountByIdx[i] : i - j;
                return 0;
            });
        }

        const list = idx.map(i => String(i).padStart(4, '0'));
        if (ctrl()) ctrl().setActiveList(list);
        renderFilterBar();
        updatePageBtns();
    }

    function toggleFilter(key, label) {
        if (activeFilters.has(key)) activeFilters.delete(key);
        else activeFilters.set(key, label);
        rebuildList();
        if (selectedCode) renderDetail(selectedCode);
    }

    function clearFilters() {
        activeFilters.clear();
        rebuildList();
        if (selectedCode) renderDetail(selectedCode);
    }

    // ════════════════════════════════════════════════════════════════
    // 点亮态同步：给当前可见的已点亮图腾加/去 cfp-lit / cfp-recorded / 自定义图层 outline
    function updateLitStates() {
        document.querySelectorAll('#allTotemCatalogGrid .totem-catalog-item[data-code]')
            .forEach(el => {
                const code = el.dataset.code;
                // 内置图层：依赖 layerLitOn / layerMatchedOn 控制可见性
                el.classList.toggle('cfp-lit',      layerLitOn     && litCodes.has(code));
                el.classList.toggle('cfp-recorded', layerMatchedOn && klineRecords.has(code));
                // 自定义图层：彩色 outline
                let outlineColor = '';
                for (const layer of customLayers) {
                    if (layer.visible && layer.members.has(code)) {
                        outlineColor = layer.color;
                        break;  // 取第一个匹配的图层颜色
                    }
                }
                if (outlineColor) {
                    el.dataset.layerOutline = outlineColor;
                    el.style.outlineColor = outlineColor;
                } else {
                    delete el.dataset.layerOutline;
                    el.style.outlineColor = '';
                }
            });
    }

    // ════════════════════════════════════════════════════════════════
    // 图层面板渲染
    function renderLayerPanel() {
        if (!_layerListEl) return;
        const matchedCount = klineRecords.size;
        const litCount = litCodes.size;

        const anyFilter = layerLitFilter || layerMatchedFilter ||
                          customLayers.some(l => l.filterActive);

        // ── 筛选状态栏（panel 顶部，注入到 .cfp-layer-panel 的第一个子节点前） ──
        const panel = _layerListEl.closest('.cfp-layer-panel');
        let statusBar = panel?.querySelector('.cfp-layer-filter-bar');
        if (!statusBar && panel) {
            statusBar = document.createElement('div');
            statusBar.className = 'cfp-layer-filter-bar';
            panel.insertBefore(statusBar, _layerListEl);
        }
        if (statusBar) {
            if (anyFilter) {
                const labels = [];
                if (layerLitFilter) labels.push('已点亮');
                if (layerMatchedFilter) labels.push('已匹配');
                customLayers.filter(l => l.filterActive).forEach(l => labels.push(l.name));
                statusBar.innerHTML = `<span class="cfp-layer-filt-active">筛: ${labels.join('＋')}</span><button class="cfp-layer-filt-clear-btn" id="cfpLayerFiltClear">清除</button>`;
                statusBar.style.display = 'flex';
                statusBar.querySelector('#cfpLayerFiltClear')?.addEventListener('click', () => {
                    layerLitFilter = layerMatchedFilter = false;
                    customLayers.forEach(l => l.filterActive = false);
                    applyLayerFilter();
                });
            } else {
                statusBar.innerHTML = '';
                statusBar.style.display = 'none';
            }
        }

        // ── 图层列表 ──
        let html = '';

        // 内置层：已点亮
        html += `<div class="cfp-layer-item">
            <div class="cfp-layer-item-row">
                <input type="checkbox" class="cfp-layer-check" data-layer="lit" ${layerLitOn ? 'checked' : ''}>
                <span class="cfp-layer-dot" style="background:rgba(255,200,80,0.9)"></span>
                <span class="cfp-layer-name">已点亮</span>
                <span class="cfp-layer-count">${litCount}</span>
            </div>
            <div class="cfp-layer-actions">
                <button class="cfp-layer-btn cfp-layer-filt-btn${layerLitFilter ? ' cfp-layer-filt-on' : ''}" data-layer-act="filt-lit">筛选</button>
            </div>
        </div>`;

        // 内置层：已匹配
        html += `<div class="cfp-layer-item">
            <div class="cfp-layer-item-row">
                <input type="checkbox" class="cfp-layer-check" data-layer="matched" ${layerMatchedOn ? 'checked' : ''}>
                <span class="cfp-layer-dot" style="background:rgba(120,160,255,0.9)"></span>
                <span class="cfp-layer-name">已匹配</span>
                <span class="cfp-layer-count">${matchedCount}</span>
            </div>
            <div class="cfp-layer-actions">
                <button class="cfp-layer-btn cfp-layer-filt-btn${layerMatchedFilter ? ' cfp-layer-filt-on' : ''}" data-layer-act="filt-matched">筛选</button>
            </div>
        </div>`;

        if (customLayers.length > 0) html += '<div class="cfp-layer-sep"></div>';

        // 自定义图层
        for (const layer of customLayers) {
            const isEditing = editingLayerId === layer.id;
            const isFilt    = layer.filterActive;
            html += `<div class="cfp-layer-item${isEditing ? ' cfp-layer-editing' : ''}" data-lid="${layer.id}">
                <div class="cfp-layer-item-row">
                    <input type="checkbox" class="cfp-layer-check" data-layer="custom" data-lid="${layer.id}" ${layer.visible ? 'checked' : ''}>
                    <span class="cfp-layer-dot" style="background:${layer.color}"></span>
                    <span class="cfp-layer-name" title="${layer.name}">${layer.name}</span>
                    <span class="cfp-layer-count">${layer.members.size}</span>
                </div>
                <div class="cfp-layer-actions">
                    <button class="cfp-layer-btn cfp-layer-filt-btn${isFilt ? ' cfp-layer-filt-on' : ''}" style="${isFilt ? `border-color:${layer.color};color:${layer.color};` : ''}" data-layer-act="filt-custom" data-lid="${layer.id}">筛选</button>
                    <button class="cfp-layer-btn${isEditing ? ' cfp-layer-btn-edit-on' : ''}" data-layer-act="edit" data-lid="${layer.id}">${isEditing ? '完成' : '编辑'}</button>
                    <button class="cfp-layer-btn cfp-layer-btn-del" data-layer-act="del" data-lid="${layer.id}">×</button>
                </div>
                ${isEditing ? '<div class="cfp-layer-edit-hint">点格子加入/移除本层</div>' : ''}
            </div>`;
        }

        _layerListEl.innerHTML = html;

        // ── 事件绑定 ──
        _layerListEl.querySelector('[data-layer="lit"]')?.addEventListener('change', e => {
            layerLitOn = e.target.checked; updateLitStates();
        });
        _layerListEl.querySelector('[data-layer="matched"]')?.addEventListener('change', e => {
            layerMatchedOn = e.target.checked; updateLitStates();
        });
        _layerListEl.querySelectorAll('.cfp-layer-check[data-layer="custom"]').forEach(el => {
            el.addEventListener('change', () => {
                const layer = customLayers.find(l => l.id == el.dataset.lid);
                if (layer) { layer.visible = el.checked; saveCustomLayers(); updateLitStates(); }
            });
        });
        _layerListEl.querySelectorAll('[data-layer-act]').forEach(btn => {
            btn.addEventListener('click', () => {
                const act = btn.dataset.layerAct;
                const lid = btn.dataset.lid !== undefined ? +btn.dataset.lid : null;
                // 筛选切换
                if (act === 'filt-lit') {
                    layerLitFilter = !layerLitFilter; applyLayerFilter(); return;
                }
                if (act === 'filt-matched') {
                    layerMatchedFilter = !layerMatchedFilter; applyLayerFilter(); return;
                }
                if (act === 'filt-custom') {
                    const layer = customLayers.find(l => l.id === lid);
                    if (layer) { layer.filterActive = !layer.filterActive; applyLayerFilter(); } return;
                }
                // 自定义层管理
                const layerIdx = customLayers.findIndex(l => l.id === lid);
                if (layerIdx < 0) return;
                if (act === 'edit') {
                    editingLayerId = (editingLayerId === lid) ? null : lid;
                    renderLayerPanel();
                } else if (act === 'del') {
                    if (editingLayerId === lid) editingLayerId = null;
                    if (customLayers[layerIdx].filterActive) {
                        customLayers.splice(layerIdx, 1);
                        applyLayerFilter();
                    } else {
                        customLayers.splice(layerIdx, 1);
                        saveCustomLayers(); updateLitStates(); renderLayerPanel();
                    }
                }
            });
        });
    }

    // 筛选条渲染
    // ════════════════════════════════════════════════════════════════
    function renderFilterBar() {
        if (!filterBarEl) return;

        const allChecked = activeFilters.size === 0;
        let html = `<label class="cfp-fb-all" title="Show all totems when checked">
            <input type="checkbox" id="cfpAllCheck"${allChecked ? ' checked' : ''}>
            <span class="cfp-fb-all-label">ALL</span>
        </label>`;

        if (activeFilters.size > 0) {
            html += '<span class="cfp-fb-sep">|</span><span class="cfp-fb-pre">FILTER:</span>';
            for (const [key, label] of activeFilters) {
                html += `<button class="cfp-fb-tag" data-key="${key}">${label}&thinsp;×</button>`;
            }
            html += '<button class="cfp-fb-clear">CLEAR ALL</button>';
        }

        filterBarEl.innerHTML = html;

        document.getElementById('cfpAllCheck')?.addEventListener('change', e => {
            if (e.target.checked) clearFilters();
            else e.target.checked = true;
        });
        filterBarEl.querySelectorAll('.cfp-fb-tag').forEach(btn =>
            btn.addEventListener('click', () => toggleFilter(btn.dataset.key, activeFilters.get(btn.dataset.key)))
        );
        filterBarEl.querySelector('.cfp-fb-clear')?.addEventListener('click', clearFilters);
    }

    function flatGridByCode(code) {
        const [a, b, c, d] = dg(code);
        return buildGrid(a, b, c, d).flat();
    }

    function extractMasksFromImage(img) {
        const W = 320, H = 320, S = 128;
        const src = document.createElement('canvas');
        src.width = W;
        src.height = H;
        const sctx = src.getContext('2d');
        sctx.drawImage(img, 0, 0, W, H);
        const px = sctx.getImageData(0, 0, W, H).data;

        const colorMask = new Uint8Array(W * H); // 0 none, 1 red, 2 green
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                const r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
                if (a <= 8) continue;
                const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx - mn;
                const isRed = r >= 70 && sat >= 28 && r > g * 1.15 && r > b * 1.08 && (r - g) >= 20;
                const isGreen = g >= 65 && sat >= 24 && g > r * 1.12 && g > b * 1.04 && (g - r) >= 16;
                if (isRed) colorMask[y * W + x] = 1;
                else if (isGreen) colorMask[y * W + x] = 2;
            }
        }

        const keepMask = new Uint8Array(W * H);
        const vis = new Uint8Array(W * H);
        const qx = new Int16Array(W * H);
        const qy = new Int16Array(W * H);
        let minX = W, maxX = -1, minY = H, maxY = -1, fgCnt = 0, keptCandles = 0;

        function analyzeComponent(pixels, bx0, bx1, by0, by1) {
            const w = bx1 - bx0 + 1, h = by1 - by0 + 1, area = pixels.length;
            if (area < 14 || w < 2 || h < 4) return null;
            if (w > h * 1.35) return null; // 横向结构排除

            const rowCnt = new Int16Array(h), rowMinX = new Int16Array(h), rowMaxX = new Int16Array(h);
            for (let r = 0; r < h; r++) { rowMinX[r] = 32767; rowMaxX[r] = -1; }
            for (let k = 0; k < pixels.length; k++) {
                const rx = pixels[k].x - bx0, ry = pixels[k].y - by0;
                rowCnt[ry]++;
                if (rx < rowMinX[ry]) rowMinX[ry] = rx;
                if (rx > rowMaxX[ry]) rowMaxX[ry] = rx;
            }

            const bodyWidthMin = Math.max(2, Math.floor(w * 0.45));
            let bestTop = -1, bestBot = -1, curTop = -1, bodyArea = 0;
            for (let r = 0; r < h; r++) {
                const rowW = rowCnt[r] > 0 ? rowMaxX[r] - rowMinX[r] + 1 : 0;
                const isBodyRow = rowW >= bodyWidthMin && rowCnt[r] >= bodyWidthMin;
                if (isBodyRow) {
                    if (curTop < 0) curTop = r;
                    bodyArea += rowCnt[r];
                } else if (curTop >= 0) {
                    const curBot = r - 1;
                    if (bestTop < 0 || (curBot - curTop) > (bestBot - bestTop)) { bestTop = curTop; bestBot = curBot; }
                    curTop = -1;
                }
            }
            if (curTop >= 0) {
                const curBot = h - 1;
                if (bestTop < 0 || (curBot - curTop) > (bestBot - bestTop)) { bestTop = curTop; bestBot = curBot; }
            }

            // 兼容空心方柱（深色模式常见绿色线框）
            if (bestTop < 0 || (bestBot - bestTop + 1) < 2 || bodyArea < Math.max(6, w * 2)) {
                const colCnt = new Int16Array(w);
                for (let k = 0; k < pixels.length; k++) colCnt[pixels[k].x - bx0]++;
                let leftEdge = -1, rightEdge = -1;
                const edgeMin = Math.max(2, Math.floor(h * 0.45));
                for (let c = 0; c < w; c++) {
                    if (colCnt[c] >= edgeMin) { leftEdge = c; break; }
                }
                for (let c = w - 1; c >= 0; c--) {
                    if (colCnt[c] >= edgeMin) { rightEdge = c; break; }
                }
                const topRows = [], botRows = [];
                for (let r = 0; r < h; r++) {
                    const rowW = rowCnt[r] > 0 ? rowMaxX[r] - rowMinX[r] + 1 : 0;
                    if (rowW >= bodyWidthMin) {
                        if (topRows.length < 3) topRows.push(r);
                        botRows.push(r);
                    }
                }
                const topEdge = topRows.length ? topRows[0] : -1;
                const botEdge = botRows.length ? botRows[botRows.length - 1] : -1;
                const hasHollowRect =
                    leftEdge >= 0 && rightEdge >= 0 &&
                    (rightEdge - leftEdge + 1) >= bodyWidthMin &&
                    topEdge >= 0 && botEdge >= 0 &&
                    (botEdge - topEdge + 1) >= 2;
                if (!hasHollowRect) return null;
                bestTop = topEdge;
                bestBot = botEdge;
                bodyArea = Math.max(bodyArea, (rightEdge - leftEdge + 1) * (botEdge - topEdge + 1) * 0.35);
            }

            const bodyH = bestBot - bestTop + 1;
            if (bodyH < 2) return null;

            let centerSum = 0, centerCnt = 0;
            for (let r = bestTop; r <= bestBot; r++) {
                if (rowCnt[r] <= 0) continue;
                centerSum += (rowMinX[r] + rowMaxX[r]) * 0.5;
                centerCnt++;
            }
            if (!centerCnt) return null;
            const centerX = centerSum / centerCnt;
            const wickTol = Math.max(1, Math.round(w * 0.26));

            // 影线极值只接受“从实体中线方向连续延伸”
            let topWick = bestTop;
            for (let r = bestTop - 1; r >= 0; r--) {
                let near = false;
                const lx = Math.max(0, Math.floor(centerX - wickTol));
                const rx = Math.min(w - 1, Math.ceil(centerX + wickTol));
                for (let x = lx; x <= rx; x++) {
                    if (rowCnt[r] > 0 && x >= rowMinX[r] && x <= rowMaxX[r]) { near = true; break; }
                }
                if (!near) break;
                topWick = r;
            }
            let botWick = bestBot;
            for (let r = bestBot + 1; r < h; r++) {
                let near = false;
                const lx = Math.max(0, Math.floor(centerX - wickTol));
                const rx = Math.min(w - 1, Math.ceil(centerX + wickTol));
                for (let x = lx; x <= rx; x++) {
                    if (rowCnt[r] > 0 && x >= rowMinX[r] && x <= rowMaxX[r]) { near = true; break; }
                }
                if (!near) break;
                botWick = r;
            }

            const cx = Math.max(0, Math.min(w - 1, Math.round(centerX)));
            let colRun = 0;
            for (let k = 0; k < pixels.length; k++) {
                if (Math.abs((pixels[k].x - bx0) - cx) <= 1) colRun++;
            }
            if (colRun < Math.max(3, Math.floor(h * 0.35))) return null;

            return {
                left: bx0,
                right: bx1,
                bodyTop: by0 + bestTop,
                bodyBot: by0 + bestBot,
                wickTop: by0 + topWick,
                wickBot: by0 + botWick,
                centerX: bx0 + centerX,
                wickTol,
            };
        }

        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const start = y * W + x;
                const color = colorMask[start];
                if (!color || vis[start]) continue;

                let head = 0, tail = 0;
                qx[tail] = x; qy[tail] = y; tail++;
                vis[start] = 1;

                const pixels = [];
                let bx0 = x, bx1 = x, by0 = y, by1 = y;
                while (head < tail) {
                    const cx = qx[head], cy = qy[head]; head++;
                    pixels.push({ x: cx, y: cy });
                    if (cx < bx0) bx0 = cx; if (cx > bx1) bx1 = cx;
                    if (cy < by0) by0 = cy; if (cy > by1) by1 = cy;
                    const n1 = cx > 0 ? cy * W + (cx - 1) : -1;
                    const n2 = cx < W - 1 ? cy * W + (cx + 1) : -1;
                    const n3 = cy > 0 ? (cy - 1) * W + cx : -1;
                    const n4 = cy < H - 1 ? (cy + 1) * W + cx : -1;
                    if (n1 >= 0 && colorMask[n1] === color && !vis[n1]) { vis[n1] = 1; qx[tail] = cx - 1; qy[tail] = cy; tail++; }
                    if (n2 >= 0 && colorMask[n2] === color && !vis[n2]) { vis[n2] = 1; qx[tail] = cx + 1; qy[tail] = cy; tail++; }
                    if (n3 >= 0 && colorMask[n3] === color && !vis[n3]) { vis[n3] = 1; qx[tail] = cx; qy[tail] = cy - 1; tail++; }
                    if (n4 >= 0 && colorMask[n4] === color && !vis[n4]) { vis[n4] = 1; qx[tail] = cx; qy[tail] = cy + 1; tail++; }
                }

                const meta = analyzeComponent(pixels, bx0, bx1, by0, by1);
                if (!meta) continue;
                keptCandles++;

                for (let k = 0; k < pixels.length; k++) {
                    const p = pixels[k];
                    const inBody = p.y >= meta.bodyTop && p.y <= meta.bodyBot;
                    const inWick = Math.abs(p.x - meta.centerX) <= meta.wickTol &&
                        ((p.y >= meta.wickTop && p.y < meta.bodyTop) || (p.y > meta.bodyBot && p.y <= meta.wickBot));
                    if (!inBody && !inWick) continue;
                    keepMask[p.y * W + p.x] = 1;
                    fgCnt++;
                }
                if (meta.left < minX) minX = meta.left;
                if (meta.right > maxX) maxX = meta.right;
                if (meta.wickTop < minY) minY = meta.wickTop;
                if (meta.wickBot > maxY) maxY = meta.wickBot;
            }
        }

        if (keptCandles < 1 || fgCnt < 40 || maxX <= minX || maxY <= minY) return null;

        // 归一化：将有效蜡烛区域的极值框直接双轴拉伸到正方形边界
        // 这样最左/最右柱会贴到左右边，最高/最低（含影线）会贴到上下边
        const bw = maxX - minX + 1, bh = maxY - minY + 1;

        const nmask = new Uint8Array(S * S);
        for (let ny = 0; ny < S; ny++) {
            for (let nx = 0; nx < S; nx++) {
                const sx = Math.max(0, Math.min(W - 1, Math.floor(minX + (nx + 0.5) * bw / S)));
                const sy = Math.max(0, Math.min(H - 1, Math.floor(minY + (ny + 0.5) * bh / S)));
                nmask[ny * S + nx] = keepMask[sy * W + sx];
            }
        }

        const previewCanvas = document.createElement('canvas');
        previewCanvas.width = S;
        previewCanvas.height = S;
        const pctx = previewCanvas.getContext('2d');
        pctx.fillStyle = '#0a0b0d';
        pctx.fillRect(0, 0, S, S);
        pctx.fillStyle = '#f0f0f0';
        for (let y = 0; y < S; y++) {
            for (let x = 0; x < S; x++) {
                if (nmask[y * S + x]) pctx.fillRect(x, y, 1, 1);
            }
        }

        function yToRow(y) { return Math.max(0, Math.min(3, Math.floor(y / (S / 4)))); }

        const wickRows = [], bodyRows = [];
        const colHas = [];
        const bw4 = S / 4;
        for (let c = 0; c < 4; c++) {
            const x0 = Math.floor(c * bw4), x1 = Math.floor((c + 1) * bw4);
            let wy0 = S, wy1 = -1;
            const rowFill = new Array(S).fill(0);
            for (let y = 0; y < S; y++) {
                let cnt = 0;
                for (let x = x0; x < x1; x++) if (nmask[y * S + x]) cnt++;
                rowFill[y] = cnt;
                if (cnt > 0) { if (y < wy0) wy0 = y; if (y > wy1) wy1 = y; }
            }
            if (wy1 < wy0) {
                colHas.push(false);
                wickRows.push(null);
                bodyRows.push(null);
                continue;
            }
            colHas.push(true);
            const thick = Math.max(2, Math.floor((x1 - x0) * 0.14));
            let by0 = S, by1 = -1;
            for (let y = wy0; y <= wy1; y++) {
                if (rowFill[y] >= thick) { if (y < by0) by0 = y; if (y > by1) by1 = y; }
            }
            if (by1 < by0) { const mid = Math.round((wy0 + wy1) / 2); by0 = mid; by1 = mid; }
            wickRows.push({ s: yToRow(wy0), e: yToRow(wy1) });
            bodyRows.push({ s: yToRow(by0), e: yToRow(by1) });
        }

        // 4x4触及矩阵：仅K线真正触及的格子为true
        const touched = new Array(16).fill(false);
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                const x0 = Math.floor(c * bw4), x1 = Math.floor((c + 1) * bw4);
                const y0 = Math.floor(r * bw4), y1 = Math.floor((r + 1) * bw4);
                let hit = 0;
                for (let y = y0; y < y1; y++) {
                    for (let x = x0; x < x1; x++) {
                        if (nmask[y * S + x]) hit++;
                    }
                }
                touched[r * 4 + c] = hit > 0;
            }
        }

        return { wickRows, bodyRows, colHas, touched, previewCanvas };
    }

    // 在10000图腾中检索最相似：
    // body 必须尽量被黑区包住；wick 可超出黑区（仅轻微惩罚）
    function searchMostSimilarTotem(model) {
        const r = getRarities();
        let bestIdx = 0;
        let bestScore = Infinity;
        let bestFrac = Infinity;

        for (let i = 0; i < 10000; i++) {
            const code = String(i).padStart(4, '0');
            const d4 = dg(code);
            let score = 0;
            const g = flatGridByCode(code);

            if (model.bodyGrid) {
                // ── 标的/K线序列匹配：逐格打分 ───────────────────────────
                // 规则：只有实体（bodyGrid）覆盖的格子才判深色；
                //       影线覆盖 = 未触及 = 该格必须浅色，一视同仁重罚
                for (let k = 0; k < 16; k++) {
                    const isBody = model.bodyGrid[k];
                    const isDark = g[k];
                    if (!isBody && isDark) score += 3.0; // 无实体却显示深色：重罚（含仅影线）
                    if (isBody && !isDark) score += 1.0; // 实体覆盖却显示浅色：次罚
                }
            } else {
                // ── 图像检索（extractMasksFromImage）：列级打分（保持原逻辑）─
                for (let k = 0; k < 16; k++) {
                    if (!model.touched[k] && g[k]) score += 3.0;
                    if (model.touched[k] && !g[k]) score += 1.0;
                }
                for (let c = 0; c < 4; c++) {
                    const ds = DS[d4[c]], de = DE[d4[c]];
                    const b = model.bodyRows[c];
                    const w = model.wickRows[c];
                    if (!model.colHas[c] || !b || !w) continue;
                    if (b.s < ds) score += (ds - b.s) * 4;
                    if (b.e > de) score += (b.e - de) * 4;
                    score += Math.abs((b.s + b.e) - (ds + de)) * 0.35;
                    const overlap = Math.max(0, Math.min(w.e, de) - Math.max(w.s, ds) + 1);
                    if (overlap <= 0) score += 0.7;
                    score += Math.abs((w.e - w.s) - (de - ds)) * 0.15;
                }
            }

            if (score < bestScore) {
                bestScore = score;
                bestIdx = i;
                bestFrac = calcItemRarity(getCache()[i], r);
            } else if (score === bestScore) {
                // 同分优先更稀有
                const frac = calcItemRarity(getCache()[i], r);
                if (frac < bestFrac) {
                    bestIdx = i;
                    bestFrac = frac;
                }
            }
        }
        return { code: String(bestIdx).padStart(4, '0'), score: bestScore };
    }

    function switchKlMode(mode) {
        document.querySelectorAll('.cfp-kl-mode-btn').forEach(btn =>
            btn.classList.toggle('cfp-kl-mode-active', btn.dataset.klMode === mode)
        );
        document.querySelectorAll('.cfp-kl-section').forEach(el =>
            el.classList.toggle('cfp-kl-section-active', el.dataset.klSection === mode)
        );
    }

    function renderApiList() {
        if (!apiListEl) return;
        if (!apiConfigs.length) {
            apiListEl.textContent = '暂无已导入 API';
            return;
        }
        apiListEl.textContent = apiConfigs
            .map((c, i) => `${i + 1}. ${c.name}  ${c.base}`)
            .join('\n');
    }

    function loadApiConfigs() {
        try {
            apiConfigs = JSON.parse(localStorage.getItem('bitotem_api_configs') || '[]');
            if (!Array.isArray(apiConfigs)) apiConfigs = [];
        } catch {
            apiConfigs = [];
        }
        renderApiList();
    }

    function saveApiConfig() {
        const name = (apiNameInput?.value || '').trim();
        const base = (apiBaseInput?.value || '').trim();
        const key = (apiKeyInput?.value || '').trim();
        const secret = (apiSecretInput?.value || '').trim();
        if (!name || !base) return;
        apiConfigs.push({ name, base, key, secret, at: Date.now() });
        localStorage.setItem('bitotem_api_configs', JSON.stringify(apiConfigs));
        renderApiList();
        if (apiModal) apiModal.setAttribute('aria-hidden', 'true');
        if (apiNameInput) apiNameInput.value = '';
        if (apiBaseInput) apiBaseInput.value = '';
        if (apiKeyInput) apiKeyInput.value = '';
        if (apiSecretInput) apiSecretInput.value = '';
    }

    function renderSubjectList() {
        if (!subjectListEl) return;
        subjectListEl.innerHTML = SUBJECTS.map(s =>
            `<button class="cfp-subject-item ${s.id === currentSubject ? 'cfp-subject-item-active' : ''}" data-subject="${s.id}" title="${s.hint}">
                ${s.name}
            </button>`
        ).join('');
        subjectListEl.querySelectorAll('.cfp-subject-item').forEach(btn =>
            btn.addEventListener('click', async () => {
                currentSubject = btn.dataset.subject;
                renderSubjectList();
                if (subjectResultEl) subjectResultEl.textContent = `已选择标的：${SUBJECTS.find(s => s.id === currentSubject)?.name || currentSubject}\n自动读取最新16根…`;
                try { await loadSubjectData(); } catch (e) { console.warn('[subject]', e); }
            })
        );
    }

    // ── 周期配置 ────────────────────────────────────────────────────
    const PERIOD_LABEL = {
        '15m': '15分钟', '1h': '1小时', '4h': '4小时',
        '1d': '日线', '1w': '周线', '1M': '月线',
    };
    const PERIOD_LIMIT = {
        '15m': 200, '1h': 200, '4h': 100,
        '1d': 300, '1w': 100, '1M': 60,
    };
    // 月线数据少，降低最小门槛
    const PERIOD_MIN = {
        '1M': 8,
    };

    // ── 多交易所 K 线适配器 ──────────────────────────────────────────
    // 各函数统一接收内部 period 字符串并自行映射，输出 {t,o,h,l,c}[]（旧→新）

    async function _fetchOkx(symbol, period, limit) {
        const MAP = { '15m':'15m','1h':'1H','4h':'4H','1d':'1D','1w':'1W','1M':'1M' };
        const bar = MAP[period];
        if (!bar) throw new Error(`OKX 不支持周期 ${period}`);
        const url = `https://www.okx.com/api/v5/market/history-candles?instId=${symbol}&bar=${bar}&limit=${Math.min(limit, 100)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`OKX HTTP ${res.status}`);
        const j = await res.json();
        if (j.code !== '0') throw new Error(`OKX code ${j.code}`);
        const rows = (j.data || []).reverse();
        if (!rows.length) throw new Error('OKX empty');
        return rows.map(r => ({
            t: Number(r[0]), o: Number(r[1]), h: Number(r[2]),
            l: Number(r[3]), c: Number(r[4]),
        }));
    }

    async function _fetchGate(symbol, period, limit) {
        const MAP = { '15m':'15m','1h':'1h','4h':'4h','1d':'1d','1w':'7d','1M':'30d' };
        const interval = MAP[period];
        if (!interval) throw new Error(`Gate 不支持周期 ${period}`);
        const url = `https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${symbol}&interval=${interval}&limit=${Math.min(limit, 1000)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`Gate HTTP ${res.status}`);
        const rows = await res.json();
        if (!Array.isArray(rows) || !rows.length) throw new Error('Gate empty');
        return rows.map(r => ({
            t: Number(r[0]) * 1000, o: Number(r[5]), h: Number(r[3]),
            l: Number(r[4]), c: Number(r[2]),
        }));
    }

    async function _fetchHtx(symbol, period, limit) {
        const MAP = { '15m':'15min','1h':'60min','4h':'4hour','1d':'1day','1w':'1week','1M':'1mon' };
        const per = MAP[period];
        if (!per) throw new Error(`HTX 不支持周期 ${period}`);
        const url = `https://api.huobi.pro/market/history/kline?period=${per}&size=${Math.min(limit, 2000)}&symbol=${symbol}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`HTX HTTP ${res.status}`);
        const j = await res.json();
        if (j.status !== 'ok' || !j.data?.length) throw new Error('HTX empty');
        return j.data.reverse().map(r => ({
            t: r.id * 1000, o: r.open, h: r.high, l: r.low, c: r.close,
        }));
    }

    async function _fetchBybit(symbol, period, limit) {
        const MAP = { '15m':'15','1h':'60','4h':'240','1d':'D','1w':'W','1M':'M' };
        const interval = MAP[period];
        if (!interval) throw new Error(`Bybit 不支持周期 ${period}`);
        const url = `https://api.bybit.com/v5/market/kline?category=spot&symbol=${symbol}&interval=${interval}&limit=${Math.min(limit, 1000)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`Bybit HTTP ${res.status}`);
        const j = await res.json();
        if (j.retCode !== 0) throw new Error(`Bybit ret ${j.retCode}`);
        const rows = (j.result?.list || []).reverse();
        if (!rows.length) throw new Error('Bybit empty');
        return rows.map(r => ({
            t: Number(r[0]), o: Number(r[1]), h: Number(r[2]),
            l: Number(r[3]), c: Number(r[4]),
        }));
    }

    async function _fetchBinance(symbol, period, limit) {
        const MAP = { '15m':'15m','1h':'1h','4h':'4h','1d':'1d','1w':'1w','1M':'1M' };
        const interval = MAP[period];
        if (!interval) throw new Error(`Binance 不支持周期 ${period}`);
        const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${Math.min(limit, 1000)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`Binance HTTP ${res.status}`);
        const rows = await res.json();
        if (!rows.length) throw new Error('Binance empty');
        return rows.map(r => ({
            t: Number(r[0]), o: Number(r[1]), h: Number(r[2]),
            l: Number(r[3]), c: Number(r[4]),
        }));
    }

    async function _fetchStooq(symbol, period, limit) {
        // stooq.com: 免费无 key，返回 CSV（最新在前需 reverse）
        const MAP = { '15m':'15','1h':'60','4h':'240','1d':'d','1w':'w','1M':'m' };
        const i = MAP[period];
        if (!i) throw new Error(`stooq 不支持周期 ${period}`);
        const encode = s => encodeURIComponent(s);
        const direct = `https://stooq.com/q/d/l/?s=${encode(symbol)}&i=${i}`;
        // CORS 代理回落（两个免费公共代理轮询）
        const proxies = [
            `https://corsproxy.io/?${encodeURIComponent(direct)}`,
            `https://api.allorigins.win/raw?url=${encodeURIComponent(direct)}`,
        ];
        let text = null;
        for (const url of [direct, ...proxies]) {
            try {
                const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
                if (!res.ok) continue;
                text = await res.text();
                if (text && text.includes(',')) break;
            } catch { /* 继续下一个代理 */ }
        }
        if (!text) throw new Error('stooq 所有代理均失败');
        const lines = text.trim().split('\n');
        if (lines.length < 3) throw new Error('stooq 数据不足');
        // CSV header: Date,Open,High,Low,Close,Volume
        const rows = [];
        for (let idx = 1; idx < lines.length; idx++) {
            const parts = lines[idx].split(',');
            if (parts.length < 5) continue;
            const [date, o, h, l, c] = parts;
            const t = new Date(date.trim()).getTime();
            if (!t || isNaN(t)) continue;
            rows.push({ t, o: +o, h: +h, l: +l, c: +c });
        }
        // stooq 最新在前，reverse 成旧→新
        rows.reverse();
        if (rows.length < 16) throw new Error(`stooq 数据不足（${rows.length}根）`);
        return rows.slice(-limit);
    }

    // BTC / ETH / XAU / NDX 各源配置（按降级顺序）
    const _lim = p => PERIOD_LIMIT[p] || 100;

    const _SOURCES = {
        btc: [
            p => _fetchOkx('BTC-USDT', p, _lim(p)),
            p => _fetchGate('BTC_USDT', p, _lim(p)),
            p => _fetchHtx('btcusdt', p, _lim(p)),
            p => _fetchBybit('BTCUSDT', p, _lim(p)),
            p => _fetchBinance('BTCUSDT', p, _lim(p)),
        ],
        eth: [
            p => _fetchOkx('ETH-USDT', p, _lim(p)),
            p => _fetchGate('ETH_USDT', p, _lim(p)),
            p => _fetchHtx('ethusdt', p, _lim(p)),
            p => _fetchBybit('ETHUSDT', p, _lim(p)),
            p => _fetchBinance('ETHUSDT', p, _lim(p)),
        ],
        xau: [
            p => _fetchOkx('XAUT-USDT', p, _lim(p)),
            p => _fetchGate('PAXG_USDT', p, _lim(p)),
            p => _fetchBybit('PAXGUSDT', p, _lim(p)),
            p => _fetchHtx('paxgusdt', p, _lim(p)),
            p => _fetchBinance('PAXGUSDT', p, _lim(p)),
        ],
        ndx: [
            p => _fetchStooq('^ndx', p, _lim(p)),
        ],
    };

    async function fetchSubjectKlines(subject, period) {
        const sources = _SOURCES[subject.type] || _SOURCES.btc;
        let lastErr;
        for (const src of sources) {
            try {
                const rows = await src(period);
                if (rows && rows.length >= 16) return rows;
            } catch (e) {
                lastErr = e;
                console.warn(`[kline source fail]`, e.message);
            }
        }
        throw lastErr || new Error('所有数据源均不可用');
    }

    function buildModelFromSeries(klines) {
        if (!klines || klines.length < 4) return null;
        const n = Math.min(klines.length, 16);
        const seg16 = klines.slice(-n);

        // 全局价格范围（含影线）
        const hi   = Math.max(...seg16.map(k => k.h));
        const lo   = Math.min(...seg16.map(k => k.l));
        const span = Math.max(1e-9, hi - lo);

        // 逐格判定：row-major 索引 = row*4 + col
        const bodyGrid = new Array(16).fill(false); // 实体覆盖 → 该格判定为深色
        const touched  = new Array(16).fill(false); // 任何部分（含影线）覆盖
        const colHas   = new Array(4).fill(false);

        for (let col = 0; col < 4; col++) {
            const start   = Math.floor(n * col / 4);
            const end     = Math.floor(n * (col + 1) / 4);
            const candles = seg16.slice(start, end);
            if (!candles.length) continue;
            colHas[col] = true;

            for (const k of candles) {
                const bodyTop    = Math.max(k.o, k.c);
                const bodyBottom = Math.min(k.o, k.c);
                const bodyHeight = bodyTop - bodyBottom;
                // 近似十字星（几乎无实体）不计入“实体触达”
                const hasBodyArea = bodyHeight > span * 0.002;
                for (let row = 0; row < 4; row++) {
                    // 格子的价格上下边界（row=0 最高）
                    const cellTop    = hi - (row / 4) * span;
                    const cellBottom = hi - ((row + 1) / 4) * span;
                    const idx = row * 4 + col;
                    // 影线（高低）触及格子
                    if (k.h >= cellBottom && k.l <= cellTop)       touched[idx]  = true;
                    // 实体触及格子（需有正面积重叠）→ 判定为深色
                    if (hasBodyArea) {
                        const ov = Math.min(bodyTop, cellTop) - Math.max(bodyBottom, cellBottom);
                        if (ov > 1e-9) bodyGrid[idx] = true;
                    }
                }
            }
        }

        // 为兼容旧版接口，生成列级 wickRows / bodyRows
        const wickRows = [], bodyRows = [];
        for (let col = 0; col < 4; col++) {
            let ws = 4, we = -1, bs = 4, be = -1;
            for (let row = 0; row < 4; row++) {
                const idx = row * 4 + col;
                if (touched[idx])  { ws = Math.min(ws, row); we = Math.max(we, row); }
                if (bodyGrid[idx]) { bs = Math.min(bs, row); be = Math.max(be, row); }
            }
            wickRows.push(ws <= we ? { s: ws, e: we } : null);
            bodyRows.push(bs <= be ? { s: bs, e: be } : null);
        }

        return { wickRows, bodyRows, colHas, touched, bodyGrid, previewCanvas: null };
    }

    function renderSubjectStatus(text, isErr = false) {
        if (!subjectPreviewEl) return;
        const ctx = subjectPreviewEl.getContext('2d');
        const w = subjectPreviewEl.width, h = subjectPreviewEl.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#0a0b0d';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = isErr ? '#e25563' : 'rgba(255,255,255,0.40)';
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        text.split('\n').forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - 8 + i * 16));
        ctx.textAlign = 'left';
    }

    function renderSubjectPreview(klines, period) {
        if (!subjectPreviewEl) return;
        const ctx = subjectPreviewEl.getContext('2d');
        const w = subjectPreviewEl.width;
        const h = subjectPreviewEl.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#0a0b0d';
        ctx.fillRect(0, 0, w, h);

        // 方形区域内网格
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            const p = (w / 4) * i;
            ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
        }

        const seg = klines.slice(-16);
        if (seg.length < 2) return;
        const hi = Math.max(...seg.map(k => k.h));
        const lo = Math.min(...seg.map(k => k.l));
        const span = Math.max(1e-9, hi - lo);
        const yOf = (p) => ((hi - p) / span) * (h - 12) + 6;

        const step = w / 16;
        const bodyW = Math.max(2, step * 0.58);
        for (let i = 0; i < seg.length; i++) {
            const k = seg[i];
            const x = i * step + step * 0.5;
            const yo = yOf(k.o), yc = yOf(k.c), yh = yOf(k.h), yl = yOf(k.l);
            const up = k.c >= k.o;
            const color = up ? '#2acb95' : '#e25563';
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(x, yh);
            ctx.lineTo(x, yl);
            ctx.stroke();

            const top = Math.min(yo, yc), bh = Math.max(2, Math.abs(yc - yo));
            if (up) {
                // 兼容空心阳线视觉
                ctx.strokeStyle = color;
                ctx.strokeRect(x - bodyW / 2, top, bodyW, bh);
            } else {
                ctx.fillStyle = color;
                ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
            }
        }
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.font = '9px monospace';
        ctx.fillText(`${seg.length} x ${PERIOD_LABEL[period] || period}`, 6, h - 6);
    }

    async function loadSubjectData(force = false) {
        const s = SUBJECTS.find(x => x.id === currentSubject);
        if (!s) return null;
        const interval = currentPeriod;
        const cacheKey = `${s.id}:${interval}`;
        if (!force && subjectCache.has(cacheKey)) {
            subjectData = subjectCache.get(cacheKey);
            const last = subjectData.latest16[subjectData.latest16.length - 1];
            const dt = new Date(last.t).toLocaleDateString();
            const plabel = PERIOD_LABEL[interval] || interval;
            if (subjectResultEl) {
                const last = subjectData.latest16[subjectData.latest16.length - 1];
                const dt = new Date(last.t).toLocaleDateString();
                subjectResultEl.textContent = `已加载：${s.name} · ${plabel}\n截至：${dt}\n共 ${subjectData.latest16.length} 根`;
            }
            renderSubjectPreview(subjectData.latest16, interval);
            if (subjectMatchBtn) subjectMatchBtn.disabled = false;
            return subjectData;
        }
        const plabel = PERIOD_LABEL[interval] || interval;
        // 显示加载中
        renderSubjectStatus('加载中…');
        if (subjectResultEl) subjectResultEl.textContent = `加载 ${s.name} · ${plabel} 中…`;
        try {
            const kl = await fetchSubjectKlines(s, interval);
            const now = Date.now();
            const filtered = kl.filter(k => k.t <= now);
            const minReq = PERIOD_MIN[interval] || 16;
            const latest16 = filtered.slice(-Math.max(16, minReq));
            if (latest16.length < minReq) throw new Error(`数据不足（仅${latest16.length}根，需≥${minReq}）`);
            subjectData = { subject: s, period: interval, klines: filtered, latest16 };
            subjectCache.set(cacheKey, subjectData);
            if (subjectResultEl) {
                const last = subjectData.latest16[subjectData.latest16.length - 1];
                const dt = new Date(last.t).toLocaleDateString();
                subjectResultEl.textContent = `已加载：${s.name} · ${plabel}\n截至：${dt}\n共 ${latest16.length} 根`;
            }
            renderSubjectPreview(subjectData.latest16, interval);
            if (subjectMatchBtn) subjectMatchBtn.disabled = false;
            return subjectData;
        } catch (e) {
            renderSubjectStatus(`加载失败\n${e.message}`, true);
            if (subjectResultEl) subjectResultEl.textContent = `加载失败：${e.message}`;
            throw e;
        }
    }

    async function prefetchDefaultSubjects() {
        const tasks = [];
        for (const s of SUBJECTS) {
            for (const p of ['1d', '1M']) {
                tasks.push(
                    fetchSubjectKlines(s, p)
                        .then(kl => {
                            const filtered = kl.filter(k => k.t <= Date.now());
                            const latest16 = filtered.slice(-16);
                            if (latest16.length < 16) return;
                            subjectCache.set(`${s.id}:${p}`, {
                                subject: s, period: p, klines: filtered, latest16,
                            });
                        })
                        .catch(() => {})
                );
            }
        }
        await Promise.all(tasks);
    }

    // 在 K 线预览 canvas 上叠加匹配到的图腾（50% 透明度）
    function drawTotemOverlay(canvas, code) {
        if (!canvas || !code) return;
        const ctx  = canvas.getContext('2d');
        const w    = canvas.width;
        const h    = canvas.height;
        const cw   = w / 4;
        const ch   = h / 4;
        const grid = flatGridByCode(code); // row-major: grid[row*4+col]
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 4; col++) {
                const dark = grid[row * 4 + col];
                ctx.fillStyle = dark ? 'rgba(0,0,0,0.50)' : 'rgba(255,255,255,0.50)';
                ctx.fillRect(col * cw, row * ch, cw, ch);
            }
        }
        // 画格线，帮助辨认格子边界
        ctx.strokeStyle = 'rgba(140,100,255,0.45)';
        ctx.lineWidth   = 1;
        for (let i = 1; i < 4; i++) {
            ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, h); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, i * ch); ctx.lineTo(w, i * ch); ctx.stroke();
        }
    }

    function applyMatchedCode(code, score, sourceText, overlayCanvas = null, mode = 'image', modeLabel = '') {
        const scoreTxt = score.toFixed(2);
        const nowTxt = new Date().toLocaleString();
        const arr = klineRecords.get(code) || [];
        arr.push({ time: nowTxt, score: scoreTxt, source: sourceText, mode });
        klineRecords.set(code, arr);
        rebuildMatchStats();
        saveKlineRecords();
        renderLayerPanel();   // 已匹配层数量更新
        appendModeSnapshot(mode, {
            code,
            score: `误差 ${scoreTxt}`,
            time: nowTxt,
            modeLabel: modeLabel || sourceText || mode,
        });
        if (overlayCanvas) drawTotemOverlay(overlayCanvas, code);
        updateLitStates();
        if (!jumpToItem(code)) {
            activeFilters.clear();
            rebuildList();
            jumpToItem(code);
        }
        renderDetail(code);
    }

    // ════════════════════════════════════════════════════════════════
    // 详情面板渲染
    // ════════════════════════════════════════════════════════════════
    function renderDetail(code) {
        if (!detailPanel) return;
        selectedCode = code;
        window.cfpSelectedCode = code; // 供种子系统读取当前图腾编号

        const [a, b, c, d] = dg(code);
        const fast = fastAna(a, b, c, d);
        const grid = buildGrid(a, b, c, d);
        const diag     = checkDiag(grid);
        const antiDiag = checkAntiDiag(grid);
        const tr   = computeTrends(a, d);
        const r    = getRarities();

        // 格式化稀有度数字："N个 · X.XX%"
        function fmtR(count) {
            const p = count / 100;
            const pStr = p < 1 ? p.toFixed(2) : p < 10 ? p.toFixed(1) : Math.round(p).toString();
            return `${count}&thinsp;·&thinsp;${pStr}%`;
        }

        // 综合稀有度 & 排名
        const cacheItem = getCache()[+code];
        const combined  = calcItemRarity(cacheItem, r);
        const rank      = getRankMap()[+code];
        const cpct = combined * 100;
        const combinedTxt = cpct >= 0.01
            ? cpct.toFixed(2) + '%'
            : cpct >= 0.0001
                ? cpct.toFixed(4) + '%'
                : `1 / ${Math.round(1 / combined).toLocaleString()}`;

        // 4×4 预览
        const previewHTML = grid.flat()
            .map(dk => `<span class="cfp-pv-cell ${dk ? 'cfp-pv-dark' : 'cfp-pv-light'}"></span>`)
            .join('');

        // 辅助：生成带稀有度的单行标签
        function tagRow(cls, label, fkey, flabel, count) {
            return `<div class="cfp-tag-row">
                <span class="cfp-tag ${cls}" data-fkey="${fkey}" data-flabel="${flabel}" title="点击可筛选">${label}</span>
                <span class="cfp-tag-rarity">${fmtR(count)}</span>
            </div>`;
        }

        function buildSectionHTML(sectionKey, title, hint, rows) {
            const expanded = !!detailExpandState[sectionKey];
            const hits = rows.filter(x => x.hit);
            const shown = expanded ? rows : hits;
            const canToggle = rows.length > hits.length;
            const toggleText = expanded ? '收起' : '展开';
            const tagsHtml = shown.length
                ? shown.map(x => x.html).join('')
                : '<span class="cfp-det-empty">—</span>';
            return `
                <div class="cfp-det-sec">${title}
                    <span class="cfp-det-sec-hint">${hint}</span>
                    ${canToggle ? `<button class="cfp-det-fold-btn" data-det-toggle="${sectionKey}">${toggleText}</button>` : ''}
                </div>
                <div class="cfp-det-tags">${tagsHtml}</div>
            `;
        }

        // 格子统计：默认只显示当前图腾命中的标签，展开后显示所有可用标签
        const countRows = Array.from({ length: 17 }, (_, n) => {
            const cnt = r.dark[n];
            if (cnt === 0) return '';          // 跳过不可能的组合
            const key   = `dark:${n}`;
            const isF   = activeFilters.has(key);
            const isHit = n === fast.dark;
            const cls   = isHit
                ? `cfp-t-dark${isF ? ' cfp-t-filtered' : ''}`
                : 'cfp-t-trend-off';
            return {
                hit: isHit,
                html: tagRow(cls,
                `●&thinsp;黑&thinsp;${n}&thinsp;○&thinsp;白&thinsp;${16 - n}`,
                key, `黑${n}白${16 - n}`, cnt),
            };
        }).filter(Boolean);

        // 对称性标签（全部显示，命中亮、未命中灰）
        const hasNoSym = !fast.lr && !fast.ud && !fast.r180 && !diag && !antiDiag;
        const SYM_DEFS = [
            { key: 'lr',       label: '左右对称',     hit: fast.lr,   cnt: r.lr       },
            { key: 'ud',       label: '上下对称',     hit: fast.ud,   cnt: r.ud       },
            { key: '180',      label: '中心对称',     hit: fast.r180, cnt: r.r180     },
            { key: 'diag',     label: '主对角线对称', hit: diag,       cnt: r.diag    },
            { key: 'antiDiag', label: '反对角线对称', hit: antiDiag,   cnt: r.antiDiag },
            { key: 'nosym',    label: '无对称性',     hit: hasNoSym,   cnt: r.nosym   },
        ];
        const symRows = SYM_DEFS.map(({ key, label, hit, cnt }) => {
            const isF = activeFilters.has(key);
            const cls = hit ? `cfp-t-yes${isF ? ' cfp-t-filtered' : ''}` : 'cfp-t-no';
            return { hit, html: tagRow(cls, `${hit ? '✓' : '—'}&thinsp;${label}`, key, label, cnt) };
        });

        // 趋势标签（7个互斥槽，全部显示，命中亮）
        const TREND_SLOTS = [
            { key: 'abs-rising',  prop: 'absRising',  label: '⬆ 绝对上升', cls: 'cfp-t-abs-rising'  },
            { key: 'rel-rising',  prop: 'relRising',  label: '↗ 相对上升', cls: 'cfp-t-rising'      },
            { key: 'rising-osc',  prop: 'risingOsc',  label: '↑ 上升震荡', cls: 'cfp-t-rising-dim'  },
            { key: 'abs-osc',     prop: 'absOsc',     label: '〰 绝对震荡', cls: 'cfp-t-oscillating' },
            { key: 'falling-osc', prop: 'fallingOsc', label: '↓ 下降震荡', cls: 'cfp-t-falling-dim' },
            { key: 'rel-falling', prop: 'relFalling', label: '↘ 相对下降', cls: 'cfp-t-falling'     },
            { key: 'abs-falling', prop: 'absFalling', label: '⬇ 绝对下降', cls: 'cfp-t-abs-falling' },
        ];
        const trendRows = TREND_SLOTS.map(slot => {
            const hit  = tr[slot.prop];
            const fkey = `trend:${slot.key}`;
            const isF  = activeFilters.has(fkey);
            const cls  = hit ? `${slot.cls}${isF ? ' cfp-t-filtered' : ''}` : 'cfp-t-trend-off';
            return { hit, html: tagRow(cls, slot.label, fkey, slot.label, r.trends[slot.prop]) };
        });

        // 相似结构（同黑格数，顺序扫描最多取6个）
        const cache = getCache();
        const num   = +code;
        const similar = [];
        for (let i = 1; i < 10000 && similar.length < 6; i++) {
            const idx = (num + i) % 10000;
            if (cache[idx].dark === fast.dark) similar.push(String(idx).padStart(4, '0'));
        }
        const simHTML = similar.map(sc => {
            const [sa, sb, sc2, sd] = dg(sc);
            const sg = buildGrid(sa, sb, sc2, sd);
            const cells = sg.flat()
                .map(dk => `<span class="${dk ? 'cfp-pv-dark' : 'cfp-pv-light'}"></span>`)
                .join('');
            return `<div class="cfp-sim-item" data-code="${sc}" title="${sc}">
                <div class="cfp-sim-mini">${cells}</div>
                <div class="cfp-sim-code">${sc}</div>
            </div>`;
        }).join('');

        const recs = klineRecords.get(code) || [];
        const matchCnt = getMatchCountByCode(code);
        const matchRank = getMatchRankByCode(code);
        const isMatched = matchCnt > 0;
        const matchTagHTML = `
            <div class="cfp-tag-row">
                <span class="cfp-tag ${isMatched ? 'cfp-t-yes' : 'cfp-t-no'}${activeFilters.has('match:matched') && isMatched ? ' cfp-t-filtered' : ''}"
                      data-fkey="match:matched" data-flabel="已匹配" title="点击可筛选">已匹配</span>
            </div>
            <div class="cfp-tag-row">
                <span class="cfp-tag ${!isMatched ? 'cfp-t-yes' : 'cfp-t-no'}${activeFilters.has('match:unmatched') && !isMatched ? ' cfp-t-filtered' : ''}"
                      data-fkey="match:unmatched" data-flabel="未匹配" title="点击可筛选">未匹配</span>
            </div>
        `;
        const recHTML = recs.length
            ? recs.slice().reverse().map((it, i) =>
                `<div class="cfp-rec-item">#${recs.length - i}&thinsp;${it.time}&thinsp;·&thinsp;${it.source || 'source'}&thinsp;·&thinsp;误差${it.score}</div>`
            ).join('')
            : '<span class="cfp-det-empty">— 暂无K线匹配记录</span>';

        detailPanel.innerHTML = `
            <div class="cfp-det-inner">
                <div class="cfp-det-id-row">
                    <div class="cfp-det-id">BT&thinsp;·&thinsp;${code}</div>
                    <button class="cfp-lit-btn${litCodes.has(code) ? ' cfp-lit-on' : ''}" id="cfpLitBtn" title="${litCodes.has(code) ? '熄灭此图腾' : '点亮此图腾'}">${litCodes.has(code) ? '✦&thinsp;已点亮' : '◎&thinsp;点亮'}</button>
                </div>
                <div class="cfp-det-rank">稀有度排名&thinsp;<span class="cfp-det-rank-val">#&thinsp;${rank.toLocaleString()}</span><span class="cfp-det-rank-total">&thinsp;/ 10,000</span></div>
                <div class="cfp-det-combined">综合稀有度&thinsp;<span class="cfp-det-combined-val">${combinedTxt}</span></div>
                <div class="cfp-det-preview">${previewHTML}</div>

                ${buildSectionHTML('count', '格子统计', '默认仅当前标签', countRows)}
                ${buildSectionHTML('sym', '对称性', '默认仅当前标签', symRows)}
                ${buildSectionHTML('trend', '趋势', '默认仅当前标签', trendRows)}
                <div class="cfp-det-sec">匹配标签
                    <span class="cfp-det-sec-hint">仅 已匹配 / 未匹配</span>
                </div>
                <div class="cfp-det-tags">${matchTagHTML}</div>

                <div class="cfp-det-sec">状态</div>
                <div class="cfp-det-tags">
                    <div class="cfp-tag-row"><span class="cfp-tag cfp-t-neutral">○&thinsp;待录入</span></div>
                </div>

                <div class="cfp-det-sec">存在地点</div>
                <div class="cfp-det-loc">— 待录入</div>

                <div class="cfp-det-sec">K线匹配记录
                    <span class="cfp-det-sec-hint">匹配${matchCnt}次 · 排名 #${matchRank} / 10,000</span>
                </div>
                <div class="cfp-det-records">${recHTML}</div>

                <div class="cfp-det-sec">相似结构
                    <span class="cfp-det-sec-hint">同黑格数</span>
                </div>
                <div class="cfp-det-similar">${simHTML || '<span class="cfp-det-empty">—</span>'}</div>
            </div>
        `;

        // 绑定标签点击（筛选）
        detailPanel.querySelectorAll('[data-fkey]').forEach(el =>
            el.addEventListener('click', () => toggleFilter(el.dataset.fkey, el.dataset.flabel))
        );
        detailPanel.querySelectorAll('[data-det-toggle]').forEach(el =>
            el.addEventListener('click', () => {
                const key = el.dataset.detToggle;
                detailExpandState[key] = !detailExpandState[key];
                renderDetail(code);
            })
        );

        // 绑定相似图腾点击
        detailPanel.querySelectorAll('.cfp-sim-item').forEach(el =>
            el.addEventListener('click', () => {
                renderDetail(el.dataset.code);
                jumpToItem(el.dataset.code);
            })
        );

        // 点亮按钮
        document.getElementById('cfpLitBtn')?.addEventListener('click', () => {
            if (litCodes.has(code)) litCodes.delete(code);
            else litCodes.add(code);
            saveLitCodes();
            updateLitStates();
            renderLayerPanel();   // 更新图层面板计数
            renderDetail(code);   // 刷新按钮状态
        });
    }

    // ════════════════════════════════════════════════════════════════
    // 跳转到某个 code 所在页
    // ════════════════════════════════════════════════════════════════
    function jumpToItem(code) {
        if (!ctrl()) return false;
        const list    = ctrl().getActiveList();
        const pos     = list ? list.indexOf(code) : parseInt(code);
        if (pos < 0) return false;
        const perPage = ctrl().itemsPerPage();
        const tp      = Math.floor(pos / perPage);
        ctrl().goToPage(tp);
        setTimeout(() => {
            const onPage = pos - tp * perPage;
            const items = document.querySelectorAll('#allTotemCatalogGrid .totem-catalog-item');
            items.forEach((el, i) => el.classList.toggle('cfp-highlight', i === onPage));
            setTimeout(() => items.forEach(el => el.classList.remove('cfp-highlight')), 1800);
            updatePageBtns();
        }, 50);
        return true;
    }

    // ════════════════════════════════════════════════════════════════
    // 翻页按钮状态
    // ════════════════════════════════════════════════════════════════
    function updatePageBtns() {
        if (!ctrl() || !prevBtn || !nextBtn) return;
        prevBtn.disabled = ctrl().page <= 0;
        nextBtn.disabled = ctrl().page >= ctrl().totalPages - 1;
    }

    // ════════════════════════════════════════════════════════════════
    // 跳码
    // ════════════════════════════════════════════════════════════════
    function jumpToCode() {
        if (!codeInput) return;
        const num  = parseInt((codeInput.value || '').trim()) || 0;
        const code = String(Math.min(Math.max(num, 0), 9999)).padStart(4, '0');
        renderDetail(code);
        jumpToItem(code);
    }

    // ════════════════════════════════════════════════════════════════
    // 背景色
    // ════════════════════════════════════════════════════════════════
    function applyBg(v) {
        const h = Math.round(v).toString(16).padStart(2, '0');
        // only the grid container itself — gap + padding areas between/around totems
        const gridEl = document.getElementById('allTotemCatalogGrid');
        if (gridEl) gridEl.style.background = `#${h}${h}${h}`;
    }

    // ════════════════════════════════════════════════════════════════
    // 开 / 关全屏页面
    // ════════════════════════════════════════════════════════════════
    function openPage() {
        if (isOpen) return;
        isOpen = true;
        fp.classList.add('cfp-open');
        fp.removeAttribute('aria-hidden');
        openBtn.classList.add('cfp-active');
        document.body.style.overflow = 'hidden';
        rebuildList();   // 每次打开都应用当前排序/筛选（适用全部图腾）
        applyBg(bgSlider ? +bgSlider.value : 5);
        setTimeout(updatePageBtns, 100);
    }
    function closePage() {
        if (!isOpen) return;
        isOpen = false;
        fp.classList.remove('cfp-open');
        fp.setAttribute('aria-hidden', 'true');
        openBtn.classList.remove('cfp-active');
        document.body.style.overflow = '';
    }

    // ════════════════════════════════════════════════════════════════
    // 键盘
    // ════════════════════════════════════════════════════════════════
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && isOpen) { closePage(); return; }
        if (!isOpen || !ctrl()) return;
        if (e.key === 'ArrowDown' || e.key === 'PageDown') {
            e.preventDefault();
            if (ctrl().page < ctrl().totalPages - 1) { ctrl().goToPage(ctrl().page + 1); updatePageBtns(); }
        } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
            e.preventDefault();
            if (ctrl().page > 0) { ctrl().goToPage(ctrl().page - 1); updatePageBtns(); }
        }
    });

    // ════════════════════════════════════════════════════════════════
    // 初始化
    // ════════════════════════════════════════════════════════════════
    document.addEventListener('DOMContentLoaded', () => {
        fp           = document.getElementById('catalog-fullpage');
        openBtn      = document.getElementById('catalogPageBtn');
        closeBtn     = document.getElementById('catalogFpClose');
        prevBtn      = document.getElementById('cfpPrevPage');
        nextBtn      = document.getElementById('cfpNextPage');
        codeInput    = document.getElementById('cfpCodeInput');
        codeJumpBtn  = document.getElementById('cfpCodeJump');
        bgSlider     = document.getElementById('cfpBgSlider');
        detailPanel  = document.getElementById('cfpDetailPanel');
        filterBarEl  = document.getElementById('cfpFilterBar');
        klineInput   = document.getElementById('cfpKlineInput');
        klinePreview = document.getElementById('cfpKlinePreview');
        klineMatchBtn= document.getElementById('cfpKlineMatchBtn');
        klineResult  = document.getElementById('cfpKlineResult');
        klModeBtns   = document.querySelectorAll('.cfp-kl-mode-btn');
        apiImportOpen = document.getElementById('cfpApiImportOpen');
        apiModal      = document.getElementById('cfpApiModal');
        apiNameInput  = document.getElementById('cfpApiName');
        apiBaseInput  = document.getElementById('cfpApiBase');
        apiKeyInput   = document.getElementById('cfpApiKey');
        apiSecretInput= document.getElementById('cfpApiSecret');
        apiSaveBtn    = document.getElementById('cfpApiSave');
        apiCancelBtn  = document.getElementById('cfpApiCancel');
        apiListEl     = document.getElementById('cfpApiList');
        subjectListEl = document.getElementById('cfpSubjectList');
        subjectLoadBtn= document.getElementById('cfpSubjectLoadBtn');
        subjectMatchBtn = document.getElementById('cfpSubjectMatchBtn');
        subjectResultEl = document.getElementById('cfpSubjectResult');
        subjectPreviewEl = document.getElementById('cfpSubjectPreview');
        imageSnapEl    = document.getElementById('cfpImageSnapshots');
        apiSnapEl      = document.getElementById('cfpApiSnapshots');
        subjectSnapEl  = document.getElementById('cfpSubjectSnapshots');
        accountSnapEl  = document.getElementById('cfpAccountSnapshots');

        // Grid click → navigate to totem detail page (before early-return guard)
        const _grid = document.getElementById('allTotemCatalogGrid');
        if (_grid) {
            _grid.addEventListener('click', e => {
                const item = e.target.closest('.totem-catalog-item');
                if (!item?.dataset?.code) return;
                window.location.href = 'totem-detail.html?id=' + item.dataset.code;
            });
        }

        // Grid hover → floating tooltip (before early-return guard)
        const _tooltip = document.getElementById('cfp-tooltip');
        if (_tooltip && _grid) {
            _grid.addEventListener('mouseover', e => {
                const item = e.target.closest('.totem-catalog-item');
                if (!item?.dataset.code) { _tooltip.classList.remove('visible'); return; }
                const code = item.dataset.code;
                const [a, b, c, d] = dg(code);
                const fast     = fastAna(a, b, c, d);
                const grid2    = buildGrid(a, b, c, d);
                const diag     = checkDiag(grid2);
                const antiDiag = checkAntiDiag(grid2);
                const tr       = computeTrends(a, d);
                const r        = getRarities();
                const cacheItem= getCache()[+code];
                const rank     = getRankMap()[+code];
                const combined = calcItemRarity(cacheItem, r);
                const cpct     = combined * 100;
                const rareTxt  = cpct >= 0.01 ? cpct.toFixed(2) + '%'
                    : cpct >= 0.0001 ? cpct.toFixed(4) + '%'
                    : `1/${Math.round(1/combined).toLocaleString()}`;

                const syms = [];
                if (fast.lr) syms.push('L-R');
                if (fast.ud) syms.push('U-D');
                if (fast.r180) syms.push('180°');
                if (diag) syms.push('Diag');
                if (antiDiag) syms.push('Anti-diag');
                if (!syms.length) syms.push('None');

                const TREND_LABELS = {
                    absRising:'⬆ Absolute rise', relRising:'↗ Relative rise',
                    risingOsc:'↑ Rising osc.',   absOsc:'〰 Neutral osc.',
                    fallingOsc:'↓ Falling osc.', relFalling:'↘ Relative fall',
                    absFalling:'⬇ Absolute fall'
                };
                const trendKey = Object.keys(TREND_LABELS).find(k => tr[k]) || '';
                const trendTxt = TREND_LABELS[trendKey] || '—';

                _tooltip.innerHTML = `
                    <div class="cfp-tt-code">#${code}</div>
                    <div class="cfp-tt-row">RANK &nbsp;<b>#${rank.toLocaleString()}</b> / 10,000 &nbsp;·&nbsp; RARITY <b>${rareTxt}</b></div>
                    <div class="cfp-tt-row">DARK <b>${fast.dark}</b> · LIGHT <b>${16 - fast.dark}</b></div>
                    <div class="cfp-tt-row">SYM &nbsp;<b>${syms.join(' · ')}</b></div>
                    <div class="cfp-tt-row">TREND &nbsp;<b>${trendTxt}</b></div>
                    <div class="cfp-tt-hint">Click to open →</div>
                `;
                _tooltip.classList.add('visible');
            });
            _grid.addEventListener('mouseout', e => {
                if (!e.relatedTarget || !e.relatedTarget.closest('.totem-catalog-item')) {
                    _tooltip.classList.remove('visible');
                }
            });
            document.addEventListener('mousemove', e => {
                if (!_tooltip.classList.contains('visible')) return;
                const tx = e.clientX + 16;
                const ty = e.clientY + 16;
                const tw = _tooltip.offsetWidth  || 200;
                const th = _tooltip.offsetHeight || 100;
                _tooltip.style.left = (tx + tw > window.innerWidth  ? e.clientX - tw - 8 : tx) + 'px';
                _tooltip.style.top  = (ty + th > window.innerHeight ? e.clientY - th - 8 : ty) + 'px';
            });
        }

        if (!fp || !openBtn) return;

        // 开关按钮
        openBtn.addEventListener('click', () => isOpen ? closePage() : openPage());
        closeBtn?.addEventListener('click', closePage);

        // 翻页
        prevBtn?.addEventListener('click', () => {
            if (ctrl()?.page > 0) { ctrl().goToPage(ctrl().page - 1); updatePageBtns(); }
        });
        nextBtn?.addEventListener('click', () => {
            if (ctrl()?.page < ctrl().totalPages - 1) { ctrl().goToPage(ctrl().page + 1); updatePageBtns(); }
        });

        // 跳码
        codeJumpBtn?.addEventListener('click', jumpToCode);
        codeInput?.addEventListener('keydown', e => {
            if (e.key === 'Enter') jumpToCode();
            if (!/[\d]/.test(e.key) && !['Backspace','Delete','ArrowLeft','ArrowRight','Tab','Enter'].includes(e.key))
                e.preventDefault();
        });

        // 矩阵滑块 → 刷新翻页按钮
        document.getElementById('totemCatalogMatrixSlider')
            ?.addEventListener('input', () => setTimeout(updatePageBtns, 60));

        // 背景色滑块
        bgSlider?.addEventListener('input', () => applyBg(+bgSlider.value));

        // 排序按钮
        document.querySelectorAll('.cfp-sort-btn').forEach(btn =>
            btn.addEventListener('click', () => {
                currentSort = btn.dataset.sort;
                document.querySelectorAll('.cfp-sort-btn').forEach(b => b.classList.remove('cfp-sort-active'));
                btn.classList.add('cfp-sort-active');
                rebuildList();
            })
        );

        // 右侧检索模式切换
        klModeBtns?.forEach(btn =>
            btn.addEventListener('click', () => switchKlMode(btn.dataset.klMode))
        );
        switchKlMode('image');

        // 图层面板初始化
        _layerListEl = document.getElementById('cfpLayerList');
        loadLitCodes();
        loadCustomLayers();
        renderLayerPanel();
        document.getElementById('cfpLayerAddBtn')?.addEventListener('click', () => {
            const name = prompt('图层名称', '新图层') || '新图层';
            const colorIdx = customLayers.length % LAYER_COLORS.length;
            customLayers.push({
                id: Date.now(),
                name,
                color: LAYER_COLORS[colorIdx],
                visible: true,
                members: new Set()
            });
            saveCustomLayers();
            renderLayerPanel();
        });

        // 快照与映射记录持久化恢复
        loadKlineRecords();
        loadModeSnapshots();
        renderAllModeSnapshots();
        updateLitStates();
        [imageSnapEl, apiSnapEl, subjectSnapEl, accountSnapEl].forEach(box => {
            box?.addEventListener('click', e => {
                const btn = e.target.closest('.cfp-snap-item');
                if (!btn?.dataset.code) return;
                renderDetail(btn.dataset.code);
                jumpToItem(btn.dataset.code);
            });
        });

        // API导入窗口
        loadApiConfigs();
        apiImportOpen?.addEventListener('click', () => apiModal?.setAttribute('aria-hidden', 'false'));
        apiCancelBtn?.addEventListener('click', () => apiModal?.setAttribute('aria-hidden', 'true'));
        apiSaveBtn?.addEventListener('click', saveApiConfig);

        // 标的检索（BTC / 黄金）
        renderSubjectList();
        prefetchDefaultSubjects();
        document.querySelectorAll('.cfp-subject-period').forEach(btn =>
            btn.addEventListener('click', () => {
                currentPeriod = btn.dataset.period;
                document.querySelectorAll('.cfp-subject-period').forEach(x => x.classList.remove('cfp-subject-period-active'));
                btn.classList.add('cfp-subject-period-active');
                if (subjectResultEl) subjectResultEl.textContent = `已选择周期：${PERIOD_LABEL[currentPeriod] || currentPeriod}\n自动读取中…`;
                loadSubjectData().catch(() => {});
            })
        );
        subjectLoadBtn?.addEventListener('click', async () => {
            try {
                if (subjectResultEl) subjectResultEl.textContent = '正在加载标的数据…';
                await loadSubjectData();
            } catch (err) {
                if (subjectMatchBtn) subjectMatchBtn.disabled = true;
                if (subjectResultEl) subjectResultEl.textContent = `加载失败：${err.message || err}`;
            }
        });
        subjectMatchBtn?.addEventListener('click', async () => {
            try {
                if (!subjectData) await loadSubjectData();
                const model = buildModelFromSeries(subjectData.latest16);
                if (!model) {
                    if (subjectResultEl) subjectResultEl.textContent = '标的数据不足，无法构建4柱形态';
                    return;
                }
                const hit = searchMostSimilarTotem(model);
                const s = subjectData.subject.name;
                const p = PERIOD_LABEL[subjectData.period] || subjectData.period;
                applyMatchedCode(hit.code, hit.score, `${s}-${p}`, subjectPreviewEl, 'subject', `${s} · ${p}`);
                const sim = Math.max(0, 100 - hit.score * 8).toFixed(1);
                if (subjectResultEl) subjectResultEl.textContent = `标的：${s} · ${p}\n最相似图腾：${hit.code}\n匹配分：${sim}%（误差 ${hit.score.toFixed(2)}）`;
            } catch (err) {
                if (subjectResultEl) subjectResultEl.textContent = `对应失败：${err.message || err}`;
            }
        });
        // 默认自动载入 BTC 日线 16根，并每60秒刷新当前方形K线预览
        loadSubjectData().catch(e => console.warn('[init subject]', e));
        setInterval(() => {
            const active = document.querySelector('.cfp-kl-section-active')?.dataset.klSection;
            if (active !== 'subject') return;
            loadSubjectData(true).catch(() => {});
        }, 60000);

        // ── 自动化调度器 Bitotem Data Engine ──────────────────────────
        (function() {
            const SCHED_KEY      = 'bitotem_auto_sched_v2';
            const LOG_KEY        = 'bitotem_auto_log_v2';
            const INTERVAL_MS    = 15 * 60 * 1000;  // 15 分钟
            const STAGGER_MS     = 2200;             // 每个请求之间间隔 2.2 秒，避免触发限流
            const PERIOD_LABEL_S = { '15m':'15分', '1h':'1h', '4h':'4h', '1d':'日', '1w':'周', '1M':'月' };

            // 全部可选标的（与 SUBJECTS 对齐）
            const _ALL_SUBJECTS = [
                { id: 'BTC', name: 'BTC', type: 'btc' },
                { id: 'ETH', name: 'ETH', type: 'eth' },
            ];
            const _ALL_PERIODS = ['15m', '1h', '4h', '1d', '1w', '1M'];

            let _enabled     = false;
            let _lastRunMs   = 0;
            let _running     = false;
            let _mainTimer   = null;       // setInterval 句柄（15分钟主循环）
            let _cntTimer    = null;       // setInterval 句柄（1秒倒计时刷新）
            const _log       = [];         // 最多保留 100 条批次记录

            // ── 持久化 ──────────────────────────────────────────────
            function _load() {
                try {
                    const st = JSON.parse(localStorage.getItem(SCHED_KEY) || '{}');
                    _enabled   = !!st.enabled;
                    _lastRunMs = st.lastRunMs || 0;
                    const lg = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
                    _log.length = 0;
                    _log.push(...lg.slice(-100));
                } catch (_) {}
            }
            function _save() {
                try {
                    localStorage.setItem(SCHED_KEY, JSON.stringify({ enabled: _enabled, lastRunMs: _lastRunMs }));
                    localStorage.setItem(LOG_KEY, JSON.stringify(_log.slice(-100)));
                } catch (_) {}
            }

            // ── 读取当前 checkbox 选中的标的和周期 ──────────────────
            function _getSelectedSubjects() {
                return _ALL_SUBJECTS.filter(s => {
                    const ck = document.getElementById('cfpAutoSub' + s.id);
                    return !ck || ck.checked;
                });
            }
            function _getSelectedPeriods() {
                return _ALL_PERIODS.filter(p => {
                    const id = 'cfpAutoPer' + p;
                    const ck = document.getElementById(id);
                    return !ck || ck.checked;
                });
            }

            // ── 渲染调度日志 ─────────────────────────────────────────
            function _renderLog() {
                const el = document.getElementById('cfpAutoLog');
                if (!el) return;
                if (!_log.length) {
                    el.innerHTML = '<div class="cfp-auto-log-empty">暂无记录</div>';
                    return;
                }
                const recent = _log.slice(-30).reverse();
                el.innerHTML = recent.map(entry => {
                    const tags = (entry.items || []).map(it => {
                        const cls = it.ok ? 'cfp-al-ok' : 'cfp-al-err';
                        const txt = it.ok ? `${it.label}→${it.code}` : `${it.label}✗`;
                        return `<span class="cfp-al-tag ${cls}">${txt}</span>`;
                    }).join('');
                    return `<div class="cfp-al-run"><span class="cfp-al-time">${entry.time}</span><div class="cfp-al-tags">${tags}</div></div>`;
                }).join('');
            }

            // ── 更新状态栏 ───────────────────────────────────────────
            function _updateUI() {
                const dotEl    = document.getElementById('cfpAutoDot');
                const statusEl = document.getElementById('cfpAutoStatus');
                const nextEl   = document.getElementById('cfpAutoNextRun');
                const btn      = document.getElementById('cfpAutoToggleBtn');

                if (btn) {
                    btn.textContent = _enabled ? '停止' : '开启';
                    btn.classList.toggle('is-active', _enabled);
                }
                if (dotEl) {
                    dotEl.classList.toggle('is-running', _enabled && !_running);
                    dotEl.classList.toggle('is-busy',    _running);
                }
                if (!statusEl) return;
                if (_running) {
                    statusEl.textContent = '⚙ 正在执行批次…';
                    if (nextEl) nextEl.textContent = '';
                    return;
                }
                if (_enabled) {
                    statusEl.textContent = '● 运行中';
                    if (nextEl && _lastRunMs) {
                        const rem = Math.max(0, INTERVAL_MS - (Date.now() - _lastRunMs));
                        const m   = Math.floor(rem / 60000);
                        const s   = Math.floor((rem % 60000) / 1000);
                        nextEl.textContent = `下次 ${m}:${String(s).padStart(2,'0')} 后`;
                    } else if (nextEl) {
                        nextEl.textContent = '即将执行…';
                    }
                } else {
                    statusEl.textContent = '⏸ 未启动';
                    if (nextEl) nextEl.textContent = '';
                }
            }

            // ── 单次批次执行 ─────────────────────────────────────────
            async function _runBatch() {
                if (_running) return;
                _running    = true;
                _lastRunMs  = Date.now();
                _save();
                _updateUI();

                const subjects = _getSelectedSubjects();
                const periods  = _getSelectedPeriods();
                const nowStr   = new Date().toLocaleString('zh-CN', { hour12: false })
                                           .replace(/\//g, '/').replace(/上午|下午/g, '');
                const entry    = { time: nowStr, items: [] };

                for (const subj of subjects) {
                    for (const per of periods) {
                        const label = `${subj.name}·${PERIOD_LABEL_S[per] || per}`;
                        try {
                            const kl = await fetchSubjectKlines(subj, per);
                            if (!kl || kl.length < 4) throw new Error('数据不足');
                            const model = buildModelFromSeries(kl);
                            if (!model) throw new Error('模型失败');
                            const hit = searchMostSimilarTotem(model);
                            // 写入图腾对应记录（不跳转页面，静默记录）
                            applyMatchedCode(hit.code, hit.score, `${subj.id}-${per}`, null, 'subject', label);
                            entry.items.push({ label, code: hit.code, ok: true });
                        } catch (e) {
                            console.warn('[data-engine]', label, e.message);
                            entry.items.push({ label, code: null, ok: false });
                        }
                        // 错开请求，防止 API 限流
                        await new Promise(r => setTimeout(r, STAGGER_MS));
                    }
                }

                _log.push(entry);
                _save();
                _running = false;
                _updateUI();
                _renderLog();
            }

            // ── 启动 / 停止 ──────────────────────────────────────────
            function _start() {
                if (_mainTimer) clearInterval(_mainTimer);
                _mainTimer = setInterval(() => { if (_enabled) _runBatch(); }, INTERVAL_MS);
                if (!_cntTimer) _cntTimer = setInterval(_updateUI, 1000);
                // 如果上次运行距今已超过 15 分钟，立即补跑
                if (!_lastRunMs || Date.now() - _lastRunMs >= INTERVAL_MS) {
                    _runBatch();
                }
            }
            function _stop() {
                if (_mainTimer) { clearInterval(_mainTimer); _mainTimer = null; }
            }

            function _toggle() {
                _enabled = !_enabled;
                _save();
                if (_enabled) {
                    _start();
                    // 首次开启且从未运行过，立即执行
                    if (!_lastRunMs) _runBatch();
                } else {
                    _stop();
                }
                _updateUI();
            }

            // ── 初始化 ───────────────────────────────────────────────
            _load();
            _renderLog();
            _updateUI();
            document.getElementById('cfpAutoToggleBtn')?.addEventListener('click', _toggle);
            if (!_cntTimer) _cntTimer = setInterval(_updateUI, 1000);
            if (_enabled) _start();
        })();

        // K线截图上传
        klineInput?.addEventListener('change', () => {
            const file = klineInput.files && klineInput.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const model = extractMasksFromImage(img);
                    if (!model) {
                        klineImageData = null;
                        if (klineMatchBtn) klineMatchBtn.disabled = true;
                        if (klineResult) klineResult.textContent = '未识别到标准红/绿方柱蜡烛（含空心线框形态），请上传主图K线截图';
                        return;
                    }
                    klineImageData = model;
                    // 预览显示：直接绘制裁切后的128x128图
                    const pctx = klinePreview?.getContext('2d');
                    if (pctx && klinePreview) {
                        pctx.clearRect(0, 0, klinePreview.width, klinePreview.height);
                        pctx.drawImage(model.previewCanvas, 0, 0, klinePreview.width, klinePreview.height);
                    }
                    if (klineMatchBtn) klineMatchBtn.disabled = false;
                    if (klineResult) klineResult.textContent = `已加载：${file.name}\n仅识别红/绿方柱蜡烛（支持空心线框+上下影线）\n未触及格子将被强约束为“不显示”`;
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });

        // 执行K线匹配并写入记录
        klineMatchBtn?.addEventListener('click', () => {
            if (!klineImageData) return;
            const hit = searchMostSimilarTotem(klineImageData);
            const code = hit.code;
            const source = (klineInput?.files && klineInput.files[0] && klineInput.files[0].name) || 'upload';
            applyMatchedCode(code, hit.score, source, klinePreview, 'image', '图像检索');

            if (klineResult) {
                const sim = Math.max(0, 100 - hit.score * 8).toFixed(1);
                klineResult.textContent = `最相似图腾：${code}\n匹配分：${sim}%（约束误差 ${hit.score.toFixed(2)}）\n规则：仅红/绿方柱蜡烛（含空心线框）；未触及格子不显示；实体限定黑区、针可超出\n已写入该图腾的K线匹配记录`;
            }
        });

        // 定时同步翻页按钮
        setInterval(updatePageBtns, 500);

        // 网格内容变化时自动同步点亮状态
        const gridEl = document.getElementById('allTotemCatalogGrid');
        if (gridEl) {
            new MutationObserver(updateLitStates).observe(gridEl, { childList: true });
        }
    });

})();
