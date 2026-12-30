// 特效 4 的降級版本：不支援 WebGL 時用 Canvas 2D 自行做透視投影，
// 一樣是光線從中心延伸、按住加速、放開減速，只是光線數量較少、沒有霧化。

const COLORS = ["139,233,255", "164,139,255", "255,255,255", "255,107,214", "102,178,255"];

export function createHyperspeed2D(canvas, { quality, onSpeed } = {}) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;
  const host = canvas.parentElement;
  const COUNT = quality === "high" ? 420 : 200;
  const FAR = 320;
  let w = 1, h = 1, dpr = 1, raf = 0, last = 0, running = false, speed = 0, target = 0;
  const lines = Array.from({ length: COUNT }, () => reset({}, true));

  function reset(d, anywhere) {
    const a = Math.random() * Math.PI * 2, r = 1.4 + Math.pow(Math.random(), 0.7) * 16;
    d.x = Math.cos(a) * r; d.y = Math.sin(a) * r;
    d.z = anywhere ? Math.random() * FAR : FAR + Math.random() * 40;
    d.len = 2 + Math.random() * 6;
    d.c = COLORS[(Math.random() * COLORS.length) | 0];
    return d;
  }

  function resize() {
    const r = host.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    dpr = Math.min(devicePixelRatio || 1, quality === "high" ? 1.5 : 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!running) draw(0);
  }

  function draw(dt) {
    speed += (target - speed) * Math.min(1, dt * (target > speed ? 2.4 : 0.9));
    const v = 22 + speed * 230, stretch = 1 + speed * 14;
    const fov = 68 + speed * 30;
    const f = (h / 2) / Math.tan((fov * Math.PI) / 360);
    const cx = w / 2, cy = h / 2;
    ctx.fillStyle = "#020309";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const d of lines) {
      d.z -= v * dt;
      if (d.z < 0.5) reset(d, false);
      const zHead = d.z, zTail = d.z + d.len * stretch;
      const x1 = cx + (d.x / zHead) * f, y1 = cy + (d.y / zHead) * f;
      const x2 = cx + (d.x / zTail) * f, y2 = cy + (d.y / zTail) * f;
      const fade = Math.min(1, Math.max(0, (FAR - zHead) / 120));
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, `rgba(${d.c},${0.9 * fade})`);
      g.addColorStop(1, `rgba(${d.c},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.min(2.4, 0.6 + 30 / zHead);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    onSpeed?.(speed);
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    draw(dt);
    raf = requestAnimationFrame(frame);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  return {
    setBoost(on) { target = on ? 1 : 0; },
    start() { if (running || quality === "static") return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderStatic() { speed = 0.55; target = 0.55; draw(0); onSpeed?.(0); },
    destroy() { this.stop(); ro.disconnect(); },
  };
}
