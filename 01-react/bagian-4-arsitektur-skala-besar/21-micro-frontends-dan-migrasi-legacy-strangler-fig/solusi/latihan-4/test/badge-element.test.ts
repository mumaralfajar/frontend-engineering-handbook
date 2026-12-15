// File: test/badge-element.test.ts
import { describe, expect, it } from 'vitest';
import { registerAntreRapiBadgeElement } from '../src/badge-element.ts';

describe('Latihan 4 · registerAntreRapiBadgeElement', () => {
  it('mendaftarkan Custom Element dan memancarkan CustomEvent saat diklik', () => {
    registerAntreRapiBadgeElement();
    const el = document.createElement('antrerapi-badge');
    el.setAttribute('code', 'AR-501');
    document.body.appendChild(el);

    let selected = '';
    el.addEventListener('badge:select', (e) => {
      selected = (e as CustomEvent<{ code: string }>).detail.code;
    });
    el.querySelector('button')?.click();
    expect(selected).toBe('AR-501');
    el.remove();
  });
});
