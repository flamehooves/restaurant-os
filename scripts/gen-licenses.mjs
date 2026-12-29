// Writes src/lib/oss-notices.json: every production dependency (direct and transitive),
// its licence and copyright lines, with identical licence texts stored once.
// Run after changing dependencies:  npm run licenses
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = process.cwd();
const seen = new Map();

function findPkgDir(name, fromDir) {
  let d = fromDir;
  while (true) {
    const c = path.join(d, "node_modules", name);
    if (fs.existsSync(path.join(c, "package.json"))) return c;
    const up = path.dirname(d);
    if (up === d) return null;
    d = up;
  }
}

function walk(name, fromDir) {
  const dir = findPkgDir(name, fromDir);
  if (!dir || seen.has(dir)) return;
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const licFile = fs.readdirSync(dir).find(f => /^(licen[cs]e|copying)(\.|$|-)/i.test(f));
  const text = licFile ? fs.readFileSync(path.join(dir, licFile), "utf8").trim() : "";
  let license = pkg.license ?? (Array.isArray(pkg.licenses) ? pkg.licenses.map(l => l.type ?? l).join(" OR ") : "");
  if (typeof license === "object") license = license.type;
  const repo = typeof pkg.repository === "string" ? pkg.repository : pkg.repository?.url;
  seen.set(dir, { name: pkg.name, version: pkg.version, license: license || "See licence text", repo: repo?.replace(/^git\+/, "").replace(/\.git$/, ""), text });
  for (const d of [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.optionalDependencies ?? {})]) walk(d, dir);
}

const rootPkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
for (const d of Object.keys(rootPkg.dependencies)) walk(d, root);

const texts = [];
const packages = [];
for (const p of [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  const copyright = p.text.split("\n").filter(l => /copyright|\(c\)|©/i.test(l)).map(l => l.trim()).slice(0, 4);
  const body = p.text.split("\n").filter(l => !/copyright|\(c\)|©/i.test(l)).join("\n").replace(/\s+/g, " ").trim();
  let idx = -1;
  if (body) { idx = texts.indexOf(body); if (idx < 0) { texts.push(body); idx = texts.length - 1; } }
  packages.push({ name: p.name, version: p.version, license: p.license, repo: p.repo, copyright, text: idx });
}
fs.writeFileSync(path.join(root, "src/lib/oss-notices.json"), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), packages, texts }));
const odd = packages.filter(p => !/^(MIT|ISC|Apache-2\.0|BSD-2-Clause|BSD-3-Clause|0BSD|MIT AND ISC|CC0-1\.0|BlueOak-1\.0\.0|Unlicense|\(MIT OR CC0-1\.0\))$/.test(p.license));
console.log(`${packages.length} packages, ${texts.length} distinct licence texts.`, odd.length ? "Check: " + odd.map(p => `${p.name} (${p.license})`).join(", ") : "All permissive.");
