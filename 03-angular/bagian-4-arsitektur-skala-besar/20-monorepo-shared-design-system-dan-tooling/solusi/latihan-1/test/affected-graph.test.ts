// File: test/affected-graph.test.ts
import { describe, expect, it } from 'vitest';
import { computeAffectedProjects } from '../src/affected-graph.js';

describe('Latihan 1 · Nx Affected Graph', () => {
  it('menghitung proyek terdampak secara transitif tanpa menyentuh app independen', () => {
    const affected = computeAffectedProjects(
      {
        'ui-tokens': [],
        'ui-components': ['ui-tokens'],
        'portal-teller': ['ui-components'],
        'portal-treasury': ['shared-auth'],
        'shared-auth': [],
      },
      'ui-tokens'
    );
    expect(affected).toEqual(['portal-teller', 'ui-components', 'ui-tokens']);
  });
});
