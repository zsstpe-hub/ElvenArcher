// 建置：把 node_modules 內鎖定版本的開源套件複製／壓縮到 assets/vendor，
// 並寫入版本與授權資訊。產出的檔案會一起提交到 repo，GitHub Pages 不需要再建置。
import { build } from "esbuild";
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nm = (...p) => path.join(root, "node_modules", ...p);
const out = (...p) => path.join(root, "assets", "vendor", ...p);
const pkgVersion = async (name) => JSON.parse(await readFile(nm(name, "package.json"), "utf8")).version;

await mkdir(out("three"), { recursive: true });
await mkdir(out("tsparticles"), { recursive: true });

// three.js：three.module.js 會 import three.core.js，合併後壓縮成單一 ES module
await build({
  entryPoints: [nm("three", "build", "three.module.js")],
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2020",
  legalComments: "inline",
  outfile: out("three", "three.module.min.js"),
  logLevel: "warning",
});
await copyFile(nm("three", "LICENSE"), out("three", "LICENSE"));

// tsParticles slim：官方已壓縮的 bundle（內含 engine），直接複製
await copyFile(nm("@tsparticles", "slim", "tsparticles.slim.bundle.min.js"), out("tsparticles", "tsparticles.slim.bundle.min.js"));
await copyFile(nm("@tsparticles", "slim", "LICENSE"), out("tsparticles", "LICENSE"));

const versions = {
  three: { version: await pkgVersion("three"), license: "MIT", source: "https://github.com/mrdoob/three.js" },
  "@tsparticles/slim": { version: await pkgVersion("@tsparticles/slim"), license: "MIT", source: "https://github.com/tsparticles/tsparticles" },
  builtAt: new Date().toISOString(),
};
await writeFile(out("VERSIONS.json"), JSON.stringify(versions, null, 2) + "\n");
console.log("vendor 建置完成：", versions);
