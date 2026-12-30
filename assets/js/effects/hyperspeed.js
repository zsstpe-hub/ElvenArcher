// 特效 4：光速穿越 Hyperspeed
// three.js（MIT）透視相機 + LineSegments。光線從畫面中心向外延伸；
// 按住（滑鼠、觸控或空白鍵）時加速、拉長光線並放大視角，放開後慢慢減速。

const PALETTE = [[0.55, 0.92, 1.0], [0.62, 0.5, 1.0], [1.0, 1.0, 1.0], [1.0, 0.42, 0.85], [0.4, 0.7, 1.0]];
const FAR = -320;

export async function createHyperspeed(canvas, { quality, onFail, onSpeed } = {}) {
  let THREE;
  try { THREE = await import("three"); } catch (e) { onFail?.(e); return null; }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === "high", alpha: false, powerPreference: "high-performance" });
  } catch (e) { onFail?.(e); return null; }
  renderer.setClearColor(0x020309, 1);

  const COUNT = quality === "high" ? 900 : 320;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x020309, 120, 320);
  const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 400);

  const pos = new Float32Array(COUNT * 6);
  const col = new Float32Array(COUNT * 6);
  const data = Array.from({ length: COUNT }, () => ({}));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat);
  scene.add(lines);

  function reset(i, anywhere) {
    const d = data[i];
    const a = Math.random() * Math.PI * 2;
    const r = 1.4 + Math.pow(Math.random(), 0.7) * 16;
    d.x = Math.cos(a) * r; d.y = Math.sin(a) * r;
    d.z = anywhere ? FAR + Math.random() * (-FAR) : FAR - Math.random() * 40;
    d.len = 2 + Math.random() * 6;
    const c = PALETTE[(Math.random() * PALETTE.length) | 0];
    const k = 0.55 + Math.random() * 0.45;
    col.set([c[0] * k, c[1] * k, c[2] * k, 0, 0, 0], i * 6); // 頭亮、尾巴淡出（加法混色下黑色＝透明）
  }
  for (let i = 0; i < COUNT; i++) reset(i, true);
  geo.attributes.color.needsUpdate = true;

  let speed = 0, target = 0, raf = 0, last = 0, running = false, t = 0;
  function step(dt) {
    const accel = target > speed ? 2.4 : 0.9;
    speed += (target - speed) * Math.min(1, dt * accel);
    const v = 22 + speed * 230;
    const stretch = 1 + speed * 14;
    for (let i = 0; i < COUNT; i++) {
      const d = data[i];
      d.z += v * dt;
      if (d.z > 4) { reset(i, false); }
      const o = i * 6;
      pos[o] = d.x; pos[o + 1] = d.y; pos[o + 2] = d.z;
      pos[o + 3] = d.x; pos[o + 4] = d.y; pos[o + 5] = d.z - d.len * stretch;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    camera.fov = 68 + speed * 30;
    camera.rotation.z = Math.sin(t * 0.25) * 0.06 + speed * 0.04;
    camera.updateProjectionMatrix();
    onSpeed?.(speed);
  }

  const host = canvas.parentElement;
  function resize() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality === "high" ? 1.5 : 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!running) renderer.render(scene, camera);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now; t += dt;
    step(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  step(0);
  resize();
  return {
    setBoost(on) { target = on ? 1 : 0; },
    start() { if (running || quality === "static") return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderStatic() { speed = 0.55; target = 0.55; step(0); renderer.render(scene, camera); onSpeed?.(0); },
    destroy() { this.stop(); ro.disconnect(); geo.dispose(); mat.dispose(); renderer.dispose(); },
  };
}
