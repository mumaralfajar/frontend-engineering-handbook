// File: src/drawer-ui-store.ts
import { create } from 'zustand';

interface DrawerUiState {
  drawerOpen: boolean;
  unreadBadgeCount: number;
  toggleDrawer: () => void;
  setUnreadCount: (count: number) => void;
}

export const useDrawerUiStore = create<DrawerUiState>()((set) => ({
  drawerOpen: false,
  unreadBadgeCount: 0,
  toggleDrawer: () => set((s) => ({ drawerOpen: !s.drawerOpen })),
  setUnreadCount: (count) => set({ unreadBadgeCount: count }),
}));
