// File: src/stores/ui-prefs-store.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiPrefsState {
  compactDensity: boolean;
  selectedSlotId: string;
  toggleCompactDensity: () => void;
  setSelectedSlotId: (slotId: string) => void;
  resetForTenant: () => void;
}

export const useUiPrefsStore = create<UiPrefsState>()(
  persist(
    (set) => ({
      compactDensity: false,
      selectedSlotId: '09:00',
      toggleCompactDensity: () => set((s) => ({ compactDensity: !s.compactDensity })),
      setSelectedSlotId: (slotId) => set({ selectedSlotId: slotId }),
      resetForTenant: () => set({ selectedSlotId: '09:00' }),
    }),
    {
      name: 'antrerapi-capstone-ui-v1',
      partialize: (state) => ({ compactDensity: state.compactDensity }),
    },
  ),
);
