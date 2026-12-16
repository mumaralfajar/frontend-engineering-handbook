// File: test/legacy-lifecycle.test.ts
import { describe, expect, it } from 'vitest';
import { hasLegacyLifecycleHook } from '../src/legacy-lifecycle';

describe('Latihan 4 — Detektor Lifecycle Lama', () => {
  it('mendeteksi ngOnChanges dan markForCheck', () => {
    expect(hasLegacyLifecycleHook('ngOnChanges() {}')).toBe(true);
    expect(hasLegacyLifecycleHook('this.cdr.markForCheck();')).toBe(true);
    expect(hasLegacyLifecycleHook('readonly x = computed(() => 1);')).toBe(false);
  });
});
