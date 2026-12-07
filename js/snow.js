// Jul: snow falling behind the page while data-christmas is set on <html>. Watches the
// attribute itself, so it doesn't depend on theme.js or on the order the scripts load.
// Purely visual, so Math.random is fine. With prefers-reduced-motion the flakes stand still.
// Santa's sleigh flies past once a minute, too (sleighAt).

const SNOW_MAX_FLAKES = 160;
const SNOW_AREA_PER_FLAKE = 9000; // px² of window per flake, so a phone gets fewer

/** @typedef {{ x: number, y: number, r: number, speed: number, drift: number, phase: number }} Flake */

/** @returns {Flake} */
function makeFlake(width, height) {
  const r = 1 + Math.random() * 2.5;
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    r,
    speed: 0.3 + r * 0.25,           // bigger flakes are nearer, so they fall faster
    drift: 0.3 + Math.random() * 0.7, // how far it sways sideways
    phase: Math.random() * Math.PI * 2,
  };
}

function makeFlakes(width, height) {
  const count = Math.min(SNOW_MAX_FLAKES, Math.round((width * height) / SNOW_AREA_PER_FLAKE));
  return Array.from({ length: count }, () => makeFlake(width, height));
}

// Moves every flake one frame (dt in 60 fps frames). One that falls out at the bottom
// comes back at the top; one that sways out at a side comes in at the other.
function stepFlakes(flakes, width, height, dt = 1) {
  for (const f of flakes) {
    f.phase += 0.01 * dt;
    f.y += f.speed * dt;
    f.x += Math.sin(f.phase) * f.drift * dt;
    if (f.y - f.r > height) {
      Object.assign(f, makeFlake(width, height));
      f.y = -f.r; // just above the top, out of sight
    }
    if (f.x < -f.r) f.x += width + 2 * f.r;
    else if (f.x > width + f.r) f.x -= width + 2 * f.r;
  }
}

// Jul: once a minute, Santa's sleigh and reindeer fly across the top of the sky, a pale
// silhouette behind the snow. Not shown with prefers-reduced-motion.
const SLEIGH_FIRST_MS = 8000;  // the first pass, this long after Jul starts
const SLEIGH_EVERY_MS = 60000; // then one a minute
const SLEIGH_PASS_MS = 14000;  // how long one pass takes to cross the window
const SLEIGH_WIDTH = 200;      // of the drawing, facing right, in its own units
const SLEIGH_HEIGHTS = [0.05, 0.1, 0.03, 0.08]; // top of the pass, as a share of the window

// The silhouette as SVG paths (canvas draws them with Path2D): the sleigh with its runner,
// the sack and Santa, the reins, and one reindeer drawn four times, Rudolph in front.
const SLEIGH_SHAPES = {
  sleighFill: [
    'M2 40 C2 30 6 26 14 26 L30 28 C34 34 40 36 48 34 L54 30 C58 30 58 36 54 40 C50 44 44 45 36 45 L8 45 C4 45 2 43 2 40 Z',
    'M6 27 C2 18 6 8 14 9 C20 6 26 12 24 20 C24 24 22 27 20 28 Z',
    'M26 29 C25 22 28 16 33 15 C38 15 41 19 41 24 L42 30 Z',
    'M40 12 A4 4 0 1 1 32 12 A4 4 0 1 1 40 12 Z',
    'M32.5 10 C33 5 37 3.5 40 5.5 L44.5 9 L40 10 Z',
    'M45.8 9.4 A1.4 1.4 0 1 1 43 9.4 A1.4 1.4 0 1 1 45.8 9.4 Z',
  ],
  sleighStroke: [
    'M4 50 L52 50 C58 50 62 47 63 42',
    'M12 45 L12 50 M40 45 L40 50',
    'M38 20 L46 23',
  ],
  reins: 'M46 23 C80 26 130 22 172 17',
  deerFill: [
    'M0 15 C2 11 8 10 14 11 C17 11 19 10 21 9 L23 4 C24 2 26 2 27 3 L31 5 C32 6 31 7 30 7 L27 7 L25 11 C25 15 23 18 19 18 C14 19 8 19 4 18 C1 18 0 17 0 15 Z',
    'M0.5 14 L-3 11.5 L-1 15.5 Z',
  ],
  deerStroke: [
    'M21 17 L25 20 L28 19 M19 18 L22.5 22 L26 22',
    'M4 17 L-1 21 L-5 22 M7 18 L2.5 23 L-2 25',
    'M24 4 L21.5 2.5',
    'M24.5 3 L23 -1 L20 -3 M23 -1 L24 -4.5 M21.5 -2 L19 0',
    'M26.5 2.6 L27 -1.5 L25.5 -5 M27 -1.5 L29.5 -3.5',
  ],
  deerX: [72,  103,  134,  165],
  deerY: 2,
  nose: [31,  5.6],
};

