// File: test/cra-scanner.test.ts
import { describe, expect, it } from 'vitest';
import { findCraBlockers } from '../src/cra-scanner.ts';

describe('Latihan 1 — Pemindai Blocker CRA ke Vite', () => {
  it('menemukan REACT_APP_ dan ReactDOM.render', () => {
    expect(findCraBlockers('const x = process.env.REACT_APP_URL; ReactDOM.render(<A/>, el);')).toEqual([
      'REACT_APP_ENV',
      'LEGACY_REACTDOM_RENDER',
    ]);
  });
});
