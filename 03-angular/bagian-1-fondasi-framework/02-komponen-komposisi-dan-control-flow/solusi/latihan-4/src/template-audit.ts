// File: src/template-audit.ts

export function auditModernTemplateSyntax(template: string): boolean {
  return !/\*(?:ngIf|ngFor)\b/.test(template);
}
