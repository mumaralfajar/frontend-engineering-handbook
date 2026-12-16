// File: src/inject-context-audit.ts

export function auditInjectUsage(source: string): boolean {
  return !/(?:setTimeout|subscribe)\([\s\S]*\binject\s*\(/.test(source);
}
