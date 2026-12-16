// File: src/component-classifier.ts

export function classifyComponentSource(source: string): 'legacy-ngmodule' | 'standalone' {
  if (/@NgModule\b/.test(source) || /standalone:\s*false/.test(source)) {
    return 'legacy-ngmodule';
  }
  return 'standalone';
}
