// File: src/impurity-detector.ts
export function detectRenderImpurities(componentSource: string): readonly string[] {
  const issues: string[] = [];
  if (/\b(?:Math\.random|Date\.now)\s*\(/.test(componentSource)) {
    issues.push('IMPURE_CALL');
  }
  if (/props\.[a-zA-Z0-9_]+\.(?:push|sort|splice)\s*\(/.test(componentSource)) {
    issues.push('PROP_MUTATION');
  }
  return issues;
}
