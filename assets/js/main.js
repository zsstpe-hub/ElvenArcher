// 精靈射手 Elven Archer — 特效管理
// 負責：偵測裝置能力 → 決定品質（高畫質／省電／靜態）、看到區塊才建立並播放特效、
// 離開畫面就暫停、偵測掉幀自動降級、尊重 prefers-reduced-motion、提供手動切換面板。
// 版本參數（index.html 以 main.js?v=版本 載入）一路帶到各特效模組，改版後瀏覽器不會拿到舊快取
const V = new URL(import.meta.url).search;
const { createMagnetic } = await import(`./effects/magnetic.js${V}`);

const LEVELS = { high: "高畫質", low: "省電", static: "靜態" };
const $ = (s) => document.querySelector(s);
const reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");
const finePointerMQ = matchMedia("(hover: hover) and (pointer: fine)");

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
}
const webgl = hasWebGL();

function readSaved() { try { return localStorage.getItem("ea-quality") || "auto"; } catch { return "auto"; } }
function save(v) { try { localStorage.setItem("ea-quality", v); } catch { /* 無法儲存也沒關係 */ } }

function autoLevel() {
  if (reducedMQ.matches) return { level: "static", why: "系統設定為「減少動態」" };
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const saveData = navigator.connection && navigator.connection.saveData;
  if (saveData) return { level: "low", why: "已開啟省數據模式" };
  if (cores <= 2 || mem <= 2) return { level: "low", why: "裝置效能較低" };
  if (!finePointerMQ.matches && cores <= 4) return { level: "low", why: "行動裝置，先用省電模式" };
  return { level: "high", why: "裝置效能充足" };
}

const urlLevel = new URLSearchParams(location.search).get("quality");
let mode = LEVELS[urlLevel] ? urlLevel : readSaved();
let level = "high";
let why = "";

function resolveLevel() {
  if (mode === "auto") ({ level, why } = autoLevel());
  else { level = mode; why = "手動設定"; }
  document.documentElement.classList.toggle("is-static", level === "static");
}

// ---- 除錯：網址加 ?debug=1 會在畫面右下角列出 WebGL 資訊與錯誤，方便截圖回報 ----
const debug = new URLSearchParams(location.search).has("debug");
let debugBox = null;
function report(tag, err) {
  console.warn(`[${tag}]`, err);
  if (!debug) return;
  if (!debugBox) {
    debugBox = document.createElement("pre");
    debugBox.style.cssText = "position:fixed;right:12px;top:84px;z-index:99;max-width:min(520px,90vw);max-height:40vh;overflow:auto;margin:0;padding:12px;border-radius:10px;background:rgba(0,0,0,.85);color:#8be9ff;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap";
    document.body.appendChild(debugBox);
  }
  debugBox.textContent += `[${tag}] ${err && err.message ? err.message : err}\n`;
}
if (debug) {
  addEventListener("error", (e) => report("error", e.message + " @ " + (e.filename || "").split("/").pop() + ":" + e.lineno));
  addEventListener("unhandledrejection", (e) => report("promise", e.reason));
  try {
    const c = document.createElement("canvas"), g = c.getContext("webgl2") || c.getContext("webgl");
    const ext = g && g.getExtension("WEBGL_debug_renderer_info");
    report("webgl", g ? `${g instanceof (window.WebGL2RenderingContext || Object) ? "WebGL2" : "WebGL1"} ${ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ""}` : "不支援");
  } catch (e) { report("webgl", e); }
}

