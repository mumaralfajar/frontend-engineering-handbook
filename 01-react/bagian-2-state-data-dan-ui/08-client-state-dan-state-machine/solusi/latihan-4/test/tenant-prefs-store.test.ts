// File: test/tenant-prefs-store.test.ts
import { afterEach, describe, expect, it } from 'vitest';
import { useTenantPrefsStore } from '../src/tenant-prefs-store.ts';

afterEach(() => {
  localStorage.clear();
  useTenantPrefsStore.setState({
    tenantSlug: 'salon-melati.antrerapi.test',
    staffFilter: 'SEMUA',
    compactMode: false,
  });
});

describe('Latihan 4 · useTenantPrefsStore', () => {
  it('menyimpan preferensi ke localStorage dan mereset staffFilter saat switchTenant', () => {
    useTenantPrefsStore.getState().setStaffFilter('Rani');
    useTenantPrefsStore.getState().toggleCompactMode();
    useTenantPrefsStore.getState().switchTenant('klinik-sehat.antrerapi.test');

    expect(useTenantPrefsStore.getState().staffFilter).toBe('SEMUA');
    const saved = localStorage.getItem('antrerapi-tenant-prefs');
    expect(saved).toContain('klinik-sehat.antrerapi.test');
    expect(saved).toContain('"compactMode":true');
    expect(saved).not.toContain('staffFilter');
  });
});
