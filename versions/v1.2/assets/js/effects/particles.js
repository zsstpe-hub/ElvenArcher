// 特效 1：互動粒子 Interactive Particles
// 使用 tsParticles 4.6.0（MIT）slim bundle。粒子依距離自動連線（links），
// 滑鼠靠近時 repulse 把粒子推散，restore 讓粒子在滑鼠離開後慢慢聚合回原本的網絡。

const SCRIPT_URL = "assets/vendor/tsparticles/tsparticles.slim.bundle.min.js";
let loading = null;

function loadLibrary() {
  if (window.tsParticles && window.loadSlim) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_URL;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("tsParticles 載入失敗"));
    document.head.appendChild(s);
  }).then(() => window.loadSlim(window.tsParticles));
  return loading;
}

function options(quality) {
  const still = quality === "static";
  const high = quality === "high";
  return {
    fullScreen: { enable: false },
    background: { color: { value: "transparent" } },
    detectRetina: high,
    fpsLimit: high ? 60 : 40,
    particles: {
      number: { value: high ? 95 : 45, density: { enable: true, width: 1200, height: 800 } },
      paint: {
        color: { value: ["#8be9ff", "#b9a8ff", "#e7edf7"] },
        fill: { enable: true, color: { value: ["#8be9ff", "#b9a8ff", "#e7edf7"] } },
      },
      links: { enable: true, distance: high ? 150 : 120, color: "#86b6ff", opacity: 0.32, width: 1 },
      move: { enable: !still, speed: 0.55, direction: "none", random: false, straight: false, outModes: { default: "bounce" } },
      opacity: { value: { min: 0.45, max: 0.95 } },
      size: { value: { min: 1, max: high ? 2.8 : 2.2 } },
      shape: { type: "circle" },
    },
    interactivity: {
      detectsOn: "window",
      events: {
        onHover: { enable: !still, mode: ["repulse"] },
        onClick: { enable: !still, mode: "push" },
        resize: { enable: true },
      },
      modes: {
        repulse: {
          distance: high ? 140 : 110,
          duration: 0.4,
          factor: 70,
          speed: 1,
          maxSpeed: 40,
          easing: "ease-out-quad",
          restore: { enable: true, delay: 0.35, speed: 0.045, follow: true },
        },
        push: { quantity: 3 },
      },
    },
  };
}

export async function createParticles(host, { quality, onFail } = {}) {
  try { await loadLibrary(); } catch (e) { onFail?.(e); return null; }
  let container = null;
  const id = host.id;
  async function mount(q) {
    container?.destroy();
    container = await window.tsParticles.load({ id, options: options(q) });
    if (q === "static") setTimeout(() => container?.pause(), 120);
  }
  try { await mount(quality); } catch (e) { onFail?.(e); return null; }
  return {
    start() { if (quality !== "static") container?.play(); },
    stop() { container?.pause(); },
    renderStatic() {},
    destroy() { container?.destroy(); container = null; },
  };
}
