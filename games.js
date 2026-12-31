const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const isWide = (w, h) => w > 760 || w > h; // picture to the right of the words, not above them
const clamp = n => Math.max(0, Math.min(1, n));
$('year').textContent = new Date().getFullYear();
document.documentElement.classList.add('js');

// The FinalStar star: two pieces, in a box 910 wide and 1000 tall
const STAR = [
  [[576.26, 345.44], [909.47, 330.38], [609.34, 528.37], [735.78, 864.96], [454.73, 640.7], [100.7, 1000]],
  [[454.73, 0], [543.38, 321.55], [67.82, 976.11], [300.12, 528.37], [0, 330.38], [359.18, 346.62]],
];
const starPath = new Path2D(STAR.map(p => 'M' + p.map(q => q.join(' ')).join('L') + 'Z').join(''));

function fit(canvas) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

// Run draw() every frame, but only while the element is on screen
function whileVisible(el, draw) {
  let on = false;
  const loop = t => { if (on) { draw(t); requestAnimationFrame(loop); } };
  const io = new IntersectionObserver(([e]) => {
    const was = on;
    on = e.isIntersecting;
    if (on && !was) requestAnimationFrame(loop);
  });
  io.observe(el);
}

// The star drawn on a coarse grid: how much of each square it covers, 0 to 1
function squares(cols) {
  const rows = Math.ceil(cols * 1000 / 910), k = 8;
  const c = document.createElement('canvas');
  c.width = cols * k; c.height = rows * k;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(cols * k / 910, cols * k / 910);
  g.fill(starPath);
  const data = g.getImageData(0, 0, c.width, c.height).data, out = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let sum = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) sum += data[((y * k + j) * c.width + x * k + i) * 4 + 3];
    const cover = sum / (255 * k * k);
    if (cover > .08) out.push([x, y, cover]);
  }
  return out;
}

/* ---------- Opening scene (and, without the star, Contact and Page not found) ---------- */
if ($('pixels')) {
  const canvas = $('pixels'), plain = 'plain' in canvas.dataset;
  // Ordered dithering: shades made only from the pattern of lit squares
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + .5) / 16);
  const back = document.createElement('canvas');
  let view, cell, dots = [], born = null;
  const pointer = { x: -9999, y: -9999 };

  const setup = () => {
    view = fit(canvas);
    const { w, h } = view, wide = isWide(w, h);
    cell = wide ? Math.max(5, Math.round(w / 230)) : 4;
    const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    const cx = w * (wide && !plain ? .64 : .5), top = h * (plain ? .74 : wide ? .42 : .45), R = w * (wide ? 3 : 2.4);

    // Sky, glow and planet, one canvas pixel per square
    back.width = cols; back.height = rows;
    const g = back.getContext('2d');
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = (x + .5) * cell, py = (y + .5) * cell;
      const d = Math.hypot(px - cx, py - top - R) - R; // above the edge is positive
      const near = Math.exp(-(((px - cx) / (w * (wide ? .42 : .7))) ** 2));
      const light = (plain ? .6 : 1) * (d > 0 ? (.62 * Math.exp(-d / (h * .06)) + .14 * Math.exp(-d / (h * .26))) * (.35 + .65 * near)
        : .3 * Math.exp(d / (h * .13)) * near);
      let tone = '';
      if (Math.abs(d) < cell * .55) tone = '#F5F3EE';
      else if (light > BAYER[(y % 4) * 4 + x % 4]) tone = d > 0 ? '#8A8883' : '#4A4947';
      else if (d > 0 && Math.random() < .006) tone = Math.random() < .3 ? '#F5F3EE' : '#4A4947';
      if (tone) { g.fillStyle = tone; g.fillRect(x, y, 1, 1); }
    }

    // The star, one loose square at a time
    const size = Math.min(h * (wide ? .36 : .33), w * .72) * .91, n = Math.round(size / cell);
    const ox = Math.round((cx - size / 2) / cell), oy = Math.round((top - size * 1.1 * .9) / cell);
    dots = plain ? [] : squares(n).filter(s => s[2] > .42).map(([x, y]) => {
      const hx = (ox + x) * cell, hy = (oy + y) * cell, settled = calm || born !== null;
      const a = Math.random() * 7, r = w * (.3 + Math.random() * .5);
      return { hx, hy, x: settled ? hx : hx + Math.cos(a) * r, y: settled ? hy : hy + Math.sin(a) * r, vx: 0, vy: 0, wait: Math.random() * 500 };
    });
  };

  const draw = t => {
    if (born === null) born = t;
    const { ctx, w, h } = view;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(back, 0, 0, back.width * cell, back.height * cell);
    const reach = Math.max(70, Math.min(w, h) * .13);
    ctx.fillStyle = '#F5F3EE';
    for (const d of dots) {
      if (!calm && t - born > d.wait) {
        const dx = d.x - pointer.x, dy = d.y - pointer.y, far = Math.hypot(dx, dy) || 1;
        if (far < reach) {
          const push = (1 - far / reach) * 5;
          d.vx += dx / far * push; d.vy += dy / far * push;
        }
        d.vx = (d.vx + (d.hx - d.x) * .02) * .84;
        d.vy = (d.vy + (d.hy - d.y) * .02) * .84;
        d.x += d.vx; d.y += d.vy;
      }
      // Always land on the grid, so it moves like an old screen
      ctx.fillRect(Math.round(d.x / cell) * cell, Math.round(d.y / cell) * cell, cell - 1, cell - 1);
    }
  };

  const sky = new ResizeObserver(() => { setup(); if (calm) draw(0); });
  sky.observe(canvas);
  setup();
  if (!calm) {
    const move = e => { const b = canvas.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; };
    const away = () => { pointer.x = pointer.y = -9999; };
    const area = canvas.parentElement;
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerdown', move);
    for (const n of ['pointerleave', 'pointerup', 'pointercancel']) area.addEventListener(n, e => { if (n === 'pointerleave' || e.pointerType !== 'mouse') away(); });
    whileVisible(canvas, draw);
  } else draw(0);
}

