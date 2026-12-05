/**
 * The hero background: a procedurally routed PCB, with signals travelling
 * down the traces and the copper lighting up under the cursor.
 *
 * Cost control: the board is routed once per resize and cached to an
 * offscreen canvas, so each frame is one blit plus a few dozen short strokes.
 * The loop stops when the canvas is off screen or the tab is hidden, and with
 * prefers-reduced-motion the board is drawn once and left still.
 */

type Point = { x: number; y: number };
type Trace = { pts: Point[]; lens: number[]; total: number };
type Pulse = {
  trace: Trace;
  s: number;
  speed: number;
  tail: number;
  color: string;
  wait: number;
};

const CELL = 30;
const DIRS: [number, number][] = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function route(cols: number, rows: number, count: number, rand: () => number): Trace[] {
  const used = new Set<string>();
  const traces: Trace[] = [];
  for (let n = 0; n < count * 3 && traces.length < count; n += 1) {
    let gx = Math.floor(rand() * cols);
    let gy = Math.floor(rand() * rows);
    if (used.has(`${gx},${gy}`)) continue;
    let dir = Math.floor(rand() * 4) * 2;
    const cells: Point[] = [{ x: gx, y: gy }];
    used.add(`${gx},${gy}`);
    const segments = 2 + Math.floor(rand() * 4);
    for (let seg = 0; seg < segments; seg += 1) {
      const run = 2 + Math.floor(rand() * 6);
      let moved = 0;
      for (let step = 0; step < run; step += 1) {
        const [dx, dy] = DIRS[dir];
        const nx = gx + dx;
        const ny = gy + dy;
        const key = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || used.has(key)) break;
        gx = nx;
        gy = ny;
        used.add(key);
        moved += 1;
      }
      if (moved === 0) break;
      cells.push({ x: gx, y: gy });
      dir = (dir + (rand() < 0.5 ? 1 : 7)) % 8;
    }
    if (cells.length < 3) continue;
    const pts = cells.map((c) => ({ x: c.x * CELL + CELL / 2, y: c.y * CELL + CELL / 2 }));
    const lens = [0];
    for (let i = 1; i < pts.length; i += 1) {
      lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    traces.push({ pts, lens, total: lens[lens.length - 1] });
  }
  return traces;
}

function pointAt(trace: Trace, s: number): Point {
  const { pts, lens } = trace;
  if (s <= 0) return pts[0];
  if (s >= trace.total) return pts[pts.length - 1];
  let i = 1;
  while (lens[i] < s) i += 1;
  const t = (s - lens[i - 1]) / (lens[i] - lens[i - 1]);
  return {
    x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
    y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t,
  };
}

function strokeTrace(ctx: CanvasRenderingContext2D, trace: Trace) {
  ctx.beginPath();
  ctx.moveTo(trace.pts[0].x, trace.pts[0].y);
  for (let i = 1; i < trace.pts.length; i += 1) ctx.lineTo(trace.pts[i].x, trace.pts[i].y);
  ctx.stroke();
}

