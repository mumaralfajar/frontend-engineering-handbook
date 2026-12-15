// File: src/mfe/federation-contract.ts
export interface RemoteManifest {
  name: string;
  entryUrl: string;
  sharedReactMajor: number;
}

export function validateSharedSingleton({
  hostReactMajor,
  remote,
  allowedOrigins,
}: {
  hostReactMajor: number;
  remote: RemoteManifest;
  allowedOrigins: readonly string[];
}): { valid: boolean; reason?: string } {
  let origin: string;
  try {
    origin = new URL(remote.entryUrl).origin;
  } catch {
    return { valid: false, reason: 'URL remoteEntry tidak valid.' };
  }

  if (!allowedOrigins.includes(origin)) {
    return { valid: false, reason: `Origin remote '${origin}' tidak ada di allowlist.` };
  }

  if (remote.sharedReactMajor !== hostReactMajor) {
    return {
      valid: false,
      reason: `Versi singleton React tidak cocok (host v${hostReactMajor} vs remote v${remote.sharedReactMajor}).`,
    };
  }

  return { valid: true };
}
