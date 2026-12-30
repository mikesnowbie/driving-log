// Copy the files a site serves into one folder, by name, so nothing else in the
// project (keys, backups, tests) can be published by accident. Nothing is
// compiled: every file is copied as it is.
//
// Usage: node scripts/collect-site.mjs <live|demo> <output folder>
import { cpSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { firebaseConfig } from "../firebase-config.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// served name -> file in the repository
const SHARED = { "index.html": "index.html", "app.js": "app.js", "sun.js": "sun.js" };
export const SITES = {
  live: {
    ...SHARED,
    "manifest.json": "manifest.json",
    "backend.js": "backend.js",
    "firebase-config.js": "firebase-config.js",
  },
  demo: {
    ...SHARED,
    "manifest.json": "manifest-demo.json",
    "backend.js": "backend-demo.js",
    "demo-config.js": "demo-config.js",
    "demo-data.js": "demo-data.js",
  },
};

// Anything that could connect the demo to the live project: its config file, or
// any value from it. The demo has a Firebase project of its own.
export const NOT_IN_DEMO = ["firebase-config.js", ...Object.values(firebaseConfig)];

export function collectSite(name, out) {
  const files = SITES[name];
  if (!files) throw new Error(`Unknown site "${name}": use live or demo`);
  const target = resolve(out);
  mkdirSync(target, { recursive: true });
  // Never delete anything: a folder holding other files is refused instead, so
  // leftovers can't be published either.
  const extra = readdirSync(target).filter((file) => !(file in files));
  if (extra.length) throw new Error(`${target} has other files in it (${extra.join(", ")}): use an empty folder`);
  if (name === "demo") {
    for (const source of Object.values(files)) {
      const text = readFileSync(join(ROOT, source), "utf8");
      const found = NOT_IN_DEMO.find((value) => text.includes(value));
      if (found) throw new Error(`${source} mentions "${found}": the demo must not reach the live project`);
    }
  }
  for (const [served, source] of Object.entries(files)) cpSync(join(ROOT, source), join(target, served));
  return readdirSync(target).sort();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [name, out] = process.argv.slice(2);
  if (!name || !out) throw new Error("Usage: node scripts/collect-site.mjs <live|demo> <output folder>");
  console.log(`${name} site in ${out}: ${collectSite(name, out).join(", ")}`);
}
