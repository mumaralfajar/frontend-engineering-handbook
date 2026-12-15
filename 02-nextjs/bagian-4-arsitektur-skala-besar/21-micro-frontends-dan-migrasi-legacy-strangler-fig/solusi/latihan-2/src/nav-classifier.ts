// File: src/nav-classifier.ts
export function pickLinkTag(fromZone: string, toZone: string): 'Link' | 'a' {
  return fromZone === toZone ? 'Link' : 'a';
}
