// File: test/scroll-strategy.test.ts
import { describe, expect, it } from 'vitest';
import { selectCdkScrollStrategy } from '../src/scroll-strategy';

describe('M30 Latihan 4 · Pemilihan CDK ScrollStrategy', () => {
  it('memilih strategi scroll yang tepat untuk modal, dropdown, dan tooltip', () => {
    expect(selectCdkScrollStrategy('modal-dialog')).toBe('block');
    expect(selectCdkScrollStrategy('dropdown-menu')).toBe('close');
    expect(selectCdkScrollStrategy('tooltip')).toBe('reposition');
  });
});