function pads(ctx: CanvasRenderingContext2D, trace: Trace) {
  for (const p of [trace.pts[0], trace.pts[trace.pts.length - 1]]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function mountSignalField(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const dim = document.createElement('canvas');
  const bright = document.createElement('canvas');
  const lens = document.createElement('canvas');
  const RADIUS = 190;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let traces: Trace[] = [];
  let pulses: Pulse[] = [];
  let colors = { line: '', signal: '', signal2: '', led: '' };
  let mouse: Point | null = null;
  let running = false;
  let visible = true;
  let last = 0;

  const readColors = () => {
    const css = getComputedStyle(document.documentElement);
    colors = {
      line: css.getPropertyValue('--line-strong').trim() || 'rgba(160,190,220,.2)',
      signal: css.getPropertyValue('--signal').trim() || '#3de8c4',
      signal2: css.getPropertyValue('--signal-2').trim() || '#62b4ff',
      led: css.getPropertyValue('--led').trim() || '#ffb547',
    };
  };

  const paintLayers = () => {
    for (const [layer, color, width] of [
      [dim, colors.line, 1.1],
      [bright, colors.signal, 1.5],
    ] as const) {
      layer.width = w * dpr;
      layer.height = h * dpr;
      const c = layer.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      for (const trace of traces) {
        strokeTrace(c, trace);
        pads(c, trace);
      }
    }
    lens.width = lens.height = RADIUS * 2 * dpr;
  };

  const build = () => {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const cols = Math.ceil(w / CELL);
    const rows = Math.ceil(h / CELL);
    const rand = rng(1999);
    const count = Math.min(110, Math.max(28, Math.round((w * h) / 11000)));
    traces = route(cols, rows, count, rand);
    readColors();
    paintLayers();
    const palette = [colors.signal, colors.signal, colors.signal2, colors.led];
    pulses = traces
      .filter((t) => t.total > CELL * 4)
      .filter(() => rand() < 0.55)
      .map((trace) => ({
        trace,
        s: rand() * trace.total,
        speed: 70 + rand() * 110,
        tail: 50 + rand() * 90,
        color: palette[Math.floor(rand() * palette.length)],
        wait: 0,
      }));
    draw(0);
  };

  const draw = (dt: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(dim, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (mouse) {
      const l = lens.getContext('2d')!;
      const size = RADIUS * 2 * dpr;
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, size, size);
      l.drawImage(bright, (mouse.x - RADIUS) * dpr, (mouse.y - RADIUS) * dpr, size, size, 0, 0, size, size);
      l.globalCompositeOperation = 'destination-in';
      const g = l.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g;
      l.fillRect(0, 0, size, size);
      ctx.drawImage(lens, mouse.x - RADIUS, mouse.y - RADIUS, RADIUS * 2, RADIUS * 2);
    }

    if (reduced) return;

    ctx.lineCap = 'round';
    for (const pulse of pulses) {
      if (pulse.wait > 0) {
        pulse.wait -= dt;
        continue;
      }
      pulse.s += pulse.speed * dt;
      if (pulse.s - pulse.tail > pulse.trace.total) {
        pulse.s = 0;
        pulse.wait = 0.4 + Math.random() * 2.5;
        continue;
      }
      const slices = 10;
      ctx.strokeStyle = pulse.color;
      for (let i = 0; i < slices; i += 1) {
        const a = pulse.s - pulse.tail * (1 - i / slices);
        const b = pulse.s - pulse.tail * (1 - (i + 1) / slices);
        if (b < 0 || a > pulse.trace.total) continue;
        const p = pointAt(pulse.trace, Math.max(a, 0));
        const q = pointAt(pulse.trace, Math.min(b, pulse.trace.total));
        ctx.globalAlpha = ((i + 1) / slices) * 0.9;
        ctx.lineWidth = 1.2 + (i / slices) * 1.3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }
      if (pulse.s <= pulse.trace.total) {
        const head = pointAt(pulse.trace, pulse.s);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = pulse.color;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };

  const loop = (now: number) => {
    if (!running) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    draw(dt);
    requestAnimationFrame(loop);
  };

  const setRunning = () => {
    const should = visible && !document.hidden && !reduced;
    if (should && !running) {
      running = true;
      last = 0;
      requestAnimationFrame(loop);
    } else if (!should) {
      running = false;
    }
  };

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    setRunning();
  }).observe(canvas);
  document.addEventListener('visibilitychange', setRunning);

  let resizeTimer = 0;
  new ResizeObserver(() => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(build, 120);
  }).observe(canvas);

  window.addEventListener('themechange', () => {
    build();
  });

  if (window.matchMedia('(hover: hover)').matches) {
    window.addEventListener(
      'pointermove',
      (event) => {
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        mouse = x >= -RADIUS && y >= -RADIUS && x <= w + RADIUS && y <= h + RADIUS ? { x, y } : null;
        if (reduced) draw(0);
      },
      { passive: true },
    );
  }

  build();
  setRunning();
}
