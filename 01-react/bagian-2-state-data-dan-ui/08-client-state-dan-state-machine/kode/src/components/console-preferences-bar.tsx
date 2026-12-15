// File: src/components/console-preferences-bar.tsx
import { useShallow } from 'zustand/react/shallow';
import { type TenantSlug, useConsoleUiStore } from '../stores/console-ui-store.ts';

export function ConsolePreferencesBar({
  onRenderCount,
}: {
  onRenderCount?: () => void;
}) {
  onRenderCount?.();

  const { activeTenantSlug, compactDensity, switchTenant, toggleCompactDensity } =
    useConsoleUiStore(
      useShallow((state) => ({
        activeTenantSlug: state.activeTenantSlug,
        compactDensity: state.compactDensity,
        switchTenant: state.switchTenant,
        toggleCompactDensity: state.toggleCompactDensity,
      })),
    );

  return (
    <section className="panel" aria-labelledby="prefs-heading">
      <h2 id="prefs-heading">Preferensi konsol (Zustand 5 + useShallow + persist)</h2>
      <div className="toolbar">
        <label htmlFor="m08-tenant">Tenant aktif:</label>
        <select
          id="m08-tenant"
          value={activeTenantSlug}
          onChange={(e) => switchTenant(e.target.value as TenantSlug)}
        >
          <option value="salon-melati.antrerapi.test">salon-melati.antrerapi.test</option>
          <option value="klinik-sehat.antrerapi.test">klinik-sehat.antrerapi.test</option>
        </select>

        <button type="button" className="secondary" onClick={toggleCompactDensity}>
          Mode tampilan: {compactDensity ? 'Padat' : 'Reguler'}
        </button>
      </div>
    </section>
  );
}
