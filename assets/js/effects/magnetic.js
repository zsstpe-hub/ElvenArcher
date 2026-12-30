// 特效 5：磁吸按鈕 Magnetic Button（自寫彈簧物理）
// 滑鼠進入按鈕周圍的感應範圍時，按鈕被往游標方向吸過去；離開後用阻尼彈簧回彈到原位。
// 只在有滑鼠（hover: hover 且 pointer: fine）且未要求減少動態時啟用。

const STIFFNESS = 170; // 彈簧剛度
const DAMPING = 14;    // 阻尼（越小回彈越明顯）

export function createMagnetic(elements) {
  const items = [...elements].map((el) => ({
    el,
    inner: el.querySelector(".mag-inner"),
    x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0,
    strength: parseFloat(el.dataset.strength || "0.38"),
  }));
  let raf = 0, last = 0, active = false;

  function onMove(e) {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      const cx = r.left + r.width / 2 - it.x, cy = r.top + r.height / 2 - it.y;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const reach = Math.max(r.width, r.height) * 0.6 + 70;
      const dist = Math.hypot(dx, dy);
      if (dist < reach) {
        const pull = 1 - dist / reach;
        let tx = dx * it.strength * (0.55 + pull * 0.45);
        let ty = dy * it.strength * (0.55 + pull * 0.45);
        const max = Math.min(r.height * 0.3, 16); // 位移上限，避免相鄰按鈕互相重疊
        const len = Math.hypot(tx, ty);
        if (len > max) { tx *= max / len; ty *= max / len; }
        it.tx = tx; it.ty = ty;
        it.el.classList.add("is-near");
        it.el.style.setProperty("--mx", `${((e.clientX - (r.left)) / r.width) * 100}%`);
        it.el.style.setProperty("--my", `${((e.clientY - (r.top)) / r.height) * 100}%`);
      } else if (it.tx || it.ty) {
        it.tx = 0; it.ty = 0;
        it.el.classList.remove("is-near");
      }
    }
    wake();
  }
  function onLeave() { for (const it of items) { it.tx = 0; it.ty = 0; it.el.classList.remove("is-near"); } wake(); }

  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = false;
    for (const it of items) {
      const ax = (it.tx - it.x) * STIFFNESS - it.vx * DAMPING;
      const ay = (it.ty - it.y) * STIFFNESS - it.vy * DAMPING;
      it.vx += ax * dt; it.vy += ay * dt;
      it.x += it.vx * dt; it.y += it.vy * dt;
      if (Math.abs(it.x - it.tx) > 0.05 || Math.abs(it.y - it.ty) > 0.05 || Math.abs(it.vx) > 0.05 || Math.abs(it.vy) > 0.05) moving = true;
      else { it.x = it.tx; it.y = it.ty; it.vx = it.vy = 0; }
      it.el.style.transform = `translate3d(${it.x.toFixed(2)}px, ${it.y.toFixed(2)}px, 0)`;
      if (it.inner) it.inner.style.transform = `translate3d(${(it.x * 0.35).toFixed(2)}px, ${(it.y * 0.35).toFixed(2)}px, 0)`;
    }
    raf = moving ? requestAnimationFrame(tick) : 0;
  }

  let enabled = false;
  return {
    enable() {
      if (enabled) return; enabled = true;
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    },
    disable() {
      if (!enabled) return; enabled = false;
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf); raf = 0;
      for (const it of items) {
        it.x = it.y = it.vx = it.vy = it.tx = it.ty = 0;
        it.el.style.transform = ""; if (it.inner) it.inner.style.transform = "";
        it.el.classList.remove("is-near");
      }
    },
  };
}
