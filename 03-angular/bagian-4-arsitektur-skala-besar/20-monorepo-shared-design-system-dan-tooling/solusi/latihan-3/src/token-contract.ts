// File: src/token-contract.ts
const REQUIRED_TOKENS = [
  'colorPrimary',
  'colorSuccess',
  'colorWarning',
  'colorDanger',
] as const;

export function validateSharedDesignTokens(
  tokens: Record<string, string>
): boolean {
  return REQUIRED_TOKENS.every(
    (key) => typeof tokens[key] === 'string' && /^#[0-9a-fA-F]{6}$/.test(tokens[key]!)
  );
}
