// File: test/inject-context-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditInjectUsage } from '../src/inject-context-audit';

describe('Latihan 4 — Validator Konteks inject()', () => {
  it('menolak inject() di dalam setTimeout atau subscribe', () => {
    expect(auditInjectUsage('setTimeout(() => inject(Service), 10)')).toBe(false);
    expect(auditInjectUsage('private readonly svc = inject(Service);')).toBe(true);
  });
});