/** @typedef {{ x: number, y: number, scale: number, dir: number, t: number }} SleighPos */

// Where the sleigh is, elapsed ms after Jul started, or null between passes. x is where
// the back of the sleigh is; dir is 1 flying right, -1 flying left (mirrored), every other
// pass. It starts just out of sight on one side, ends just out of sight on the other, and
// climbs a little on the way.
/** @returns {SleighPos | null} */
function sleighAt(elapsed, width, height) {
  const since = elapsed - SLEIGH_FIRST_MS;
  if (since < 0) return null;
  const pass = Math.floor(since / SLEIGH_EVERY_MS);
  const t = since - pass * SLEIGH_EVERY_MS;
  if (t >= SLEIGH_PASS_MS) return null;
  const p = t / SLEIGH_PASS_MS;
  const scale = Math.min(1.2, Math.max(0.6, width / 1200));
  const span = SLEIGH_WIDTH * scale;
  const dir = pass % 2 === 0 ? 1 : -1;
  const travel = p * (width + 2 * span);
  const x = dir === 1 ? -span + travel : width + span - travel;
  const top = height * SLEIGH_HEIGHTS[pass % SLEIGH_HEIGHTS.length];
  const y = top + 40 * scale * (1 - p) + Math.sin(t / 700) * 4 * scale;
  return { x, y, scale, dir, t };
}

(() => {
  const canvas = /** @type {HTMLCanvasElement | null} */ (document.getElementById('snow-canvas'));
  if (!canvas) return; // the tests load this file without a page
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let flakes = [];
  let frame = 0;
  let last = 0;
  let started = 0; // when Jul's animation started, for the sleigh's timing
  /** @type {Record<string, Path2D[]>} */
  let paths = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    flakes = makeFlakes(innerWidth, innerHeight);
  }

  // The sleigh at s (sleighAt), drawn before the snow so the flakes fall in front of it.
  function drawSleigh(s) {
    if (!paths) {
      const all = list => list.map(d => new Path2D(d));
      paths = {
        sleighFill: all(SLEIGH_SHAPES.sleighFill),
        sleighStroke: all(SLEIGH_SHAPES.sleighStroke),
        reins: all([SLEIGH_SHAPES.reins]),
        deerFill: all(SLEIGH_SHAPES.deerFill),
        deerStroke: all(SLEIGH_SHAPES.deerStroke),
      };
    }
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.dir * s.scale, s.scale);
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = ctx.strokeStyle = '#c9d8f0';
    ctx.lineCap = ctx.lineJoin = 'round';
    paths.sleighFill.forEach(d => ctx.fill(d));
    ctx.lineWidth = 1.6;
    paths.sleighStroke.forEach(d => ctx.stroke(d));
    ctx.lineWidth = 0.8;
    paths.reins.forEach(d => ctx.stroke(d));
    SLEIGH_SHAPES.deerX.forEach((dx, i) => {
      ctx.save();
      // Each reindeer bobs a little out of step with the one ahead
      ctx.translate(dx, SLEIGH_SHAPES.deerY + Math.sin(s.t / 180 + i * 1.3) * 1.2);
      paths.deerFill.forEach(d => ctx.fill(d));
      ctx.lineWidth = 1.6;
      paths.deerStroke.forEach(d => ctx.stroke(d));
      if (i === SLEIGH_SHAPES.deerX.length - 1) {
        // Rudolph's nose, glowing
        const [nx, ny] = SLEIGH_SHAPES.nose;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#ff3b30';
        ctx.shadowColor = '#ff5a4e';
        ctx.shadowBlur = 8 * s.scale;
        ctx.beginPath();
        ctx.arc(nx, ny, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
    ctx.restore();
  }

  function draw(now = 0) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const sleigh = now && sleighAt(now - started, innerWidth, innerHeight);
    if (sleigh) drawSleigh(sleigh);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (const f of flakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(now) {
    // At most 3 frames at once, so a background tab doesn't make the snow jump
    const dt = last ? Math.min((now - last) / (1000 / 60), 3) : 1;
    last = now;
    stepFlakes(flakes, innerWidth, innerHeight, dt);
    draw(now);
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  function update() {
    const on = 'christmas' in document.documentElement.dataset;
    canvas.hidden = !on;
    stop();
    if (!on) return;
    if (!flakes.length) resize();
    if (still.matches) draw();
    else {
      started = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ['data-christmas'] });
  still.addEventListener('change', update);
  addEventListener('resize', () => {
    if (canvas.hidden) return;
    resize();
    if (still.matches) draw();
  });
  update();
})();
