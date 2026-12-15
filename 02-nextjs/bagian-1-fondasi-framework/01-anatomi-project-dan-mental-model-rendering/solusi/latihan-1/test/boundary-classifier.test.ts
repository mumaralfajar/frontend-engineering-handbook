// File: test/boundary-classifier.test.ts
import { describe, expect, it } from 'vitest';
import { classifyComponentBoundary } from '../src/boundary-classifier.ts';

describe('Latihan 1 — Klasifikasi Server vs Client Component', () => {
  it('menjadikan Server Component default dan menolak campuran secret + event browser', () => {
    expect(classifyComponentBoundary({ usesSecretEnv: true, usesBrowserEventsOrState: false })).toBe('server');
    expect(classifyComponentBoundary({ usesSecretEnv: false, usesBrowserEventsOrState: true })).toBe('client');
    expect(classifyComponentBoundary({ usesSecretEnv: true, usesBrowserEventsOrState: true })).toBe('invalid');
  });
});
