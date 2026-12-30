// 特效 3：宇宙星空 Starfield（Canvas 2D，自寫）
// 三層視差星星（遠、中、近，大小與速度不同並會閃爍）、預先繪製的星雲、隨機流星。

const rand = (a, b) => a + Math.random() * (b - a);

export function createStarfield(canvas, { quality } = {}) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;
  const host = canvas.parentElement;
  const high = quality === "high";
  const dprCap = high ? 1.75 : 1;
  const layers = [
    { density: 0.00034, size: [0.35, 0.9], speed: 3, parallax: 6, alpha: 0.65 },
    { density: 0.00014, size: [0.7, 1.4], speed: 8, parallax: 16, alpha: 0.85 },
    { density: 0.00004, size: [1.2, 2.2], speed: 16, parallax: 34, alpha: 1 },
  ];
  let w = 1, h = 1, dpr = 1, stars = [], meteors = [], nebula = null;
  let raf = 0, last = 0, running = false, t = 0, nextMeteor = 1.5;
  let px = 0, py = 0, tx = 0, ty = 0;

  function buildNebula() {
    const c = document.createElement("canvas");
    const nw = Math.ceil(w * 1.3), nh = Math.ceil(h * 1.3);
    c.width = Math.max(1, Math.round(nw * 0.5)); c.height = Math.max(1, Math.round(nh * 0.5));
    const g = c.getContext("2d");
    g.globalCompositeOperation = "lighter";
    const blobs = [
      [0.25, 0.35, 0.55, "rgba(120, 70, 220, 0.30)"],
      [0.7, 0.3, 0.45, "rgba(40, 140, 220, 0.24)"],
      [0.55, 0.7, 0.6, "rgba(200, 60, 170, 0.16)"],
      [0.15, 0.8, 0.35, "rgba(40, 190, 200, 0.14)"],
      [0.85, 0.75, 0.4, "rgba(90, 80, 240, 0.18)"],
    ];
    for (const [x, y, r, col] of blobs) {
      const cx = x * c.width, cy = y * c.height, rr = r * Math.max(c.width, c.height);
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grad.addColorStop(0, col);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);
    }
    nebula = { canvas: c, w: nw, h: nh };
  }

  function build() {
    stars = [];
    const area = w * h;
    layers.forEach((L, li) => {
      const n = Math.round(area * L.density * (high ? 1 : 0.55));
      for (let i = 0; i < n; i++) {
        stars.push({ x: Math.random() * w, y: Math.random() * h, r: rand(...L.size), li, ph: Math.random() * 6.28, tw: rand(0.6, 2.4), hue: Math.random() < 0.15 ? rand(190, 260) : 0 });
      }
    });
    buildNebula();
  }

  function resize() {
    const r = host.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    dpr = Math.min(devicePixelRatio || 1, dprCap);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
    if (!running) draw(0, true);
  }

  function spawnMeteor() {
    const fromTop = Math.random() < 0.7;
    const x = fromTop ? rand(w * 0.2, w * 1.1) : w + 20;
    const y = fromTop ? -20 : rand(0, h * 0.5);
    const ang = rand(2.35, 2.75); // 往左下
    const speed = rand(650, 1100);
    meteors.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, len: rand(120, 260), life: 0, max: rand(0.9, 1.6) });
  }

  function drawMeteor(m) {
    const fade = Math.sin(Math.min(1, m.life / m.max) * Math.PI);
    const k = m.len / Math.hypot(m.vx, m.vy);
    const x2 = m.x - m.vx * k, y2 = m.y - m.vy * k;
    const g = ctx.createLinearGradient(m.x, m.y, x2, y2);
    g.addColorStop(0, `rgba(255,255,255,${0.95 * fade})`);
    g.addColorStop(0.25, `rgba(170,210,255,${0.45 * fade})`);
    g.addColorStop(1, "rgba(120,160,255,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${fade})`;
    ctx.beginPath(); ctx.arc(m.x, m.y, 1.6, 0, 6.283); ctx.fill();
  }

  function draw(dt, still) {
    px += (tx - px) * Math.min(1, dt * 3);
    py += (ty - py) * Math.min(1, dt * 3);
    ctx.globalCompositeOperation = "source-over";
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#03040a"); bg.addColorStop(1, "#070a18");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    if (nebula) {
      ctx.globalCompositeOperation = "lighter";
      const ox = -w * 0.15 + Math.sin(t * 0.03) * w * 0.03 - px * 10;
      const oy = -h * 0.15 + Math.cos(t * 0.025) * h * 0.03 - py * 10;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(nebula.canvas, ox, oy, nebula.w, nebula.h);
      ctx.globalAlpha = 1;
    }

    for (const s of stars) {
      const L = layers[s.li];
      if (!still) {
        s.x -= L.speed * dt;
        s.y += L.speed * 0.15 * dt;
        if (s.x < -4) s.x += w + 8;
        if (s.y > h + 4) s.y -= h + 8;
      }
      const x = (s.x - px * L.parallax + w) % w, y = (s.y - py * L.parallax + h) % h;
      const tw = still ? 0.85 : 0.55 + 0.45 * Math.sin(s.ph + t * s.tw);
      ctx.fillStyle = s.hue ? `hsla(${s.hue},80%,82%,${L.alpha * tw})` : `rgba(235,240,255,${L.alpha * tw})`;
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.283); ctx.fill();
      if (s.li === 2 && high) {
        ctx.fillStyle = `rgba(160,200,255,${0.12 * tw})`;
        ctx.beginPath(); ctx.arc(x, y, s.r * 3.2, 0, 6.283); ctx.fill();
      }
    }

    if (!still) {
      nextMeteor -= dt;
      if (nextMeteor <= 0) { spawnMeteor(); nextMeteor = high ? rand(1.2, 3.2) : rand(3, 6); }
      for (const m of meteors) { m.x += m.vx * dt; m.y += m.vy * dt; m.life += dt; drawMeteor(m); }
      meteors = meteors.filter((m) => m.life < m.max);
    } else {
      drawMeteor({ x: w * 0.72, y: h * 0.22, vx: -700, vy: 420, len: 220, life: 0.5, max: 1 });
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now; t += dt;
    draw(dt, false);
    raf = requestAnimationFrame(frame);
  }
  function onMove(e) {
    tx = (e.clientX / innerWidth - 0.5) * 2;
    ty = (e.clientY / innerHeight - 0.5) * 2;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  window.addEventListener("pointermove", onMove, { passive: true });
  resize();

  return {
    start() { if (running || quality === "static") return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderStatic() { draw(0, true); },
    destroy() { this.stop(); ro.disconnect(); window.removeEventListener("pointermove", onMove); },
  };
}
