// 檢查：所有 JS 能被解析、index.html 引用的本機資源都存在、沒有用到絕對路徑（GitHub Pages 子路徑會壞）。
import { transform } from "esbuild";
import { readFile, readdir, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let errors = 0;
const fail = (m) => { errors++; console.error("✗", m); };

async function walk(dir) {
  const list = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) list.push(...(await walk(p)));
    else if (p.endsWith(".js")) list.push(p);
  }
  return list;
}

const jsFiles = await walk(path.join(root, "assets", "js"));
for (const f of jsFiles) {
  const src = await readFile(f, "utf8");
  try { await transform(src, { loader: "js", format: "esm", target: "es2022" }); console.log("✓ 語法", path.relative(root, f)); }
  catch (e) { fail(`${path.relative(root, f)}：${e.message}`); }
  for (const m of src.matchAll(/(?:import\s*\(|from\s+)["'](\.[^"']+)["']/g)) {
    try { await access(path.resolve(path.dirname(f), m[1])); } catch { fail(`${path.relative(root, f)} 引用不存在的 ${m[1]}`); }
  }
  for (const m of src.matchAll(/["'](assets\/[^"'?#]+)["']/g)) {
    try { await access(path.join(root, m[1])); } catch { fail(`${path.relative(root, f)} 引用不存在的 ${m[1]}`); }
  }
}

const html = await readFile(path.join(root, "index.html"), "utf8");
for (const m of html.matchAll(/(?:src|href|srcset)="([^"]+)"/g)) {
  const url = m[1].split(" ")[0];
  if (/^(https?:|#|mailto:|data:)/.test(url)) continue;
  if (url.startsWith("/")) { fail(`index.html 使用絕對路徑 ${url}（GitHub Pages 子路徑會失效）`); continue; }
  try { await access(path.join(root, url.split(/[?#]/)[0])); } catch { fail(`index.html 引用不存在的 ${url}`); }
}
const im = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
if (im) for (const v of Object.values(JSON.parse(im[1]).imports)) {
  try { await access(path.join(root, v)); console.log("✓ importmap", v); } catch { fail(`importmap 指向不存在的 ${v}`); }
}
for (const f of [".nojekyll", "README.md", "assets/vendor/VERSIONS.json"]) {
  try { await access(path.join(root, f)); } catch { fail(`缺少 ${f}`); }
}
if (errors) { console.error(`\n${errors} 個錯誤`); process.exit(1); }
console.log("\n全部檢查通過");
