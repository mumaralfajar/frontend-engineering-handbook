// File: src/tenant-prefs-store.ts
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface TenantPrefsState {
  tenantSlug: string;
  staffFilter: string;
  compactMode: boolean;
  setStaffFilter: (staff: string) => void;
  toggleCompactMode: () => void;
  switchTenant: (slug: string) => void;
}

export const useTenantPrefsStore = create<TenantPrefsState>()(
  persist(
    (set) => ({
      tenantSlug: 'salon-melati.antrerapi.test',
      staffFilter: 'SEMUA',
      compactMode: false,
      setStaffFilter: (staff) => set({ staffFilter: staff }),
      toggleCompactMode: () => set((s) => ({ compactMode: !s.compactMode })),
      switchTenant: (slug) => set({ tenantSlug: slug, staffFilter: 'SEMUA' }),
    }),
    {
      name: 'antrerapi-tenant-prefs',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        tenantSlug: state.tenantSlug,
        compactMode: state.compactMode,
      }),
    },
  ),
);
