/**
 * BITOTEM — "Why 16?" Mini Games
 * 4 clickable modules → each opens a 3-question quiz
 * Points saved to localStorage, leaderboard shown in System section
 */
const SG = (function () {

  /* ──────────────────────────────────────────────
     GAME DATA
  ────────────────────────────────────────────── */
  const GAMES = {
    g1: {
      title: '2⁴ — Square Geometry',
      qs: [
        {
          q: 'In a 4×4 grid, how many 1×1 unit squares are there?',
          opts: ['12', '14', '16', '18'],
          ans: 2,
          note: '4 × 4 = 16 unit squares.',
          vis: 'count1x1'
        },
        {
          q: 'How many 2×2 squares can you find inside a 4×4 grid?',
          opts: ['4', '6', '9', '12'],
          ans: 2,
          note: '3 × 3 starting positions = 9 squares.',
          vis: 'count2x2'
        },
        {
          q: 'Counting all sizes (1×1, 2×2, 3×3, 4×4) — how many squares total?',
          opts: ['24', '28', '30', '36'],
          ans: 2,
          note: '16 + 9 + 4 + 1 = 30 total squares.',
          vis: 'countAll'
        }
      ]
    },
    g2: {
      title: '4 bits — Binary States',
      qs: [
        {
          q: 'The 4-bit pattern 1111 (all active) equals what decimal value?',
          opts: ['12', '14', '15', '16'],
          ans: 2,
          note: '8 + 4 + 2 + 1 = 15.',
          vis: 'bits1111'
        },
        {
          q: 'Which 4-bit binary pattern represents the decimal number 10?',
          opts: ['1001', '1010', '1100', '0110'],
          ans: 1,
          note: '1010 = 8 + 0 + 2 + 0 = 10.',
          vis: 'bits1010'
        },
        {
          q: 'How many distinct patterns can 4 bits encode?',
          opts: ['8', '12', '16', '32'],
          ans: 2,
          note: '2⁴ = 16 unique states — the foundation of Bitotem.',
          vis: 'bitsAll'
        }
      ]
    },
    g3: {
      title: '0x — Hex Cipher',
      qs: [
        {
          q: 'What is the decimal value of the hexadecimal digit 0xA?',
          opts: ['8', '9', '10', '11'],
          ans: 2,
          note: 'A is the 11th hex symbol, value = 10.',
          vis: 'hexA'
        },
        {
          q: '0xF is the highest single hex digit. Its decimal value?',
          opts: ['14', '15', '16', '17'],
          ans: 1,
          note: 'F = 15. The next step, 0x10, equals 16.',
          vis: 'hexF'
        },
        {
          q: 'What decimal number does 0x10 represent?',
          opts: ['15', '16', '17', '18'],
          ans: 1,
          note: '0x10 = 1 × 16 + 0 = 16. A new cycle begins.',
          vis: 'hex10'
        }
      ]
    },
    g4: {
      title: '⊖⊕ — Equilibrium',
      qs: [
        {
          q: 'A perfectly balanced 4×4 Bitotem has equal black and white cells. How many of each?',
          opts: ['6', '7', '8', '9'],
          ans: 2,
          note: '16 cells ÷ 2 = 8 black, 8 white.',
          vis: 'balanced'
        },
        {
          q: 'The count of black cells in a 4×4 Bitotem can range from:',
          opts: ['1 to 15', '0 to 15', '0 to 16', '2 to 14'],
          ans: 2,
          note: '0 (all white) to 16 (all black) — 17 possible energy levels.',
          vis: 'range'
        },
        {
          q: 'In a checkerboard 4×4 grid, how many adjacent cell pairs have DIFFERENT colors?',
          opts: ['12', '16', '24', '32'],
          ans: 2,
          note: '12 horizontal + 12 vertical = 24 maximally contrasting pairs.',
          vis: 'checker'
        }
      ]
    }
  };

  const GAME_KEYS  = Object.keys(GAMES);
  const MAX_TIME   = 10;   // seconds per question
  const PTS_BASE   = 10;
  const PTS_FAST   = 5;    // bonus if answered within FAST_THRESHOLD seconds
  const FAST_THR   = 5;

  /* ── State ── */
  let _gid       = null;
  let _qIdx      = 0;
  let _pts       = 0;
  let _timer     = null;
  let _timeLeft  = MAX_TIME;
  let _answered  = false;
  let _rafId     = null;
  let _animFrame = 0;

  /* ── DOM refs ── */
  let overlay, dotEls, liveScoreEl, canvasEl, ctx,
      questionEl, noteEl, timerFill, choicesEl,
      resultEl, grScoreEl, grMsgEl;

  /* ──────────────────────────────────────────────
     LOCAL STORAGE
  ────────────────────────────────────────────── */
  function _load() {
    try { return JSON.parse(localStorage.getItem('bt_game') || '{"total":0,"games":{}}'); }
    catch { return { total: 0, games: {} }; }
  }
  function _save(gid, pts) {
    const s = _load();
    if (pts > (s.games[gid] || 0)) {
      s.games[gid] = pts;
      s.total = Object.values(s.games).reduce((a, b) => a + b, 0);
      localStorage.setItem('bt_game', JSON.stringify(s));
    }
    return _load();
  }
  function _myName() {
    try {
      const u = JSON.parse(localStorage.getItem('bitotem_user') || 'null');
      if (u?.name) return u.name.split(' ')[0];
    } catch {}
    return 'You';
  }

  /* ──────────────────────────────────────────────
     CANVAS VISUALIZATIONS
  ────────────────────────────────────────────── */
  const CW = 200;
  const CELL = CW / 4;

  function _clear() { ctx.clearRect(0, 0, CW, CW); }

  function _grid(lineAlpha) {
    ctx.strokeStyle = `rgba(0,0,0,${lineAlpha || 0.10})`;
    ctx.lineWidth = 0.8;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, CW); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(CW, i * CELL); ctx.stroke();
    }
  }

  function _fillCell(r, c, color) {
    ctx.fillStyle = color;
    ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
  }

  function _highlightRect(r, c, sz, color, alpha) {
    ctx.fillStyle = color || `rgba(0,0,0,${alpha || 0.14})`;
    ctx.fillRect(c * CELL, r * CELL, sz * CELL, sz * CELL);
    ctx.strokeStyle = `rgba(0,0,0,0.55)`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(c * CELL + 0.75, r * CELL + 0.75, sz * CELL - 1.5, sz * CELL - 1.5);
  }

  /* Visuals map */
  const VISUALS = {

    /* Game 1 */
    count1x1(frame) {
      _clear(); _grid(0.10);
      const f = Math.floor(frame / 6) % 16;
      const r = Math.floor(f / 4), c = f % 4;
      _highlightRect(r, c, 1, 'rgba(0,0,0,0.18)');
      // Count label
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.font = '500 11px "Helvetica Neue",sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${f + 1} / 16`, CW - 6, CW - 6);
    },

    count2x2(frame) {
      _clear(); _grid(0.10);
      const positions = [];
      for (let r = 0; r <= 2; r++) for (let c = 0; c <= 2; c++) positions.push([r, c]);
      const idx = Math.floor(frame / 8) % positions.length;
      const [r, c] = positions[idx];
      _highlightRect(r, c, 2, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.font = '500 11px "Helvetica Neue",sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${idx + 1} / 9`, CW - 6, CW - 6);
    },

    countAll(frame) {
      _clear(); _grid(0.10);
      const tick = Math.floor(frame / 14);
      if (tick % 4 < 1) {
        const f = Math.floor(frame / 3) % 16;
        _highlightRect(Math.floor(f/4), f%4, 1, 'rgba(0,0,0,0.14)');
      } else if (tick % 4 < 2) {
        const ps = []; for (let r=0;r<=2;r++) for (let c=0;c<=2;c++) ps.push([r,c]);
        const [r,c] = ps[Math.floor(frame/5) % 9];
        _highlightRect(r, c, 2, 'rgba(0,0,0,0.14)');
      } else if (tick % 4 < 3) {
        const ps = []; for (let r=0;r<=1;r++) for (let c=0;c<=1;c++) ps.push([r,c]);
        const [r,c] = ps[Math.floor(frame/6) % 4];
        _highlightRect(r, c, 3, 'rgba(0,0,0,0.12)');
      } else {
        _highlightRect(0, 0, 4, 'rgba(0,0,0,0.10)');
      }
    },

    /* Game 2 */
    bits1111(frame) {
      _clear(); _grid(0.07);
      const pulse = 0.55 + 0.2 * Math.sin(frame * 0.08);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const p = 0.55 + 0.2 * Math.sin(frame * 0.08 + (r * 4 + c) * 0.2);
        _fillCell(r, c, `rgba(0,0,0,${p.toFixed(2)})`);
      }
    },

    bits1010(frame) {
      _clear(); _grid(0.07);
      const pat = [1,0,1,0];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const on = pat[c];
          if (on) {
            const p = 0.60 + 0.15 * Math.sin(frame * 0.09 + c * 0.5);
            _fillCell(r, c, `rgba(0,0,0,${p.toFixed(2)})`);
          } else {
            _fillCell(r, c, `rgba(240,240,240,0.9)`);
          }
        }
      }
    },

    bitsAll(frame) {
      _clear(); _grid(0.07);
      const state = Math.floor(frame / 4) % 16;
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(i / 4), c = i % 4;
        const on = (state >> (15 - i)) & 1;
        _fillCell(r, c, on ? 'rgba(0,0,0,0.75)' : 'rgba(236,236,236,0.9)');
      }
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.font = '500 10px "Helvetica Neue",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`State ${state + 1} / 16`, CW / 2, CW - 6);
    },

    /* Game 3 */
    hexA(frame) {
      _clear(); _grid(0.07);
      // Fill cells like "A" pattern (10 = 1010 in binary for each row)
      const pat = [[1,0,1,0],[0,1,0,1],[1,0,1,0],[0,1,0,1]];
      const p = 0.60 + 0.15 * Math.sin(frame * 0.07);
      pat.forEach((row, r) => row.forEach((v, c) => {
        _fillCell(r, c, v ? `rgba(0,0,0,${p.toFixed(2)})` : 'rgba(236,236,236,0.9)');
      }));
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.font = 'bold 36px "Helvetica Neue",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', CW / 2, CW / 2);
      ctx.textBaseline = 'alphabetic';
    },

    hexF(frame) {
      _clear(); _grid(0.07);
      const pat = [[1,1,1,1],[1,1,1,0],[1,0,0,0],[1,0,0,0]];
      const p = 0.60 + 0.15 * Math.sin(frame * 0.07);
      pat.forEach((row, r) => row.forEach((v, c) => {
        _fillCell(r, c, v ? `rgba(0,0,0,${p.toFixed(2)})` : 'rgba(236,236,236,0.9)');
      }));
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.font = 'bold 36px "Helvetica Neue",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('F', CW / 2, CW / 2);
      ctx.textBaseline = 'alphabetic';
    },

    hex10(frame) {
      _clear(); _grid(0.07);
      // 0x10 = 16, show a cycle-start animation
      const prog = (frame % 64) / 64;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const idx = r * 4 + c;
        const lit = idx < Math.floor(prog * 16 + 1);
        _fillCell(r, c, lit ? 'rgba(0,0,0,0.70)' : 'rgba(236,236,236,0.9)');
      }
      if (Math.floor(prog * 16) >= 15) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.font = 'bold 28px "Helvetica Neue",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('0x10', CW / 2, CW / 2);
        ctx.textBaseline = 'alphabetic';
      }
    },

    /* Game 4 */
    balanced(frame) {
      _clear(); _grid(0.07);
      // Half black half white, slowly shifting
      const offset = Math.floor(frame / 20) % 16;
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(i / 4), c = i % 4;
        const on = ((i + offset) % 2 === 0);
        _fillCell(r, c, on ? 'rgba(0,0,0,0.72)' : 'rgba(236,236,236,0.9)');
      }
    },

    range(frame) {
      _clear(); _grid(0.07);
      const pct = (Math.sin(frame * 0.035) + 1) / 2; // 0 to 1
      const count = Math.round(pct * 16);
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(i / 4), c = i % 4;
        _fillCell(r, c, i < count ? 'rgba(0,0,0,0.72)' : 'rgba(236,236,236,0.9)');
      }
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.font = '500 10px "Helvetica Neue",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${count} / 16 active`, CW / 2, CW - 6);
    },

    checker(frame) {
      _clear(); _grid(0.07);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const on = (r + c) % 2 === 0;
        const p = on
          ? 0.65 + 0.12 * Math.sin(frame * 0.07 + (r + c) * 0.4)
          : 0;
        _fillCell(r, c, on ? `rgba(0,0,0,${p.toFixed(2)})` : 'rgba(236,236,236,0.9)');
      }
    }
  };

  function _startAnim(visKey) {
    cancelAnimationFrame(_rafId);
    _animFrame = 0;
    const fn = VISUALS[visKey];
    if (!fn) return;
    function loop() {
      fn(_animFrame++);
      _rafId = requestAnimationFrame(loop);
    }
    loop();
  }

  function _stopAnim() {
    cancelAnimationFrame(_rafId);
    _rafId = null;
  }

  /* ──────────────────────────────────────────────
     GAME FLOW
  ────────────────────────────────────────────── */
  function openGame(gid) {
    _gid      = gid;
    _qIdx     = 0;
    _pts      = 0;
    _answered = false;

    // Reset result view
    resultEl.style.display  = 'none';
    choicesEl.style.display = '';
    questionEl.style.display = '';
    noteEl.style.display    = '';
    canvasEl.style.display  = '';
    canvasEl.parentElement.querySelector('.game-timer-wrap').style.display = '';

    // Game title
    overlay.querySelector('.game-title').textContent = GAMES[gid].title;

    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    _showQ(0);
  }

  function _showQ(idx) {
    const q = GAMES[_gid].qs[idx];
    _answered = false;
    _timeLeft = MAX_TIME;

    // Progress dots
    dotEls.forEach((d, i) => {
      d.classList.toggle('gd-done',    i < idx);
      d.classList.toggle('gd-current', i === idx);
      d.classList.toggle('gd-future',  i > idx);
    });

    liveScoreEl.textContent = _pts + ' pts';
    questionEl.textContent  = q.q;
    noteEl.style.display    = 'none';
    noteEl.textContent      = '';

    // Timer bar — reset then animate
    timerFill.style.transition = 'none';
    timerFill.style.width      = '100%';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      timerFill.style.transition = `width ${MAX_TIME}s linear`;
      timerFill.style.width      = '0%';
    }));

    // Choice buttons
    choicesEl.innerHTML = '';
    q.opts.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className   = 'gc-btn';
      btn.textContent = opt;
      btn.addEventListener('click', () => _handleAnswer(i));
      choicesEl.appendChild(btn);
    });

    // Canvas visual
    _startAnim(q.vis);

    // Countdown
    clearInterval(_timer);
    _timer = setInterval(() => {
      _timeLeft--;
      if (_timeLeft <= 0 && !_answered) {
        clearInterval(_timer);
        _handleAnswer(-1);
      }
    }, 1000);
  }

  function _handleAnswer(choiceIdx) {
    if (_answered) return;
    _answered = true;
    clearInterval(_timer);
    _stopAnim();

    const q   = GAMES[_gid].qs[_qIdx];
    const ok  = choiceIdx === q.ans;
    const fast = ok && _timeLeft >= MAX_TIME - FAST_THR;

    // Highlight buttons
    choicesEl.querySelectorAll('.gc-btn').forEach((btn, i) => {
      if (i === q.ans) btn.classList.add('gc-correct');
      else if (i === choiceIdx && !ok) btn.classList.add('gc-wrong');
    });

    // Draw the correct answer on canvas
    const fn = VISUALS[q.vis];
    if (fn) { _clear(); fn(60); }

    // Show explanation
    noteEl.style.display = '';
    noteEl.textContent   = (ok ? '✓ ' : '✗ ') + q.note;
    noteEl.className     = 'game-note ' + (ok ? 'note-ok' : 'note-err');

    if (ok) {
      _pts += PTS_BASE;
      if (fast) _pts += PTS_FAST;
    }
    liveScoreEl.textContent = _pts + ' pts';

    setTimeout(() => {
      if (_qIdx < 2) {
        _qIdx++;
        _showQ(_qIdx);
      } else {
        _showResult();
      }
    }, 1400);
  }

  function _showResult() {
    const maxPts = 3 * (PTS_BASE + PTS_FAST);
    _save(_gid, _pts);
    renderLeaderboard();

    choicesEl.style.display = 'none';
    questionEl.style.display = 'none';
    noteEl.style.display    = 'none';
    canvasEl.parentElement.querySelector('.game-timer-wrap').style.display = 'none';
    resultEl.style.display  = 'flex';

    grScoreEl.textContent = _pts;
    const pct = _pts / maxPts;
    grMsgEl.textContent = pct === 1
      ? 'Perfect. The system recognizes you.'
      : pct >= 0.6
        ? 'Strong intuition for structure.'
        : 'The grid reveals itself slowly.';

    dotEls.forEach(d => {
      d.classList.remove('gd-current', 'gd-future');
      d.classList.add('gd-done');
    });

    // Show final canvas (checker or balanced)
    _startAnim('checker');
  }

  function closeGame() {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
    clearInterval(_timer);
    _stopAnim();
  }

  /* ──────────────────────────────────────────────
     LEADERBOARD
  ────────────────────────────────────────────── */
  const SEEDS = [
    { name: 'Aria',   loc: 'Silicon Valley', score: 172 },
    { name: 'Kaito',  loc: 'Tokyo',          score: 165 },
    { name: 'Mia',    loc: 'Berlin',         score: 158 },
    { name: 'Leon',   loc: 'Paris',          score: 143 },
    { name: 'Zhen',   loc: 'Shanghai',       score: 137 },
    { name: 'Elan',   loc: 'New York',       score: 121 },
  ];

  function renderLeaderboard() {
    const listEl = document.getElementById('srList');
    if (!listEl) return;

    const s    = _load();
    const me   = _myName();
    const entries = [...SEEDS, { name: me, loc: '— You —', score: s.total, isMe: true }]
      .sort((a, b) => b.score - a.score);

    const maxScore = entries[0].score || 1;

    listEl.innerHTML = entries.slice(0, 8).map((e, i) => {
      const barW = Math.round((e.score / maxScore) * 100);
      return `
      <div class="sr-row${e.isMe ? ' sr-me' : ''}">
        <span class="sr-rank">${i + 1}</span>
        <div class="sr-info">
          <span class="sr-name">${e.name}</span>
          <span class="sr-loc">${e.loc}</span>
        </div>
        <div class="sr-bar-wrap">
          <div class="sr-bar" style="width:${barW}%"></div>
        </div>
        <span class="sr-pts">${e.score}</span>
      </div>`;
    }).join('');
  }

  /* ──────────────────────────────────────────────
     INIT
  ────────────────────────────────────────────── */
  function init() {
    overlay     = document.getElementById('gameOverlay');
    if (!overlay) return;

    dotEls      = Array.from(overlay.querySelectorAll('.gd'));
    liveScoreEl = document.getElementById('gameLiveScore');
    canvasEl    = document.getElementById('gameCanvas');
    ctx         = canvasEl?.getContext('2d');
    questionEl  = document.getElementById('gameQuestion');
    noteEl      = document.getElementById('gameNote');
    timerFill   = document.getElementById('gameTimerFill');
    choicesEl   = document.getElementById('gameChoices');
    resultEl    = document.getElementById('gameResult');
    grScoreEl   = document.getElementById('grScore');
    grMsgEl     = document.getElementById('grMsg');

    // Wire system-point cards to games
    document.querySelectorAll('.system-point').forEach((el, i) => {
      if (i < GAME_KEYS.length) {
        el.dataset.game = GAME_KEYS[i];
        el.classList.add('sp-playable');
        el.addEventListener('click', () => openGame(GAME_KEYS[i]));
      }
    });

    // Modal close
    document.getElementById('gameClose').addEventListener('click', closeGame);
    document.getElementById('grRetry').addEventListener('click', () => {
      closeGame(); setTimeout(() => openGame(_gid), 60);
    });
    document.getElementById('grContinue').addEventListener('click', closeGame);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeGame(); });

    // Leaderboard toggle
    const rankToggle = document.getElementById('rankToggle');
    const rankBody   = document.getElementById('rankBody');
    if (rankToggle && rankBody) {
      rankToggle.addEventListener('click', () => {
        const open = rankBody.classList.toggle('rank-open');
        rankToggle.textContent = open ? '▲ Rankings' : '▼ Rankings';
      });
    }

    renderLeaderboard();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', SG.init);
