// File: test/enzyme-audit.test.ts
import { describe, expect, it } from 'vitest';
import { detectEnzymeUsage } from '../src/enzyme-audit.ts';

describe('Latihan 4 — Deteksi Tes Enzyme Legacy', () => {
  it('mengidentifikasi berkas tes yang masih mengimpor enzyme shallow/mount', () => {
    expect(detectEnzymeUsage("import { shallow } from 'enzyme'; shallow(<Btn />);")).toBe(true);
    expect(detectEnzymeUsage("import { render } from '@testing-library/react';")).toBe(false);
  });
});
