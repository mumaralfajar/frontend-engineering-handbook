// File: src/app/actions.ts
'use server';

import { revalidateTag, updateTag } from 'next/cache';

export async function refreshCatalogImmediatelyAction(): Promise<{ ok: true }> {
  updateTag('nusamarket-catalog');
  return { ok: true };
}

export async function scheduleCatalogRevalidation(): Promise<{ ok: true }> {
  revalidateTag('nusamarket-catalog', 'max');
  return { ok: true };
}
