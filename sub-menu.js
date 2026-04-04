/* ══════════════════════════════════════════════════════
   BITOTEM — Sub-page shared JS
   SubNav scroll border + INDEX overlay + C/Si counter
   ══════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ── SubNav scroll border ────────────────────────────
  const nav = document.querySelector('.subnav');
  if (nav) {
    window.addEventListener('scroll', () => {
      nav.classList.toggle('scrolled', window.scrollY > 10);
    }, { passive: true });
  }

  // ── C/Si counter — uses BitotemAlignment if available, else inline mock ─
  function _inlineMockCounts() {
    try {
      const LAUNCH = new Date('2026-04-15').getTime();
      const days   = Math.floor((Date.now() - LAUNCH) / 86400000);
      let c = 847, si = 224;
      for (let d = 0; d < days; d++) {
        const h = Math.imul(d + 1, 2654435761) >>> 0;
        c  += 37 + (h % 13) - 6;
        si +=  8 + (h % 5)  - 2;
      }
      if (days < 0) { const a = Math.abs(days); c = Math.max(100, 847 - a*37); si = Math.max(20, 224 - a*8); }
      return { c, si };
    } catch { return { c: 847, si: 224 }; }
  }

  function updateCountDisplay(c, si) {
    const str = 'C ' + c + ' · Si ' + si;
    document.querySelectorAll('.sub-menu-count').forEach(el => el.textContent = str);
  }

  // Show synchronously first, then update async if BitotemAlignment is available
  (function () {
    const sync = _inlineMockCounts();
    updateCountDisplay(sync.c, sync.si);
    // After alignment.js loads, try async update
    if (window.BitotemAlignment) {
      window.BitotemAlignment.getGlobalCounts().then(d => updateCountDisplay(d.carbon, d.silicon)).catch(() => {});
    } else {
      // alignment.js may not be loaded yet — try again after DOMContentLoaded
      document.addEventListener('DOMContentLoaded', function () {
        const BA = window.BitotemAlignment;
        if (BA) BA.getGlobalCounts().then(d => updateCountDisplay(d.carbon, d.silicon)).catch(() => {});
      });
    }
  })();

  // ── Invert colors (global, persisted) ──────────────
  const _IK = 'bitotem-invert';
  // Pages with a light base background (e.g. totem.html) mark themselves with
  // data-base-invert="1" on <html>. For them the filter logic is reversed:
  //   Si (inv=false) → apply filter:invert(1) to make light page dark
  //   C  (inv=true)  → no filter, light page stays light
  const _BASE_INV = document.documentElement.dataset.baseInvert === '1';

  function _readInvert() {
    try { var v = sessionStorage.getItem(_IK); if (v !== null) return v === '1'; } catch(e){}
    try { return localStorage.getItem(_IK) === '1'; } catch(e){}
    return false;
  }
  function _saveInvert(on) {
    try { sessionStorage.setItem(_IK, on ? '1' : ''); } catch(e){}
    try { localStorage.setItem(_IK, on ? '1' : ''); } catch(e){}
  }

  // Step 1: apply state unconditionally — independent of button existence
  let _inverted = _readInvert();
  function _applyInvert(state, btn) {
    _inverted = state;
    const doFilter = _BASE_INV ? !_inverted : _inverted;
    document.documentElement.style.filter = doFilter ? 'invert(1)' : '';
    if (btn) {
      const lbl = btn.querySelector('.subnav-inv-label');
      if (lbl) lbl.textContent = _inverted ? 'C' : 'Si';
      btn.classList.toggle('active', _inverted);
    }
    _saveInvert(_inverted);
  }
  // Initial application (before button is created)
  { const doFilter = _BASE_INV ? !_inverted : _inverted;
    if (doFilter) document.documentElement.style.filter = 'invert(1)'; }

  // Step 2: wire up the button (only if subnav exists)
  (function initInvert() {
    const idxBtn = document.querySelector('.subnav-index');
    if (!idxBtn) return;
    const parent = idxBtn.parentElement;

    const wrap = document.createElement('div');
    wrap.className = 'subnav-right';

    const invertBtn = document.createElement('button');
    invertBtn.className = 'subnav-invert';
    invertBtn.title = 'Toggle carbon / silicon view';
    invertBtn.innerHTML = `<span class="subnav-inv-label">${_inverted ? 'C' : 'Si'}</span><span class="subnav-inv-icon">◑</span>`;
    invertBtn.classList.toggle('active', _inverted);

    const sep = document.createElement('span');
    sep.className = 'subnav-sep';
    sep.textContent = '·';

    parent.removeChild(idxBtn);
    wrap.appendChild(invertBtn);
    wrap.appendChild(sep);
    wrap.appendChild(idxBtn);
    parent.appendChild(wrap);

    invertBtn.addEventListener('click', () => { _applyInvert(!_inverted, invertBtn); });
  })();

  // ── INDEX overlay ───────────────────────────────────
  const menu    = document.getElementById('sub-index-menu');
  const closeBtn = document.getElementById('sub-close-menu');
  const indexBtns = document.querySelectorAll('.subnav-index');

  function openMenu() {
    if (!menu) return;
    menu.classList.add('open');
    menu.setAttribute('aria-hidden', 'false');
    document.querySelectorAll('.sub-menu-item').forEach((el, i) => {
      el.style.transitionDelay = (i * 55) + 'ms';
    });
  }

  function closeMenu() {
    if (!menu) return;
    menu.classList.remove('open');
    menu.setAttribute('aria-hidden', 'true');
    document.querySelectorAll('.sub-menu-item').forEach(el => {
      el.style.transitionDelay = '0ms';
    });
  }

  let menuIsOpen = false;
  function toggleMenu() { menuIsOpen ? closeMenu() : openMenu(); menuIsOpen = !menuIsOpen; }

  indexBtns.forEach(btn => {
    btn.addEventListener('click', e => { e.stopPropagation(); toggleMenu(); });
    btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') toggleMenu(); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuIsOpen) { closeMenu(); menuIsOpen = false; } });
  document.addEventListener('click', e => {
    if (menuIsOpen && menu && !menu.contains(e.target)) { closeMenu(); menuIsOpen = false; }
  });
  document.querySelectorAll('.sub-menu-item').forEach(el => el.addEventListener('click', () => { closeMenu(); menuIsOpen = false; }));

  // ── BCOS grid renderer ──────────────────────────────
  const BCOS = [
    [1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1],
    [1,1,0,0],[0,1,1,0],[0,0,1,1],
    [1,1,1,0],[0,1,1,1],[1,1,1,1],
  ];

  window.renderTotemGrid = function (containerEl, totemId) {
    const digits = String(totemId).padStart(4, '0').split('').map(Number);
    const grid   = [[],[],[],[]];
    for (let col = 0; col < 4; col++) {
      const bcos = BCOS[digits[col]];
      for (let row = 0; row < 4; row++) grid[row][col] = bcos[row];
    }
    containerEl.classList.add('totem-grid');
    containerEl.innerHTML = '';
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cell = document.createElement('div');
        cell.className = 'totem-cell' + (grid[row][col] ? ' on' : '');
        containerEl.appendChild(cell);
      }
    }
  };

})();
