// File: src/git-hygiene.mjs
import path from 'node:path';

export function auditGitAttributes(content) {
  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const autoLfLastIdx = lines.findLastIndex(
    (l) => /^\*\s+.*text=auto\b/.test(l) && /\beol=lf\b/.test(l),
  );
  const ps1CrlfLastIdx = lines.findLastIndex(
    (l) => /^\*\.ps1\s+.*text\b/.test(l) && /\beol=crlf\b/.test(l),
  );
  const hasAutoLf = autoLfLastIdx !== -1;
  const hasPs1Crlf = ps1CrlfLastIdx !== -1;
  const ps1OverriddenByLaterWildcard = hasAutoLf && hasPs1Crlf && autoLfLastIdx > ps1CrlfLastIdx;

  const issues = [];
  if (!hasAutoLf) {
    issues.push('Aturan default "* text=auto eol=lf" belum ditemukan di .gitattributes.');
  }
  if (!hasPs1Crlf) {
    issues.push('Aturan khusus Windows "*.ps1 text eol=crlf" belum ditemukan di .gitattributes.');
  } else if (ps1OverriddenByLaterWildcard) {
    issues.push('Aturan "*.ps1 text eol=crlf" harus muncul setelah "* text=auto eol=lf" karena aturan terakhir menang.');
  }

  return {
    ok: issues.length === 0,
    hasAutoLf,
    hasPs1Crlf,
    issues,
  };
}

export function auditGitIgnore(content) {
  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const requiredPatterns = [
    { label: 'node_modules', test: (l) => /^\/?node_modules\/?$/.test(l) },
    { label: '.env', test: (l) => /^\/?\.env$/.test(l) || /^\/?\.env\*$/.test(l) },
    { label: '.env.local / *.local', test: (l) => /\.env\.local|^\*\.local$|^\.env\.\*\.local$|^\/?\.env\*$|^\/?\.env\.\*$/.test(l) },
    { label: 'dist / build output', test: (l) => /^\/?(dist|build|out)\/?$/.test(l) },
    { label: '.next (Next.js)', test: (l) => /^\/?\.next\/?$/.test(l) },
  ];

  const missing = requiredPatterns
    .filter((rule) => !lines.some(rule.test))
    .map((rule) => rule.label);

  const envWildcardIdx = lines.findLastIndex((l) => /^\/?\.env\.?\*$/.test(l));
  const allowEnvExampleIdx = lines.findLastIndex((l) => /^!\.env\.example$/.test(l));
  const warnings = [];
  if (envWildcardIdx !== -1 && allowEnvExampleIdx < envWildcardIdx) {
    warnings.push('Pola ".env*" tanpa aturan negasi "!.env.example" sesudahnya akan ikut mengabaikan berkas contoh .env.example.');
  }

  return {
    ok: missing.length === 0 && warnings.length === 0,
    missing,
    warnings,
  };
}

export function inspectConflictMarkers(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const conflicts = [];
  let current = null;
  let strayMarkers = false;

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    if (line.startsWith('<<<<<<<')) {
      current = {
        startLine: lineNo,
        branchLabel: line.slice(7).trim(),
        baseMarkerLine: null,
        separatorLine: null,
        endLine: null,
      };
    } else if (line.startsWith('|||||||')) {
      if (current) current.baseMarkerLine = lineNo;
      else strayMarkers = true;
    } else if (line.startsWith('=======')) {
      if (current) current.separatorLine = lineNo;
      else strayMarkers = true;
    } else if (line.startsWith('>>>>>>>')) {
      if (current) {
        current.endLine = lineNo;
        current.theirsLabel = line.slice(7).trim();
        conflicts.push(current);
        current = null;
      } else {
        strayMarkers = true;
      }
    }
  });

  if (current) {
    conflicts.push(current);
  }

  return {
    hasConflicts: conflicts.length > 0 || strayMarkers,
    unclosedMarker: strayMarkers || conflicts.some((c) => c.endLine === null || c.separatorLine === null),
    conflicts,
  };
}

export function normalizeCrossPlatformPath(rawPath) {
  if (typeof rawPath !== 'string' || !rawPath.trim() || rawPath.includes('\0')) {
    throw new TypeError('Path tidak valid atau mengandung byte NUL.');
  }
  const slashed = rawPath.trim().replaceAll('\\', '/');
  return path.posix.normalize(slashed);
}
