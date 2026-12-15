// File: src/theme-resolver.ts
export type NusaTheme = 'light' | 'dark';

export function resolveInitialTheme(stored: string | null, prefersDark: boolean): NusaTheme {
  if (stored === 'dark' || stored === 'light') {
    return stored;
  }
  return prefersDark ? 'dark' : 'light';
}
