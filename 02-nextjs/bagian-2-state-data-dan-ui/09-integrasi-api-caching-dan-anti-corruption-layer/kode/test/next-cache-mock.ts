// File: test/next-cache-mock.ts
export const cacheEvents: string[] = [];

export function cacheLife(profile: string | Record<string, number>): void {
  cacheEvents.push(`life:${typeof profile === 'string' ? profile : 'custom'}`);
}

export function cacheTag(...tags: string[]): void {
  cacheEvents.push(`tag:${tags.join(',')}`);
}

export function updateTag(tag: string): void {
  cacheEvents.push(`update:${tag}`);
}

export function revalidateTag(tag: string, _profile: string | { expire?: number }): void {
  cacheEvents.push(`revalidate:${tag}`);
}
