#!/usr/bin/env node
// Local zero-CI outdated dependency checker for frontend-engineering-handbook.
// Usage:
//   node scripts/check-outdated-versions.mjs
//   node scripts/check-outdated-versions.mjs --track=react|nextjs|angular|all
//   node scripts/check-outdated-versions.mjs --json
//   node scripts/check-outdated-versions.mjs --fail-on=major|minor|patch

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONCURRENCY = 6;
const TIMEOUT_MS = 10_000;

const args = process.argv.slice(2);
const trackArg = args.find((a) => a.startsWith("--track="))?.split("=")[1] ?? "all";
const failOn = args.find((a) => a.startsWith("--fail-on="))?.split("=")[1] ?? "";
const asJson = args.includes("--json");

const SOURCES = [
  {
    track: "react",
    label: "React Capstone (AntreRapi Console)",
    file: "01-react/capstone-saas-booking-console/kode/package.json",
    only: null,
  },
  {
    track: "nextjs",
    label: "Next.js Capstone (NusaMarket)",
    file: "02-nextjs/capstone-nusamarket/kode/package.json",
    only: null,
  },
  {
    track: "nextjs",
    label: "Next.js M28 (PostgreSQL Driver)",
    file: "02-nextjs/bagian-6-integrasi-dan-topik-khusus/28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/kode/package.json",
    only: new Set(["pg", "@types/pg"]),
  },
  {
    track: "angular",
    label: "Angular Capstone (FinCore Portal)",
    file: "03-angular/capstone-fincore-portal/kode/package.json",
    only: null,
  },
];

function parseSemver(v) {
  const cleaned = String(v).trim().replace(/^[~^>=<\s]+/, "");
  const m = cleaned.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function classify(current, latest) {
  const c = parseSemver(current);
  const l = parseSemver(latest);
  if (!c || !l) return current === latest ? "OK" : "UNKNOWN";
  if (l[0] > c[0]) return "MAJOR";
  if (l[0] === c[0] && l[1] > c[1]) return "MINOR";
  if (l[0] === c[0] && l[1] === c[1] && l[2] > c[2]) return "PATCH";
  return "OK";
}

async function fetchLatestNpm(pkgName) {
  const url = `https://registry.npmjs.org/${encodeURIComponent(pkgName)}/latest`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return String(data.version ?? "");
}

async function runPool(items, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx;
      idx += 1;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
  return results;
}

const selected = SOURCES.filter((s) => trackArg === "all" || s.track === trackArg);
if (selected.length === 0) {
  console.error(`Track tidak dikenal: ${trackArg}. Gunakan react, nextjs, angular, atau all.`);
  process.exit(2);
}

const tasks = [];
for (const src of selected) {
  const pkg = JSON.parse(readFileSync(join(ROOT, src.file), "utf8"));
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  for (const [name, version] of Object.entries(deps).sort(([a], [b]) => a.localeCompare(b))) {
    if (String(version).startsWith("workspace:")) continue;
    if (src.only && !src.only.has(name)) continue;
    tasks.push({ track: src.track, label: src.label, file: src.file, name, current: String(version) });
  }
}

const results = await runPool(tasks, async (t) => {
  try {
    const latest = await fetchLatestNpm(t.name);
    return { ...t, latest, status: classify(t.current, latest) };
  } catch (err) {
    return { ...t, latest: "-", status: "ERROR", error: err instanceof Error ? err.message : String(err) };
  }
});

const summary = { OK: 0, PATCH: 0, MINOR: 0, MAJOR: 0, UNKNOWN: 0, ERROR: 0 };
for (const r of results) {
  summary[r.status] = (summary[r.status] ?? 0) + 1;
}

if (asJson) {
  console.log(JSON.stringify({ track: trackArg, summary, packages: results }, null, 2));
} else {
  const byLabel = new Map();
  for (const r of results) {
    if (!byLabel.has(r.label)) byLabel.set(r.label, []);
    byLabel.get(r.label).push(r);
  }
  for (const [label, rows] of byLabel.entries()) {
    console.log(`\n=== ${label} (${rows[0].file}) ===`);
    console.log(`${"Package".padEnd(32)} ${"Current".padEnd(12)} ${"Latest".padEnd(12)} Status`);
    console.log("-".repeat(68));
    for (const r of rows) {
      const extra = r.error ? ` (${r.error})` : "";
      console.log(`${r.name.padEnd(32)} ${r.current.padEnd(12)} ${r.latest.padEnd(12)} ${r.status}${extra}`);
    }
  }
  console.log(
    `\nRingkasan: ${results.length} paket — OK: ${summary.OK}, PATCH: ${summary.PATCH}, MINOR: ${summary.MINOR}, MAJOR: ${summary.MAJOR}, ERROR: ${summary.ERROR}`
  );
}

const shouldFail =
  (failOn === "major" && summary.MAJOR > 0) ||
  (failOn === "minor" && (summary.MAJOR > 0 || summary.MINOR > 0)) ||
  (failOn === "patch" && (summary.MAJOR > 0 || summary.MINOR > 0 || summary.PATCH > 0));

process.exit(shouldFail ? 1 : 0);
