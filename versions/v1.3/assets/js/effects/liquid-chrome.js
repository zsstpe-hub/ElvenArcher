// 特效 2：液態金屬 Liquid Chrome
// three.js（MIT）建立 WebGL 全螢幕平面，自寫 GLSL：域扭曲雜訊產生流體高度場，
// 由高度場算法線，再用假環境光反射出銀色鏡面；滑鼠移動會在流體上留下擴散的波紋。

const MAX_RIPPLES = 12;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform float uMouseAmp;
uniform vec4 uRipples[${MAX_RIPPLES}];
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < OCTAVES; i++) { v += a * noise(p); p = m * p; a *= 0.42; }
  return v;
}
float field(vec2 p) {
  float t = uTime * 0.11;
  vec2 q = vec2(fbm(p * 0.5 + vec2(0.0, t)), fbm(p * 0.5 + vec2(5.2, 1.3) - t));
  float h = fbm(p * 0.65 + 1.9 * q + vec2(t * 0.7, -t * 0.5));
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (age > 0.0 && age < 3.2) {
      float d = distance(p, r.xy);
      float wave = sin(d * 26.0 - age * 10.0) * exp(-d * 2.8) * exp(-age * 1.3);
      h += wave * r.w * 0.07 * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(age * 1.1 - 0.25, age * 1.1 + 0.15, d));
    }
  }
  vec2 dm = p - uMouse;
  h += uMouseAmp * 0.12 * exp(-dot(dm, dm) * 14.0);
  return h;
}
vec3 env(vec3 r) {
  // 攝影棚式環境：上方柔光箱、斜向燈條、下方冷色反光，構成鉻金屬感
  vec3 c = vec3(0.035, 0.04, 0.05);
  c += vec3(0.82, 0.85, 0.9) * smoothstep(0.05, 0.55, r.y);
  c += vec3(0.6, 0.65, 0.75) * pow(max(0.0, 1.0 - abs(r.x * 2.2 + r.y * 0.8 - 0.35)), 8.0);
  c += vec3(0.95) * pow(max(0.0, 1.0 - abs(r.x * 3.0 - r.y * 1.4 + 0.9)), 14.0) * 0.7;
  c += vec3(0.16, 0.19, 0.25) * (1.0 - smoothstep(-0.6, -0.05, r.y));
  return c;
}
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y * 1.6;
  float e = 2.0 / uRes.y;
  float h = field(p);
  float hx = field(p + vec2(e, 0.0));
  float hy = field(p + vec2(0.0, e));
  vec2 g = vec2(hx - h, hy - h) / e;
  vec3 n = normalize(vec3(-g * 0.9, 1.0));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  vec3 col = env(r);
  vec3 L = normalize(vec3(-0.35, 0.55, 0.75));
  col += pow(max(dot(r, L), 0.0), 70.0) * 1.1;
  float fres = pow(1.0 - n.z, 2.0);
  col += fres * vec3(0.45, 0.5, 0.62) * 0.6;
  col = mix(col, col * vec3(0.9, 0.95, 1.06), 0.45);
  vec2 uv = gl_FragCoord.xy / uRes;
  float vig = 1.0 - smoothstep(0.25, 1.15, length((uv - 0.5) * vec2(1.25, 1.0)));
  col *= mix(0.28, 1.0, vig);
  gl_FragColor = vec4(pow(col, vec3(1.08)), 1.0);
}`;

export async function createLiquidChrome(canvas, { quality, onFail } = {}) {
  let THREE;
  try { THREE = await import("three"); } catch (e) { onFail?.(e); return null; }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  } catch (e) { onFail?.(e); return null; }

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uMouseAmp: { value: 0 },
    uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)) },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    defines: { OCTAVES: quality === "high" ? 4 : 3 },
    depthTest: false, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(mesh);

  const host = canvas.parentElement;
  let w = 1, h = 1, raf = 0, last = 0, running = false, ripIndex = 0;
  let mouseTarget = 0, lastRip = { x: 9, y: 9, t: 0 };
  const size = new THREE.Vector2();
  const scaleFor = (q) => (q === "high" ? Math.min(devicePixelRatio || 1, 1.25) : 0.6);

  function resize() {
    const r = host.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setPixelRatio(scaleFor(quality));
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(size);
    uniforms.uRes.value.copy(size);
    if (!running) render();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const toField = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    return { x: ((x - r.width / 2) / r.height) * 1.6, y: ((r.height / 2 - y) / r.height) * 1.6, inside: x >= 0 && y >= 0 && x <= r.width && y <= r.height };
  };
  function addRipple(x, y, strength) {
    const v = uniforms.uRipples.value[ripIndex];
    v.set(x, y, uniforms.uTime.value, strength);
    ripIndex = (ripIndex + 1) % MAX_RIPPLES;
  }
  function onMove(e) {
    const p = toField(e.clientX, e.clientY);
    mouseTarget = p.inside ? 1 : 0;
    if (!p.inside) return;
    uniforms.uMouse.value.set(p.x, p.y);
    const t = uniforms.uTime.value, d = Math.hypot(p.x - lastRip.x, p.y - lastRip.y);
    if (d > 0.09 && t - lastRip.t > 0.07) {
      addRipple(p.x, p.y, Math.min(1.3, 0.45 + d * 2.5));
      lastRip = { x: p.x, y: p.y, t };
    }
  }
  function onDown(e) {
    const p = toField(e.clientX, e.clientY);
    if (p.inside) addRipple(p.x, p.y, 2.0);
  }
  const onLeave = () => { mouseTarget = 0; };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);

  function render() { renderer.render(scene, camera); }
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    uniforms.uTime.value += dt;
    uniforms.uMouseAmp.value += (mouseTarget - uniforms.uMouseAmp.value) * Math.min(1, dt * 4);
    render();
    raf = requestAnimationFrame(frame);
  }

  resize();
  return {
    start() { if (running || quality === "static") return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderStatic() { uniforms.uTime.value = 14; render(); },
    destroy() {
      this.stop(); ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      material.dispose(); mesh.geometry.dispose(); renderer.dispose();
    },
  };
}
