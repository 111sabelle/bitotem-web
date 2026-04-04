/**
 * BITOTEM — Alignment Data Module
 *
 * Supports two modes controlled by window.BITOTEM_DATA_MODE:
 *   'mock' (default) — localStorage + deterministic time-based counters
 *   'live'           — real API endpoints (set after backend is live)
 *
 * To switch to live mode, add this before loading this script:
 *   <script>window.BITOTEM_DATA_MODE = 'live';</script>
 */
(function () {
  'use strict';

  const DATA_MODE   = window.BITOTEM_DATA_MODE || 'mock';
  const LAUNCH_DATE = new Date('2026-04-15').getTime();

  // localStorage keys
  const PREFIX  = 'bitotem-align-';   // per-totem: PREFIX + code
  const KEY_C   = 'bt_c';
  const KEY_SI  = 'bt_si';

  // Agent type detection (shared with index.html)
  const UA         = navigator.userAgent || '';
  const IS_SILICON = /bot|crawler|spider|GPTBot|Claude|Anthropic|OpenAI|Perplexity|Google|Bingbot|Baiduspider|DuckDuck|Semrush|Ahrefs|moz\/|slurp|facebookexternalhit|Twitterbot/i.test(UA);

  // ── Mock: deterministic daily-growth global counters ──────────────────────
  // Growth feels organic but never random — same value for the same day,
  // visually "alive" across sessions.
  function _mockGlobalCounts() {
    const daysSince = Math.floor((Date.now() - LAUNCH_DATE) / 86400000);
    const BASE_C = 847, BASE_Si = 224;
    let c = BASE_C, si = BASE_Si;
    for (let d = 0; d < daysSince; d++) {
      // Deterministic per-day hash (Knuth multiplicative)
      const h = Math.imul(d + 1, 2654435761) >>> 0;
      c  += 37 + (h % 13) - 6;   // 31–43 per day
      si +=  8 + (h % 5)  - 2;   //  6–10 per day
    }
    // Before launch: show plausible "pre-launch" values (count backwards)
    if (daysSince < 0) {
      const absD = Math.abs(daysSince);
      c  = Math.max(100, BASE_C  - absD * 37);
      si = Math.max( 20, BASE_Si - absD *  8);
    }
    return { carbon: c, silicon: si };
  }

  // ── Mock: read per-totem records from localStorage ───────────────────────
  function _readLocal(code) {
    try {
      const s = localStorage.getItem(PREFIX + code);
      if (s) return JSON.parse(s);
    } catch {}
    return { c: 0, si: 0, records: [] };
  }

  function _writeLocal(code, data) {
    try { localStorage.setItem(PREFIX + code, JSON.stringify(data)); } catch {}
  }

  function _mockGetTotemAlignments(totemId) {
    const code = String(totemId).padStart(4, '0');
    const d = _readLocal(code);
    return { carbon: d.c || 0, silicon: d.si || 0, records: d.records || [] };
  }

  function _mockSubmitAlignment(data) {
    const code   = String(data.totemId).padStart(4, '0');
    const stored = _readLocal(code);
    stored.records = stored.records || [];
    stored.c  = stored.c  || 0;
    stored.si = stored.si || 0;

    const isSi = (data.agentType || (IS_SILICON ? 'silicon' : 'carbon')) === 'silicon';
    if (isSi) stored.si++; else stored.c++;

    stored.records.push({
      type:    isSi ? 'silicon' : 'carbon',
      method:  data.method  || 'seed',       // seed | camera | image | kline | api
      label:   data.label   || '',            // e.g. 'BTC · 日线'
      timeISO: new Date().toISOString(),
      tz:      Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    });
    if (stored.records.length > 100) stored.records = stored.records.slice(-100);
    _writeLocal(code, stored);

    // Also bump the global localStorage counter (keeps homepage count in sync)
    try {
      const gk = isSi ? KEY_SI : KEY_C;
      localStorage.setItem(gk, (parseInt(localStorage.getItem(gk) || '0', 10) + 1).toString());
    } catch {}

    return { success: true };
  }

  // ── Aligned-code set helpers (for explore page markers) ─────────────────
  // Returns an object keyed by code → { c, si, records, first, last }
  function _allTotemStats() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) {
          const code = k.slice(PREFIX.length);
          if (/^\d{4}$/.test(code)) {
            try { out[code] = JSON.parse(localStorage.getItem(k)); } catch {}
          }
        }
      }
    } catch {}
    // Also merge data from alignDB's newer format (bitotem_totem_stats_v1)
    try {
      const db = JSON.parse(localStorage.getItem('bitotem_totem_stats_v1'));
      if (db && db.totems) {
        Object.entries(db.totems).forEach(([code, rec]) => {
          if (!out[code]) out[code] = { c: 0, si: 0, records: [] };
          out[code]._alignDBn  = rec.n || 0;
          out[code]._first     = rec.first;
          out[code]._last      = rec.last;
        });
      }
    } catch {}
    return out;
  }

  // ── Public API ────────────────────────────────────────────────────────────
  window.BitotemAlignment = {

    /** Returns { carbon, silicon } for the global counter display. */
    async getGlobalCounts() {
      if (DATA_MODE === 'mock') return _mockGlobalCounts();
      try {
        const res = await fetch('/api/stats');
        if (!res.ok) throw new Error('stats ' + res.status);
        return await res.json();
      } catch { return _mockGlobalCounts(); }
    },

    /** Returns { carbon, silicon, records[] } for a specific totem. */
    async getTotemAlignments(totemId) {
      if (DATA_MODE === 'mock') return _mockGetTotemAlignments(totemId);
      try {
        const res = await fetch(`/api/totem-alignments?id=${totemId}`);
        if (!res.ok) throw new Error('alignments ' + res.status);
        return await res.json();
      } catch { return _mockGetTotemAlignments(totemId); }
    },

    /**
     * Submit an alignment record.
     * data: { totemId, method, label?, agentType? }
     */
    async submitAlignment(data) {
      // Always write locally first (offline-safe)
      _mockSubmitAlignment(data);
      if (DATA_MODE !== 'live') return { success: true };
      try {
        await fetch('/api/align', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...data,
            agentType: data.agentType || (IS_SILICON ? 'silicon' : 'carbon'),
            tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            timeISO: new Date().toISOString(),
          }),
        });
      } catch {}
      return { success: true };
    },

    /** Detect whether current visitor is carbon (human) or silicon (bot/API). */
    detectAgentType() {
      return IS_SILICON ? 'silicon' : 'carbon';
    },

    /**
     * Returns an array of 4-digit codes the user has aligned with on this device.
     * Sorted by most-recently aligned first.
     */
    getAlignedCodes() {
      const stats = _allTotemStats();
      return Object.entries(stats)
        .sort((a, b) => (b[1]._last || 0) - (a[1]._last || 0))
        .map(([code]) => code);
    },

    /**
     * Returns per-totem stats object: { code → { c, si, n, first, last } }
     * c/si = carbon/silicon aligner counts; n = total alignments on this device.
     */
    allTotemStats() { return _allTotemStats(); },

    /** Convenience: format a date string to "YYYY.MM.DD HH:mm" */
    fmtTime(iso) {
      try {
        const d = new Date(iso);
        const Y = d.getFullYear();
        const M = String(d.getMonth() + 1).padStart(2, '0');
        const D = String(d.getDate()).padStart(2, '0');
        const h = String(d.getHours()).padStart(2, '0');
        const m = String(d.getMinutes()).padStart(2, '0');
        return `${Y}.${M}.${D} ${h}:${m}`;
      } catch { return iso; }
    },

    DATA_MODE,
    IS_SILICON,
  };
})();
