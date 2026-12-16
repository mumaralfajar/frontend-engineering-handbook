// File: src/optional-resolver.ts

export function resolveOptionalValue<T>(
  lookup: () => T | null,
  fallback: T
): T {
  return lookup() ?? fallback;
}
