// File: src/build-once.ts
export function isBuildOnceCompliant(angularJsonText: string): boolean {
  return !angularJsonText.includes('fileReplacements');
}
