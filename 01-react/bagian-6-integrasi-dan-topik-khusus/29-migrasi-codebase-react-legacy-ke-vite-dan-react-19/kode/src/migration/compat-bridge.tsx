// File: src/migration/compat-bridge.tsx
import type { Ref } from 'react';

export function resolveLegacyEnvVar(
  legacyEnv: Readonly<Record<string, string | undefined>>,
  keyWithoutPrefix: string,
): string | undefined {
  return legacyEnv[`ANTRERAPI_${keyWithoutPrefix}`] ?? legacyEnv[`REACT_APP_${keyWithoutPrefix}`];
}

export function LegacyInputBridge({
  label,
  ref,
}: {
  label: string;
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <label>
      <span>{label}</span>
      <input ref={ref} type="text" />
    </label>
  );
}