// ---- 特效註冊 ----
const defs = {
  chrome: {
    section: $("#hero"),
    needsWebGL: true,
    create: async (q, fail) => (await import(`./effects/liquid-chrome.js${V}`)).createLiquidChrome($("#chrome-canvas"), { quality: q, onFail: fail }),
  },
  particles: {
    section: $("#particles"),
    create: async (q, fail) => (await import(`./effects/particles.js${V}`)).createParticles($("#particles-bg"), { quality: q, onFail: fail }), // tsParticles 4 需要 OffscreenCanvas，舊瀏覽器會改用 CSS 點陣背景
  },
  stars: {
    section: $("#starfield"),
    create: async (q) => (await import(`./effects/starfield.js${V}`)).createStarfield($("#star-canvas"), { quality: q }),
  },
  hyper: {
    section: $("#hyperspeed"),
    // 有 WebGL 用 three.js 版；沒有或建立失敗就改用 Canvas 2D 版，按住加速一樣能用
    create: async (q) => {
      const canvas = $("#hyper-canvas");
      if (webgl) {
        let failed = false;
        const fx = await (await import(`./effects/hyperspeed.js${V}`)).createHyperspeed(canvas, { quality: q, onFail: (e) => { failed = true; report("hyper-webgl", e); }, onSpeed: showSpeed });
        if (fx && !failed) return fx;
      }
      const fresh = canvas.cloneNode(); // 已拿過 WebGL context 的 canvas 不能再拿 2D，換一張
      canvas.replaceWith(fresh);
      return (await import(`./effects/hyperspeed-2d.js${V}`)).createHyperspeed2D(fresh, { quality: q, onSpeed: showSpeed });
    },
  },
};
const state = Object.fromEntries(Object.keys(defs).map((k) => [k, { fx: null, visible: false, near: false, pending: null, gen: 0 }]));

function markNoWebGL(key) { defs[key].section.classList.add("no-webgl"); }

async function ensure(key) {
  const s = state[key], d = defs[key];
  if (s.fx || s.pending) return s.pending;
  if (d.needsWebGL && !webgl) { markNoWebGL(key); return null; }
  const gen = s.gen;
  s.pending = d.create(level, (err) => { report(key, err); markNoWebGL(key); })
    .catch((err) => { report(key, err); markNoWebGL(key); return null; })
    .then((fx) => {
      s.pending = null;
      if (gen !== s.gen) { fx?.destroy(); return null; } // 期間品質已切換
      s.fx = fx;
      if (fx) { if (level === "static") fx.renderStatic(); else if (s.visible && !document.hidden) fx.start(); if (debug) report(key, "已啟動（" + LEVELS[level] + "）"); }
      return fx;
    });
  return s.pending;
}

function sync(key) {
  const s = state[key];
  if (!s.fx) { if (s.near) ensure(key); return; }
  if (level !== "static" && s.visible && !document.hidden) s.fx.start(); else s.fx.stop();
}

const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const key = e.target.dataset.fx;
    state[key].visible = e.isIntersecting;
    if (e.isIntersecting) state[key].near = true;
    sync(key);
  }
}, { threshold: 0.01 });
const preload = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { const k = e.target.dataset.fx; state[k].near = true; ensure(k); }
}, { rootMargin: "400px 0px" });
for (const d of Object.values(defs)) { io.observe(d.section); preload.observe(d.section); }
document.addEventListener("visibilitychange", () => Object.keys(defs).forEach(sync));

function rebuildAll() {
  for (const [key, s] of Object.entries(state)) {
    s.gen++;
    s.fx?.destroy(); s.fx = null; s.pending = null;
    defs[key].section.classList.remove("no-webgl");
    if (s.near) ensure(key);
  }
  applyMagnetic();
  updatePanel();
}

// ---- 磁吸按鈕 ----
const magnetic = createMagnetic(document.querySelectorAll(".magnetic"));
function applyMagnetic() {
  if (level !== "static" && finePointerMQ.matches) magnetic.enable(); else magnetic.disable();
}

// ---- 光速：按住加速 ----
const boostBtn = $("#boost"), hyperSec = $("#hyperspeed"), bar = $("#speed-bar"), out = $("#speed-out");
function showSpeed(v) {
  const pct = Math.round(v * 100);
  bar.style.width = pct + "%";
  out.textContent = String(pct);
  hyperSec.style.setProperty("--boost", v.toFixed(3));
}
function setBoost(on) {
  boostBtn.classList.toggle("is-boosting", on);
  state.hyper.fx?.setBoost?.(on && level !== "static");
}
hyperSec.addEventListener("pointerdown", (e) => {
  if (e.button > 0) return;
  if (e.target.closest("a, input, label")) return;
  setBoost(true);
  try { hyperSec.setPointerCapture(e.pointerId); } catch { /* 部分瀏覽器不支援 */ }
});
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) hyperSec.addEventListener(ev, () => setBoost(false));
hyperSec.addEventListener("contextmenu", (e) => e.preventDefault());
boostBtn.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); setBoost(true); } });
boostBtn.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setBoost(false); } });
boostBtn.addEventListener("blur", () => setBoost(false));
window.addEventListener("keydown", (e) => {
  if (e.key !== " " || e.repeat || !state.hyper.visible) return;
  if (e.target.closest && e.target.closest("input, textarea, button, a, [contenteditable]")) return;
  e.preventDefault(); setBoost(true);
});
window.addEventListener("keyup", (e) => { if (e.key === " " && document.activeElement !== boostBtn) setBoost(false); });

