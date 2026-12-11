// File: src/commit-linter.mjs
const VALID_TYPES = new Set([
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
]);

const BUMP_RANK = { none: 0, patch: 1, minor: 2, major: 3 };

export function lintCommitMessage(message) {
  if (typeof message !== 'string' || !message.trim()) {
    return { valid: false, bump: 'none', errors: ['Pesan commit kosong.'] };
  }
  const normalized = message.replace(/\r\n/g, '\n');
  const [header, ...rest] = normalized.split('\n');
  const match = header.match(/^([a-z]+)(?:\(([a-z0-9._/-]+)\))?(!)?:\s(.+)$/);
  if (!match) {
    return { valid: false, bump: 'none', errors: ['Format header Conventional Commits tidak valid.'] };
  }

  const [, type, scope = null, bang = '', description] = match;
  const errors = [];
  if (!VALID_TYPES.has(type)) errors.push(`Tipe "${type}" tidak dikenal.`);
  if (header.length > 72) errors.push('Header melebihi 72 karakter.');
  if (!description.trim() || description.trim().endsWith('.')) {
    errors.push('Deskripsi wajib terisi dan tanpa titik di akhir subjek commit.');
  }

  const body = rest.join('\n');
  const breaking = bang === '!' || /^BREAKING[ -]CHANGE:\s*\S/m.test(body);

  let bump = 'none';
  if (errors.length === 0) {
    if (breaking) bump = 'major';
    else if (type === 'feat') bump = 'minor';
    else if (type === 'fix' || type === 'perf') bump = 'patch';
  }

  return { valid: errors.length === 0, type, scope, breaking, bump, errors };
}

export function determineReleaseBump(messages) {
  let highest = 'none';
  for (const msg of messages) {
    const parsed = lintCommitMessage(msg);
    if (!parsed.valid) {
      throw new Error(`Commit tidak valid ditemukan: ${parsed.errors.join('; ')}`);
    }
    if (BUMP_RANK[parsed.bump] > BUMP_RANK[highest]) {
      highest = parsed.bump;
    }
  }
  return highest;
}
