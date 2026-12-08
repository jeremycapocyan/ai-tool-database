import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

if (process.argv.includes("--offline")) {
  const output = "outputs/offline/dist";
  mkdirSync(`${output}/.openai`, { recursive: true });
  const manifest = JSON.parse(readFileSync(".openai/hosting.json", "utf8"));
  writeFileSync(`${output}/.openai/hosting.json`, JSON.stringify({ project_id: manifest.project_id }));
  await build({ entryPoints: ["worker/offline.ts"], bundle: true, format: "esm", target: "es2022", outfile: `${output}/server/index.js` });
  const tar = process.platform === "win32" ? "tar.exe" : "tar";
  execFileSync(tar, ["-C", "outputs/offline", "-czf", "outputs/centex-offline.tar.gz", "dist"], { stdio: "inherit" });
  process.exit(0);
}

execFileSync(process.execPath, ["scripts/prepare.mjs"], { stdio: "inherit" });
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit", env: { ...process.env, SITES_EXPORT: "1" } });
const assets = {};
const mime = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".ico": "image/x-icon" };
function walk(directory) {
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, item.name);
    if (item.isDirectory()) walk(full);
    else {
      const relative = "/" + path.relative("out", full).split(path.sep).join("/");
      assets[relative] = { body: readFileSync(full).toString("base64"), type: mime[path.extname(full)] || "application/octet-stream" };
    }
  }
}
walk("out");
mkdirSync(".site-artifacts", { recursive: true });
mkdirSync("dist/server", { recursive: true });
mkdirSync("dist/.openai", { recursive: true });
writeFileSync(".site-artifacts/assets.json", JSON.stringify(assets));
await build({ entryPoints: ["worker/index.ts"], bundle: true, platform: "browser", format: "esm", target: "es2022", outfile: "dist/server/index.js", minify: true, logLevel: "info" });
writeFileSync("dist/.openai/hosting.json", readFileSync(".openai/hosting.json"));
cpSync("drizzle", "dist/.openai/drizzle", { recursive: true });
console.log(`Packaged Next.js static frontend and insurance API worker: ${Object.keys(assets).length} assets.`);
