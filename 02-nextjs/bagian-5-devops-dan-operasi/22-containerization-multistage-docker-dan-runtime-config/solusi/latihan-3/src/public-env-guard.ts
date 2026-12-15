// File: src/public-env-guard.ts

const FORBIDDEN_PUBLIC_PATTERN =
  /^NEXT_PUBLIC_.*(SECRET|TOKEN|KEY|PASSWORD|PRIVATE)/i;

export function assertNoSensitivePublicVars(
  env: Record<string, string | undefined>
): void {
  const violations = Object.keys(env).filter((key) =>
    FORBIDDEN_PUBLIC_PATTERN.test(key)
  );
  if (violations.length > 0) {
    throw new Error(
      `Terdeteksi variabel sensitif di NEXT_PUBLIC_*: ${violations.join(', ')}`
    );
  }
}
