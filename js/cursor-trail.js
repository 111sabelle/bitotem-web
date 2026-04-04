/**
 * BITOTEM — 16-cell pixel cursor trail
 * Mouse trail that dissolves into 4×4 B&W grid patterns at its end.
 */
(function () {
  const canvas = document.createElement('canvas');
  canvas.style.cssText =
    'position:fixed;top:0;left:0;pointer-events:none;z-index:99999;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let W = (canvas.width  = window.innerWidth);
  let H = (canvas.height = window.innerHeight);
  window.addEventListener('resize', () => {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  });

  /* ── Config ── */
  const CELL     = 3;          // px per grid cell
  const GRID     = 4;          // 4×4 cells
  const SZ       = CELL * GRID; // total sprite size = 12 px
  const SPAWN_D  = 13;         // min px between spawn points
  const MAX_P    = 60;         // max live particles
  const LIFE_MIN = 20;
  const LIFE_MAX = 34;

  /* ── Particles ── */
  const particles = [];
  let lastX = -9999, lastY = -9999;

  function randPattern() {
    // Slightly bias toward sparse, architectural-looking patterns
    return Array.from({ length: 16 }, () => Math.random() > 0.42 ? 1 : 0);
  }

  function Particle(x, y) {
    this.x       = x;
    this.y       = y;
    this.pat     = randPattern();
    this.life    = 0;
    this.maxLife = (LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN)) | 0;
  }

  Particle.prototype.draw = function () {
    const t = this.life / this.maxLife; // 0 → 1

    // Opacity: fast fade-in (0–0.18), hold, smooth fade-out
    let alpha;
    if (t < 0.18) {
      alpha = (t / 0.18);
    } else {
      alpha = 1 - (t - 0.18) / 0.82;
    }
    alpha = Math.max(0, alpha * 0.72);

    // Scale: pop in from 0.3 → 1.0 during fade-in phase
    const scale = t < 0.18 ? 0.3 + 0.7 * (t / 0.18) : 1.0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.x, this.y);
    ctx.scale(scale, scale);

    const ox = -(SZ / 2);
    const oy = -(SZ / 2);

    for (let i = 0; i < 16; i++) {
      const col = i % GRID;
      const row = (i / GRID) | 0;
      const px  = ox + col * CELL;
      const py  = oy + row * CELL;

      if (this.pat[i]) {
        // Active cell — dark
        ctx.fillStyle = '#111111';
        ctx.fillRect(px, py, CELL - 0.5, CELL - 0.5);
      } else {
        // Inactive cell — near-white with hairline border so grid reads
        ctx.fillStyle = 'rgba(248,248,248,0.92)';
        ctx.fillRect(px, py, CELL - 0.5, CELL - 0.5);
        ctx.strokeStyle = 'rgba(0,0,0,0.10)';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(px + 0.25, py + 0.25, CELL - 1, CELL - 1);
      }
    }

    ctx.restore();
  };

  /* ── Mouse tracking ── */
  window.addEventListener('mousemove', (e) => {
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (dx * dx + dy * dy >= SPAWN_D * SPAWN_D) {
      if (particles.length < MAX_P) {
        particles.push(new Particle(e.clientX, e.clientY));
      }
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });

  /* ── Render loop ── */
  (function loop() {
    ctx.clearRect(0, 0, W, H);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life++;
      if (p.life > p.maxLife) {
        particles.splice(i, 1);
      } else {
        p.draw();
      }
    }
    requestAnimationFrame(loop);
  })();
})();
