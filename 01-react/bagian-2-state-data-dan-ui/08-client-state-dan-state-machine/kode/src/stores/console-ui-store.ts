// File: src/stores/console-ui-store.ts
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export interface ConsoleUiState {
  activeTenantSlug: TenantSlug;
  drawerOpen: boolean;
  compactDensity: boolean;
  selectedStaffFilter: string;
  switchTenant: (slug: TenantSlug) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleCompactDensity: () => void;
  setStaffFilter: (staff: string) => void;
  resetAll: () => void;
}

const DEFAULT_SLICE = {
  activeTenantSlug: 'salon-melati.antrerapi.test' as TenantSlug,
  drawerOpen: false,
  compactDensity: false,
  selectedStaffFilter: 'SEMUA',
};

export const useConsoleUiStore = create<ConsoleUiState>()(
  persist(
    (set) => ({
      ...DEFAULT_SLICE,
      switchTenant: (slug) =>
        set({
          activeTenantSlug: slug,
          drawerOpen: false,
          selectedStaffFilter: 'SEMUA',
        }),
      setDrawerOpen: (open) => set({ drawerOpen: open }),
      toggleCompactDensity: () =>
        set((state) => ({ compactDensity: !state.compactDensity })),
      setStaffFilter: (staff) => set({ selectedStaffFilter: staff }),
      resetAll: () => set(DEFAULT_SLICE),
    }),
    {
      name: 'antrerapi-console-ui-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activeTenantSlug: state.activeTenantSlug,
        compactDensity: state.compactDensity,
      }),
    },
  ),
);
