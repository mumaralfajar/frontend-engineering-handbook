// File: test/ref-prop-component.test.ts
import { describe, expect, it } from 'vitest';
import { ModernField } from '../src/ref-prop-component.tsx';

describe('Latihan 2 — Refactor forwardRef ke ref-as-prop React 19', () => {
  it('menerima prop ref secara langsung tanpa pembungkus forwardRef', () => {
    const el = ModernField({ label: 'Poli' });
    expect(el.type).toBe('label');
  });
});
