// File: src/async-params.ts
export async function resolveSlugOrNull(
  paramsPromise: Promise<{ slug?: string }>,
): Promise<string | null> {
  const { slug } = await paramsPromise;
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return null;
  }
  return slug;
}
