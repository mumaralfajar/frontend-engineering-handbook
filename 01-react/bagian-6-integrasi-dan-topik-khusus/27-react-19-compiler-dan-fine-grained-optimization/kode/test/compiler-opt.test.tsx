// File: test/compiler-opt.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { auditReactCompilerReadiness } from '../src/compiler/rules-of-react-audit.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 27 — React 19 Compiler & Rules of React Audit', () => {
  it('mendeteksi mutasi prop, Math.random, ref.current saat render, dan conditional hook', () => {
    const dirty = `
      function Bad(props) {
        props.items.push('x');
        const n = Math.random();
        const r = myRef.current;
        if (n > 0) { useState(0); }
        return r;
      }
    `;
    const res = auditReactCompilerReadiness(dirty);
    expect(res.compilable).toBe(false);
    expect(res.findings.map((f) => f.rule)).toEqual([
      'IMPURE_RENDER',
      'MUTATE_PROP_OR_STATE',
      'REF_DURING_RENDER',
      'CONDITIONAL_HOOK',
    ]);
  });

  it('meloloskan komponen murni dan merender QueueSummary tanpa useMemo manual', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('compiler-status').textContent).toContain('SIAP AUTO-MEMOIZE');
    await user.click(screen.getByRole('button', { name: /audit kode impure/i }));
    expect(screen.getByTestId('compiler-status').textContent).toContain('BAILOUT');

    await user.click(screen.getByRole('button', { name: /Budi Santoso/i }));
    expect(screen.getByTestId('selected-item').textContent).toBe('Dipilih: B-2');
  });
});
