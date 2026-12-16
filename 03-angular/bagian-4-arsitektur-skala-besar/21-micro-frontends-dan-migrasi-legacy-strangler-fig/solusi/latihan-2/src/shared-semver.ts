// File: src/shared-semver.ts
export function isCompatibleSharedDep(
  shellVersion: string,
  remoteVersion: string
): boolean {
  const shellMajor = shellVersion.replace(/^[^\d]*/, '').split('.')[0];
  const remoteMajor = remoteVersion.replace(/^[^\d]*/, '').split('.')[0];
  return Boolean(shellMajor && shellMajor === remoteMajor);
}
