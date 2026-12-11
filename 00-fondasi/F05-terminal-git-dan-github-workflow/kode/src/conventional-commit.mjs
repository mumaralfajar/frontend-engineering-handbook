// File: src/conventional-commit.mjs
export const ALLOWED_TYPES = new Set([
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

const HEADER_RE = /^([a-z]+)(?:\(([a-z0-9._/-]+)\))?(!)?:\s(.+)$/;
const BREAKING_FOOTER_RE = /^BREAKING[ -]CHANGE:\s*\S/m;

export function parseConventionalCommit(rawMessage) {
  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return { valid: false, errors: ['Pesan commit tidak boleh kosong.'], bump: 'none' };
  }

  const normalized = rawMessage.replace(/\r\n/g, '\n');
  const [headerLine, ...restLines] = normalized.split('\n');
  const match = headerLine.match(HEADER_RE);
  const errors = [];

  if (!match) {
    errors.push('Baris header harus mengikuti format "type(scope?): deskripsi singkat".');
    return { valid: false, errors, bump: 'none' };
  }

  const [, type, scope = null, bang = '', description] = match;
  if (!ALLOWED_TYPES.has(type)) {
    errors.push(`Tipe "${type}" tidak termasuk daftar Conventional Commits standar.`);
  }
  if (headerLine.length > 72) {
    errors.push(`Panjang baris header (${headerLine.length} karakter) melebihi batas 72 karakter.`);
  }
  if (!description.trim() || description.endsWith('.')) {
    errors.push('Deskripsi singkat commit harus terisi dan sebaiknya tanpa titik di akhir.');
  }

  const bodyAndFooter = restLines.join('\n').trim();
  const hasBreakingBang = bang === '!';
  const hasBreakingFooter = BREAKING_FOOTER_RE.test(bodyAndFooter);
  const breaking = hasBreakingBang || hasBreakingFooter;

  let bump = 'none';
  if (errors.length === 0) {
    if (breaking) bump = 'major';
    else if (type === 'feat') bump = 'minor';
    else if (type === 'fix' || type === 'perf') bump = 'patch';
  }

  return {
    valid: errors.length === 0,
    type,
    scope,
    breaking,
    description: description.trim(),
    bump,
    errors,
  };
}
