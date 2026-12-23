import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SCRIPT_DIR, "../..");
const IGNORED_DIRS = new Set([".git", "node_modules"]);
const VALID_MERMAID_HEADER_RE =
  /^(?:(flowchart|graph)\s+(?:TB|TD|BT|RL|LR)\b|sequenceDiagram\b|stateDiagram(?:-v2)?\b|classDiagram\b|erDiagram\b|xychart-beta\b)/;
const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*\s*$/;

/**
 * Recursively collect all Markdown files under dir.
 */
function collectMarkdownFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        results.push(...collectMarkdownFiles(path.join(dir, entry.name)));
      }
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(path.join(dir, entry.name));
    }
  }
  return results.sort();
}

/**
 * Verify file exists with exact case-sensitive path segments (important for Windows -> Linux CI parity).
 */
function existsCaseSensitive(targetPath) {
  if (!fs.existsSync(targetPath)) return false;
  const rel = path.relative(ROOT_DIR, targetPath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return fs.existsSync(targetPath);
  }
  const segments = rel.split(path.sep).filter(Boolean);
  let cursor = ROOT_DIR;
  for (const seg of segments) {
    const entries = fs.readdirSync(cursor);
    if (!entries.includes(seg)) {
      return false;
    }
    cursor = path.join(cursor, seg);
  }
  return true;
}

/**
 * Strip multi-backtick inline code spans so code examples do not trigger link/dollar false positives.
 */
