// File: src/app.tsx
import { CheckinFsmPanel } from './components/checkin-fsm-panel.tsx';
import { ConsolePreferencesBar } from './components/console-preferences-bar.tsx';
import { useConsoleUiStore } from './stores/console-ui-store.ts';

export function App() {
  const drawerOpen = useConsoleUiStore((s) => s.drawerOpen);
  const setDrawerOpen = useConsoleUiStore((s) => s.setDrawerOpen);
  const selectedStaffFilter = useConsoleUiStore((s) => s.selectedStaffFilter);
  const setStaffFilter = useConsoleUiStore((s) => s.setStaffFilter);

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 08 Client State &amp; State Machine</h1>
      </header>

      <main>
        <ConsolePreferencesBar />

        <section className="panel" aria-label="Kontrol drawer dan filter staf">
          <div className="toolbar">
            <button type="button" onClick={() => setDrawerOpen(!drawerOpen)}>
              {drawerOpen ? 'Tutup drawer' : 'Buka drawer'}
            </button>
            <label htmlFor="m08-staff">Filter staf:</label>
            <select
              id="m08-staff"
              value={selectedStaffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
            >
              <option value="SEMUA">SEMUA</option>
              <option value="Rani">Rani</option>
              <option value="Dimas">Dimas</option>
            </select>
          </div>
        </section>

        <CheckinFsmPanel />
      </main>
    </div>
  );
}
