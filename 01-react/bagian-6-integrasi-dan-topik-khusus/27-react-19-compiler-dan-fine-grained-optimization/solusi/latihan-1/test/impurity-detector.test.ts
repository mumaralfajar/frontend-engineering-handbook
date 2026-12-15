// File: test/impurity-detector.test.ts
import { describe, expect, it } from 'vitest';
import { detectRenderImpurities } from '../src/impurity-detector.ts';

describe('Latihan 1 — Detektor Ketidakmurnian Render', () => {
  it('mendeteksi mutasi prop dan Date.now() saat render', () => {
    const issues = detectRenderImpurities('function X(props){ props.list.sort(); return Date.now(); }');
    expect(issues).toEqual(['IMPURE_CALL', 'PROP_MUTATION']);
  });
});
