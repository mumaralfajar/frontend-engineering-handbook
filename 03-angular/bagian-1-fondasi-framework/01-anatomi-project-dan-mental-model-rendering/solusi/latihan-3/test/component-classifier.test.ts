// File: test/component-classifier.test.ts
import { describe, expect, it } from 'vitest';
import { classifyComponentSource } from '../src/component-classifier';

describe('Latihan 3 — Detektor Legacy NgModule vs Standalone', () => {
  it('membedakan NgModule klasik dari komponen Standalone', () => {
    expect(classifyComponentSource('@NgModule({ declarations: [] })')).toBe('legacy-ngmodule');
    expect(classifyComponentSource('@Component({ selector: "fc-card" })')).toBe('standalone');
  });
});
