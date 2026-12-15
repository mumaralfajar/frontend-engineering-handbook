// File: src/drawer-panel.tsx
import { useShallow } from 'zustand/react/shallow';
import { useDrawerUiStore } from './drawer-ui-store.ts';

export function DrawerPanel({ onRender }: { onRender: () => void }) {
  onRender();
  const { drawerOpen, toggleDrawer } = useDrawerUiStore(
    useShallow((s) => ({ drawerOpen: s.drawerOpen, toggleDrawer: s.toggleDrawer })),
  );

  return (
    <div>
      <button type="button" onClick={toggleDrawer}>
        {drawerOpen ? 'Tutup' : 'Buka'}
      </button>
    </div>
  );
}
