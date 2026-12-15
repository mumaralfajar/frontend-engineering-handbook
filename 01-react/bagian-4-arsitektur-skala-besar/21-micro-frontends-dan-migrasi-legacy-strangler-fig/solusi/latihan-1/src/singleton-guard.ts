// File: src/singleton-guard.ts
export function checkSharedSingletonVersion(hostVersion: string, remoteVersion: string): boolean {
  const hostMajor = Number(hostVersion.split('.')[0]);
  const remoteMajor = Number(remoteVersion.split('.')[0]);
  return Number.isInteger(hostMajor) && hostMajor === remoteMajor;
}
