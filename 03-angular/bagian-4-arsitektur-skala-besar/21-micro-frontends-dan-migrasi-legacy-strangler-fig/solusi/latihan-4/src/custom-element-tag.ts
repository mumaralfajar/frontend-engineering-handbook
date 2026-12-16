// File: src/custom-element-tag.ts
export function isValidCustomElementTag(tag: string): boolean {
  return /^[a-z][a-z0-9]*-[a-z0-9-]+$/.test(tag);
}
