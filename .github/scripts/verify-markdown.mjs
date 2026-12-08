import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const IGNORED_DIRS = new Set([".git", "node_modules"]);
const VALID_MERMAID_HEADERS = [
  "flowchart",
  "graph",
  "sequenceDiagram",
  "stateDiagram",
  "classDiagram",
  "erDiagram",
  "xychart-beta",
];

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

const files = collectMarkdownFiles(ROOT_DIR);
const errors = [];

for (const filePath of files) {
  const relFile = path.relative(ROOT_DIR, filePath).replace(/\\/g, "/");
  const normalized = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  let inFence = false;
  let fenceLen = 0;
  let inMermaid = false;
  let mermaidStartLine = 0;
  let mermaidHasHeader = false;
  const nonFenceLines = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNo = i + 1;

    if (/\b(TODO|TBD)\b/.test(line)) {
      errors.push(`${relFile}:${lineNo} contains placeholder TODO/TBD`);
    }

    const fenceOpenMatch = !inFence && line.match(/^\s*(`{3,})(.*)$/);
    if (fenceOpenMatch) {
      inFence = true;
      fenceLen = fenceOpenMatch[1].length;
      const lang = fenceOpenMatch[2].trim().split(/\s+/)[0];
      if (lang === "mermaid") {
        inMermaid = true;
        mermaidStartLine = lineNo;
        mermaidHasHeader = false;
      }
      continue;
    }

    if (inFence) {
      const fenceCloseMatch = line.match(/^\s*(`{3,})\s*$/);
      if (fenceCloseMatch && fenceCloseMatch[1].length >= fenceLen) {
        if (inMermaid && !mermaidHasHeader) {
          errors.push(`${relFile}:${mermaidStartLine} Mermaid block missing valid diagram header`);
        }
        inFence = false;
        fenceLen = 0;
        inMermaid = false;
        continue;
      }

      if (inMermaid) {
        const trimmed = line.trim();
        if (!mermaidHasHeader && trimmed.length > 0) {
          if (VALID_MERMAID_HEADERS.some((h) => trimmed.startsWith(h))) {
            mermaidHasHeader = true;
          }
        }
        if (/<br\s*\/?>/i.test(line)) {
          errors.push(`${relFile}:${lineNo} contains raw HTML <br> inside Mermaid diagram`);
        }
      }
      continue;
    }

    nonFenceLines.push({ lineNo, line });
  }

  if (inFence) {
    errors.push(`${relFile}: unclosed fenced code block at EOF`);
  }

  // Verify relative Markdown links outside fenced code blocks and inline code spans
  for (const { lineNo, line } of nonFenceLines) {
    const withoutInlineCode = line.replace(/`[^`]*`/g, "");
    const linkPattern = /\]\(([^)\s]+)\)/g;
    let match;
    while ((match = linkPattern.exec(withoutInlineCode)) !== null) {
      const rawTarget = match[1].trim();
      if (
        !rawTarget ||
        rawTarget.startsWith("#") ||
        /^(https?:|mailto:|file:|data:)/i.test(rawTarget)
      ) {
        continue;
      }

      const targetPathPart = rawTarget.split("#")[0];
      if (!targetPathPart) continue;

      const resolved = path.resolve(path.dirname(filePath), targetPathPart);
      if (!fs.existsSync(resolved)) {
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