// ---- 聯絡按鈕訊息 ----
const toast = $("#toast");
document.querySelectorAll("[data-msg]").forEach((b) => b.addEventListener("click", () => { toast.textContent = b.dataset.msg; }));
// 合作洽詢：點擊時才組出 mailto，網頁與原始碼都不出現完整信箱（減少垃圾郵件）
$("#mail-btn").addEventListener("click", () => {
  const u = ["z", "s", "s", ".", "t", "p", "e"].join(""), d = ["gm", "ail", ".c", "om"].join("");
  toast.textContent = "正在開啟郵件程式…";
  location.href = "mai" + "lto:" + u + String.fromCharCode(64) + d + "?subject=" + encodeURIComponent("精靈射手 合作洽詢");
});

// ---- 掉幀偵測：自動模式下連續 3 秒平均低於門檻就降一級 ----
let frames = 0, slowSeconds = 0, lastCheck = performance.now();
function monitor(now) {
  frames++;
  if (now - lastCheck >= 1000) {
    const fps = (frames * 1000) / (now - lastCheck);
    frames = 0; lastCheck = now;
    const anyRunning = Object.values(state).some((s) => s.fx && s.visible) && !document.hidden;
    const floor = level === "high" ? 38 : 22;
    if (mode === "auto" && anyRunning && level !== "static" && fps < floor) slowSeconds++; else slowSeconds = 0;
    if (slowSeconds >= 3) {
      slowSeconds = 0;
      level = level === "high" ? "low" : "static";
      why = `偵測到畫面不順（約 ${Math.round(fps)} fps），自動降級`;
      document.documentElement.classList.toggle("is-static", level === "static");
      rebuildAll();
    }
  }
  if (level !== "static") requestAnimationFrame(monitor);
}

// ---- 效能面板 ----
const perfBtn = $("#perf-btn"), panel = $("#perf-panel");
function updatePanel() {
  $("#perf-now").textContent = (mode === "auto" ? "自動・" : "") + LEVELS[level];
  $("#perf-note").textContent = why + (webgl ? "" : "；此瀏覽器不支援 WebGL，液態金屬改用靜態背景、光速改用 Canvas 2D 版");
  const r = panel.querySelector(`input[value="${mode}"]`); if (r) r.checked = true;
}
perfBtn.addEventListener("click", () => {
  const open = panel.hidden;
  panel.hidden = !open;
  perfBtn.setAttribute("aria-expanded", String(open));
});
document.addEventListener("click", (e) => { if (!panel.hidden && !e.target.closest("#perf")) { panel.hidden = true; perfBtn.setAttribute("aria-expanded", "false"); } });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { panel.hidden = true; perfBtn.setAttribute("aria-expanded", "false"); perfBtn.focus(); } });
panel.addEventListener("change", (e) => {
  mode = e.target.value; save(mode);
  const wasStatic = level === "static";
  resolveLevel(); rebuildAll();
  if (wasStatic && level !== "static") requestAnimationFrame(monitor);
});

// 系統「減少動態」設定改變時即時套用（自動模式）
reducedMQ.addEventListener?.("change", () => { if (mode === "auto") { const was = level; resolveLevel(); if (was !== level) { rebuildAll(); if (level !== "static") requestAnimationFrame(monitor); } } });
finePointerMQ.addEventListener?.("change", applyMagnetic);

resolveLevel();
applyMagnetic();
updatePanel();
if (level !== "static") requestAnimationFrame(monitor);