/* ---------- Scroll scene ---------- */
if ($('making')) {
  const canvas = $('making'), section = $('how'), steps = [...document.querySelectorAll('.step')];
  const GRIDS = [5, 7, 10, 14, 20, 28, 40].map(n => [n, squares(n)]);
  const rush = Array.from({ length: 150 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()]);
  const DEPTH = 95;
  let view = fit(canvas);

  const ease = n => n * n * (3 - 2 * n);
  const between = (p, a, b) => ease(clamp((p - a) / (b - a)));

  // Turn a star point into a screen point
  const camera = (yaw, pitch, size, cx, cy) => {
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), k = size / 1000;
    const turn = (x, y, z) => {
      const x1 = x * cyaw + z * syaw, z1 = z * cyaw - x * syaw;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
    return { turn, at: (x, y, z) => {
      const [a, b, c] = turn(x - 455, y - 500, z), f = 2600 / (2600 + c);
      return [cx + a * k * f, cy + b * k * f, c];
    } };
  };

  const trace = (ctx, pts) => {
    ctx.beginPath();
    pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    ctx.closePath();
  };

  const draw = t => {
    const { ctx, w, h } = view, wide = isWide(w, h), s = calm ? 0 : t / 1000;
    const box = section.getBoundingClientRect();
    const p = clamp(-box.top / (box.height - innerHeight)); // 0 at the start of the scene, 1 at its end
    const now = p < .34 ? 0 : p < .67 ? 1 : 2;
    steps.forEach((el, i) => el.classList.toggle('on', i === now));

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const size = Math.min(h * (wide ? .72 : .5), w * (wide ? .6 : .86));
    const cx = w * (wide ? .66 : .5), cy = h * (wide ? .44 : .38);

    const flat = 1 - between(p, .3, .37), solid = between(p, .62, .72), fly = between(p, .66, .82);

    // Flying: squares rush past
    if (fly) {
      for (const [x, y, z] of rush) {
        const d = 1 - ((z + s * .32 + p * 2) % 1), f = .12 / (d + .06);
        const X = cx + x * w * f, Y = cy + y * h * f, a = 1 + (1 - d) ** 3 * 7;
        ctx.globalAlpha = fly * (1 - d) * .85;
        ctx.fillStyle = '#C9C7C1';
        ctx.fillRect(X, Y, a, a);
      }
    }

    // Drawing: squares, finer and finer
    if (flat) {
      const i = Math.min(GRIDS.length - 1, Math.floor(clamp(p / .3) * GRIDS.length));
      const [n, list] = GRIDS[i], c = size * .91 / n, x0 = cx - size * .455, y0 = cy - size * .5;
      const gap = Math.max(1, c * .05);
      ctx.strokeStyle = '#232322';
      ctx.lineWidth = 1;
      ctx.globalAlpha = flat;
      ctx.beginPath();
      for (let k = 0; k <= n; k++) { ctx.moveTo(x0 + k * c, y0); ctx.lineTo(x0 + k * c, y0 + size * 1.0); }
      for (let k = 0; k * c <= size + 1; k++) { ctx.moveTo(x0, y0 + k * c); ctx.lineTo(x0 + n * c, y0 + k * c); }
      ctx.stroke();
      ctx.fillStyle = '#F5F3EE';
      for (const [x, y, cover] of list) {
        ctx.globalAlpha = flat * Math.min(1, cover * 1.15);
        ctx.fillRect(x0 + x * c + gap / 2, y0 + y * c + gap / 2, c - gap, c - gap);
      }
    }

    // Building: the same star with depth, first as lines, then solid
    const form = 1 - flat;
    if (form) {
      const turnIn = between(p, .33, .5);
      const yaw = turnIn * (-.75 + between(p, .45, 1) * 1.25 + Math.sin(s * .7) * .14);
      const pitch = turnIn * (.22 + Math.sin(s * .9) * .07);
      const deep = DEPTH * turnIn;
      const cam = camera(yaw, pitch, size, cx, cy + Math.sin(s * 1.3) * 8 * fly);
      const faces = [];
      for (const shape of STAR) {
        const front = shape.map(([x, y]) => cam.at(x, y, -deep)), rear = shape.map(([x, y]) => cam.at(x, y, deep));
        shape.forEach((a, i) => {
          const j = (i + 1) % shape.length, b = shape[j];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const normal = cam.turn((b[1] - a[1]) / len, (a[0] - b[0]) / len, 0);
          const pts = [front[i], front[j], rear[j], rear[i]];
          faces.push({ pts, normal, z: (pts[0][2] + pts[1][2] + pts[2][2] + pts[3][2]) / 4 });
        });
        faces.push({ pts: front, front: true, normal: cam.turn(0, 0, -1), z: -1e4 }, { pts: rear, normal: cam.turn(0, 0, 1), z: 1e4 });
      }
      faces.sort((a, b) => b.z - a.z);
      ctx.lineJoin = 'round';
      if (solid) for (const { pts, front, normal: n } of faces) {
        const area = pts.reduce((sum, q, i) => { const r = pts[(i + 1) % pts.length]; return sum + q[0] * r[1] - r[0] * q[1]; }, 0);
        if (front ? area <= 0 : area >= 0) continue; // turned away from us
        const lit = clamp(n[0] * -.35 + n[1] * -.5 + n[2] * -.95);
        const g = Math.round(26 + 219 * lit ** .9);
        ctx.globalAlpha = solid;
        ctx.fillStyle = ctx.strokeStyle = `rgb(${g} ${g - 1} ${g - 5})`;
        ctx.lineWidth = 1;
        trace(ctx, pts);
        ctx.fill(); ctx.stroke();
      }
      if (solid < 1) {
        ctx.globalAlpha = form * (1 - solid);
        ctx.strokeStyle = '#F5F3EE';
        ctx.lineWidth = 1.5;
        for (const { pts } of faces) { trace(ctx, pts); ctx.stroke(); }
        ctx.fillStyle = '#F5F3EE';
        for (const { pts } of faces) if (pts.length > 4) for (const q of pts) ctx.fillRect(q[0] - 4, q[1] - 4, 8, 8);
      }
    }

    // Keep the words readable over the picture
    ctx.globalAlpha = 1;
    const shade = ctx.createLinearGradient(0, h * .5, 0, h);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(wide ? .8 : .5, 'rgb(0 0 0 / .85)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, h * .5, w, h * .5);
  };

  const size = new ResizeObserver(() => { view = fit(canvas); draw(0); });
  size.observe(canvas);
  if (calm) addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
  else whileVisible(canvas, draw);
}

/* ---------- The game's name: solid at the start, gone by the end ---------- */
if ($('title')) {
  const canvas = $('title');
  let view, cell, bits = [];

  const setup = () => {
    view = fit(canvas);
    const { w, h } = view, lines = ['Half Way', 'to Death'];
    cell = w > 760 ? Math.max(4, Math.round(w / 260)) : 3;
    const c = document.createElement('canvas'), k = 4;
    c.width = Math.ceil(w / cell) * k; c.height = Math.ceil(h / cell) * k;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.scale(k / cell, k / cell);
    const font = n => { g.font = `500 ${n}px "Archivo Wide", Archivo, Arial, sans-serif`; };
    font(100);
    const widest = Math.max(...lines.map(l => g.measureText(l).width)) / 100;
    const left = Math.max(w * .05, 20), size = Math.min((w - left * 2) * .94 / widest, h * .36);
    font(size);
    const first = h / 2 - size * .12;
    lines.forEach((l, i) => g.fillText(l, left - size * .06, first + i * size));
    const data = g.getImageData(0, 0, c.width, c.height).data;
    const end = left + widest * size;
    bits = [];
    for (let y = 0; y < c.height / k; y++) for (let x = 0; x < c.width / k; x++) {
      let sum = 0;
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) sum += data[((y * k + j) * c.width + x * k + i) * 4 + 3];
      if (sum < 255 * k * k * .45) continue;
      const along = clamp((x * cell - left) / (end - left)), gone = clamp((along - .42) / .58);
      const loose = Math.random() < gone * .85;
      bits.push({ x, y, loose, start: Math.random(), pace: .05 + Math.random() * .08, dx: (.3 + Math.random()) * 26, dy: (Math.random() - .72) * 34 });
    }
  };

  const draw = t => {
    const { ctx, w, h } = view, s = calm ? 0 : t / 1000;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#F5F3EE';
    const gap = cell < 4 ? .6 : 1;
    for (const b of bits) {
      const p = b.loose ? (b.start + s * b.pace) % 1 : 0;
      ctx.globalAlpha = b.loose ? (1 - p) * .9 : 1;
      ctx.fillRect(Math.round(b.x + b.dx * p * p) * cell, Math.round(b.y + b.dy * p * p) * cell, cell - gap, cell - gap);
    }
  };

  const start = () => { setup(); draw(0); };
  const titleSize = new ResizeObserver(start);
  titleSize.observe(canvas);
  document.fonts.load('500 100px "Archivo Wide"').then(start, () => {});
  if (!calm) whileVisible(canvas, draw);
}
