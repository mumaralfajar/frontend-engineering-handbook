// File: src/async-cif.ts

export async function checkCifExistsAsync(
  cif: string,
  lookupFn: (cif: string) => Promise<boolean>
): Promise<{ cifNotFound: true } | null> {
  const exists = await lookupFn(cif);
  return exists ? null : { cifNotFound: true };
}
