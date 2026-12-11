// File: src/branch-policy.mjs
export function recommendIntegrationStrategy({
  isSharedBranch = false,
  hasPublicHistory = false,
  behindCount = 0,
}) {
  if (isSharedBranch || hasPublicHistory) {
    return {
      strategy: 'merge',
      allowForcePush: false,
      reason: 'Branch bersama/publik tidak boleh di-rebase karena mengubah hash commit rekan tim.',
    };
  }
  if (behindCount === 0) {
    return {
      strategy: 'noop',
      allowForcePush: false,
      reason: 'Branch fitur sudah mutakhir terhadap base branch.',
    };
  }
  return {
    strategy: 'rebase',
    allowForcePush: true,
    safePushFlag: '--force-with-lease',
    reason: 'Branch fitur pribadi dapat di-rebase agar riwayat PR tetap linear sebelum di-merge.',
  };
}

export function convertEnvAssignment(name, value, targetShell) {
  if (!/^[A-Z_][A-Z0-9_]*$/i.test(name)) {
    throw new TypeError(`Nama environment variable tidak valid: ${name}`);
  }
  const strVal = String(value);
  if (/[\r\n\0]/.test(strVal)) {
    throw new TypeError('Nilai environment variable tidak boleh mengandung baris baru atau NUL.');
  }
  if (targetShell === 'pwsh') {
    const escaped = strVal.replaceAll("'", "''");
    return `$env:${name} = '${escaped}'`;
  }
  if (targetShell === 'bash') {
    const escaped = strVal
      .replaceAll('\\', '\\\\')
      .replaceAll('"', '\\"')
      .replaceAll('$', '\\$')
      .replaceAll('`', '\\`');
    return `export ${name}="${escaped}"`;
  }
  throw new RangeError(`Target shell tidak dikenal: ${targetShell}`);
}