function stripInlineCodeSpans(line) {
  return line.replace(/(`+)([\s\S]*?)\1/g, "");
}

/**
 * Compute GitHub Flavored Markdown heading slug.
 */
function githubSlug(rawHeading) {
  return rawHeading
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/[*_~]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\-\s]/gu, "")
    .replace(/\s/g, "-");
}

const files = collectMarkdownFiles(ROOT_DIR);
const errors = [];
const fileData = [];
const anchorsByRel = new Map();

// Pass 1: parse code fences, Mermaid diagrams, placeholders, and collect heading/HTML anchors.
for (const filePath of files) {
  const relFile = path.relative(ROOT_DIR, filePath).replace(/\\/g, "/");
  const normalized = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;
  let inMermaid = false;
  let mermaidStartLine = 0;
  let mermaidCheckedHeader = false;
  let mermaidValidHeader = false;
  let inMermaidFrontmatter = false;
  const nonFenceLines = [];
  const anchors = new Set();
  const slugCounts = new Map();

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNo = i + 1;

    if (!inFence) {
      const btOpen = line.match(/^\s*(`{3,})([^`]*)$/);
      const tildeOpen = !btOpen ? line.match(/^\s*(~{3,})(.*)$/) : null;
      const fenceOpen = btOpen || tildeOpen;
      if (fenceOpen) {
        inFence = true;
        fenceChar = fenceOpen[1][0];
        fenceLen = fenceOpen[1].length;
        const lang = fenceOpen[2].trim().split(/\s+/)[0];
        if (lang === "mermaid") {
          inMermaid = true;
          mermaidStartLine = lineNo;
          mermaidCheckedHeader = false;
          mermaidValidHeader = false;
          inMermaidFrontmatter = false;
        }
        continue;
      }

      if (/\b(TODO|TBD)\b/.test(line)) {
        errors.push(`${relFile}:${lineNo} contains placeholder TODO/TBD`);
      }

      const lineNoCode = stripInlineCodeSpans(line);
      for (const m of lineNoCode.matchAll(/<a\s+(?:id|name)=["']([^"']+)["'][^>]*>/gi)) {
        anchors.add(m[1]);
      }

      const headingMatch = line.match(HEADING_RE);
      if (headingMatch) {
        const base = githubSlug(headingMatch[2]);
        if (base) {
          const seen = slugCounts.get(base) ?? 0;
          slugCounts.set(base, seen + 1);
          anchors.add(seen === 0 ? base : `${base}-${seen}`);
        }
      }

      nonFenceLines.push({ lineNo, line });
      continue;
    }

    const closeRe = new RegExp(`^\\s*(\\${fenceChar}{${fenceLen},})\\s*$`);
    if (closeRe.test(line)) {
      if (inMermaid && !mermaidValidHeader) {
        errors.push(`${relFile}:${mermaidStartLine} Mermaid block missing valid diagram header`);
      }
      inFence = false;
      fenceChar = "";
      fenceLen = 0;
      inMermaid = false;
      continue;
    }

    if (inMermaid) {
      const trimmed = line.trim();
      if (!mermaidCheckedHeader) {
        if (trimmed === "---") {
          inMermaidFrontmatter = !inMermaidFrontmatter;
        } else if (!inMermaidFrontmatter && trimmed.length > 0 && !trimmed.startsWith("%%")) {
          mermaidCheckedHeader = true;
          mermaidValidHeader = VALID_MERMAID_HEADER_RE.test(trimmed);
        }
      }
      if (/<br\s*\/?>/i.test(line)) {
        errors.push(`${relFile}:${lineNo} contains raw HTML <br> inside Mermaid diagram`);
      }
    }
  }

  if (inFence) {
    errors.push(`${relFile}: unclosed fenced code block at EOF`);
  }

  anchorsByRel.set(relFile, anchors);
  fileData.push({ filePath, relFile, nonFenceLines });
}

// Pass 2: verify relative Markdown links and #fragment anchors outside fenced code blocks and inline code spans
// (Skip _template/ because template relative paths match modul depth rather than _template/)
for (const { filePath, relFile, nonFenceLines } of fileData) {
  if (relFile.startsWith("_template/")) continue;

  for (const { lineNo, line } of nonFenceLines) {
    const cleanLine = stripInlineCodeSpans(line);
    const linkPattern = /\]\(\s*([^\s)]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
    let match;
    while ((match = linkPattern.exec(cleanLine)) !== null) {
      const rawTarget = match[1].trim().replace(/^<|>$/g, "");
      if (!rawTarget || /^(https?:|mailto:|file:|data:)/i.test(rawTarget)) {
        continue;
      }

      if (rawTarget.startsWith("#")) {
        let fragment = rawTarget.slice(1);
        try {
          fragment = decodeURIComponent(fragment);
        } catch {
          // Keep raw if malformed percent encoding
        }
        const selfAnchors = anchorsByRel.get(relFile);
        if (!selfAnchors || !selfAnchors.has(fragment)) {
          errors.push(`${relFile}:${lineNo} broken internal anchor -> ${rawTarget}`);
        }
        continue;
      }

      const hashIdx = rawTarget.indexOf("#");
      const rawPathWithQuery = hashIdx >= 0 ? rawTarget.slice(0, hashIdx) : rawTarget;
      let fragment = hashIdx >= 0 ? rawTarget.slice(hashIdx + 1) : "";
      let targetPathPart = rawPathWithQuery.split("?")[0];
      if (!targetPathPart) continue;
      try {
        targetPathPart = decodeURIComponent(targetPathPart);
        if (fragment) fragment = decodeURIComponent(fragment);
      } catch {
        // Keep raw if malformed percent encoding so check fails cleanly
      }

      const resolved = targetPathPart.startsWith("/")
        ? path.resolve(ROOT_DIR, targetPathPart.slice(1))
        : path.resolve(path.dirname(filePath), targetPathPart);

      if (!existsCaseSensitive(resolved)) {
        errors.push(`${relFile}:${lineNo} broken relative link -> ${rawTarget}`);
        continue;
      }

      if (fragment && resolved.endsWith(".md")) {
        const targetRel = path.relative(ROOT_DIR, resolved).replace(/\\/g, "/");
        const targetAnchors = anchorsByRel.get(targetRel);
        if (targetAnchors && !targetAnchors.has(fragment)) {
          errors.push(`${relFile}:${lineNo} broken relative anchor -> ${rawTarget}`);
        }
      }
    }
  }
}

// Pass 3: enforce PANDUAN-PENULISAN.md quality & template gates on all 115 module READMEs
const FONDASI_RE = /^00-fondasi\/F\d\d-[^/]+\/README\.md$/;
const TRACK_MOD_RE = /^0[123]-(?:react|nextjs|angular)\/bagian-\d-[^/]+\/\d\d-[^/]+\/README\.md$/;
const COMP_MOD_RE = /^04-perbandingan\/P\d\d-[^/]+\/README\.md$/;

const BASE_H2 = [
  "Tujuan pembelajaran",
  "Konsep",
  "Praktik",
  "Konvensi & best practice production",
  "Kesalahan umum (anti-pattern)",
  "Di dunia nyata",
  "Latihan",
  "Ringkasan",
  "Referensi resmi",
];
const TRACK_H2 = [...BASE_H2, "Checkpoint capstone"];
const COMP_H2 = BASE_H2.filter((h) => h !== "Praktik");

let fondasiCount = 0;
let trackCount = 0;
let compCount = 0;

for (const { filePath, relFile, nonFenceLines } of fileData) {
  let kind = null;
  let minWords = 0;
  let expectedH2 = null;

  if (FONDASI_RE.test(relFile)) {
    kind = "fondasi";
    minWords = 2500;
    expectedH2 = BASE_H2;
    fondasiCount += 1;
  } else if (TRACK_MOD_RE.test(relFile)) {
    kind = "track";
    minWords = 3500;
    expectedH2 = TRACK_H2;
    trackCount += 1;
  } else if (COMP_MOD_RE.test(relFile)) {
    kind = "perbandingan";
    minWords = 2500;
    expectedH2 = COMP_H2;
    compCount += 1;
  } else {
    continue;
  }

  const fullText = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
  const h2 = [];
  const proseLines = [];
  for (const { line } of nonFenceLines) {
    const m = line.match(/^##\s+(.+?)\s*#*$/);
    if (m) h2.push(m[1].trim());
    proseLines.push(line);
  }

  const proseText = proseLines.join(" ");
  const words = proseText.trim().split(/\s+/).filter(Boolean).length;
  if (words < minWords) {
    errors.push(`${relFile}: prose word count ${words} below minimum ${minWords} (${kind})`);
  }
  if (JSON.stringify(h2) !== JSON.stringify(expectedH2)) {
    errors.push(
      `${relFile}: ## heading mismatch (${kind}); got [${h2.join(" | ")}], expected [${expectedH2.join(" | ")}]`
    );
  }
  if (!fullText.includes("**Di production:**")) {
    errors.push(`${relFile}: missing required '**Di production:**' callout`);
  }
  if (!fullText.includes("**Jebakan:**")) {
    errors.push(`${relFile}: missing required '**Jebakan:**' callout`);
  }
  if (!fullText.includes("*Kriteria selesai:*")) {
    errors.push(`${relFile}: missing required '*Kriteria selesai:*' criteria in exercises`);
  }
  if (kind === "track" && !/legacy bridge/i.test(fullText)) {
    errors.push(`${relFile}: missing required Legacy Bridge Note`);
  }
  if (!/## Referensi resmi[\s\S]*https:\/\//.test(fullText)) {
    errors.push(`${relFile}: '## Referensi resmi' must contain at least one https:// reference URL`);
  }
  const proseNoCode = stripInlineCodeSpans(proseText);
  if (/\bkamu\b/i.test(proseNoCode)) {
    errors.push(`${relFile}: contains disallowed pronoun 'kamu' outside code`);
  }
}

console.log(`Scanned ${files.length} Markdown file(s).`);
console.log(
  `Verified ${fondasiCount + trackCount + compCount} module READMEs against PANDUAN-PENULISAN.md quality gates (${fondasiCount} fondasi, ${trackCount} track, ${compCount} perbandingan).`
);
if (errors.length > 0) {
  console.error(`Found ${errors.length} integrity error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("All relative links, anchors, code fences, Mermaid diagrams, placeholders, and module quality gates verified OK.");
