// File: src/action-bridge.ts
export async function submitViaServerActionAdapter(
  formData: FormData,
  legacyJsonEndpoint: (body: Record<string, string>) => Promise<{ ok: boolean; message: string }>,
): Promise<{ status: 'success' | 'error'; message: string }> {
  const payload: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    payload[k] = String(v);
  }
  const res = await legacyJsonEndpoint(payload);
  return { status: res.ok ? 'success' : 'error', message: res.message };
}
