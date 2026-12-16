// File: test/template-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditModernTemplateSyntax } from '../src/template-audit';

describe('Latihan 4 — Audit Sintaks Control Flow Modern', () => {
  it('menolak *ngIf/*ngFor dan meloloskan @if/@for', () => {
    expect(auditModernTemplateSyntax('<div *ngIf="ok"></div>')).toBe(false);
    expect(auditModernTemplateSyntax('@if (ok()) { <div></div> }')).toBe(true);
  });
});
