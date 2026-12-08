import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SCRIPT_DIR, "../..");
const IGNORED_DIRS = new Set([".git", "node_modules"]);
const VALID_MERMAID_HEADER_RE =
  /^(?:(flowchart|graph)\s+(?:TB|TD|BT|RL|LR)\b|sequenceDiagram\b|stateDiagram(?:-v2)?\b|classDiagram\b|erDiagram\b|xychart-beta\b)/;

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

const files = collectMarkdownFiles(ROOT_DIR);
const errors = [];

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

  // Verify relative Markdown links outside fenced code blocks and inline code spans
  for (const { lineNo, line } of nonFenceLines) {
    const cleanLine = stripInlineCodeSpans(line);
    const linkPattern = /\]\(\s*([^\s)]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
    let match;
    while ((match = linkPattern.exec(cleanLine)) !== null) {
      const rawTarget = match[1].trim().replace(/^<|>$/g, "");
      if (
        !rawTarget ||
        rawTarget.startsWith("#") ||
        /^(https?:|mailto:|file:|data:)/i.test(rawTarget)
      ) {
        continue;
      }

      let targetPathPart = rawTarget.split(/[?#]/)[0];
      if (!targetPathPart) continue;
      try {
        targetPathPart = decodeURIComponent(targetPathPart);
      } catch {
        // Keep raw if malformed percent encoding so check fails cleanly
      }

      const resolved = targetPathPart.startsWith("/")
        ? path.resolve(ROOT_DIR, targetPathPart.slice(1))
        : path.resolve(path.dirname(filePath), targetPathPart);

      if (!existsCaseSensitive(resolved)) {
        errors.push(`${relFile}:${lineNo} broken relative link -> ${rawTarget}`);
      }
    }
  }
}

console.log(`Scanned ${files.length} Markdown file(s).`);
if (errors.length > 0) {
  console.error(`Found ${errors.length} integrity error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("All relative links, code fences, Mermaid diagrams, and placeholders verified OK.");
