// File: src/pom-policy.ts
export function isAccessiblePlaywrightCall(snippet: string): boolean {
  if (snippet.includes('waitForTimeout')) return false;
  return (
    snippet.includes('getByRole(') ||
    snippet.includes('getByLabel(') ||
    snippet.includes('getByText(')
  );
}
