// File: src/routes/console-shell.tsx
import { useQueryClient } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { capstoneKeys } from '../api/capstone-query-keys.ts';
import { useTenantActions, useTenantState } from '../context/tenant-context.tsx';
import {
  clearBookingDetailCache,
  TENANTS,
  type TenantRole,
  type TenantSlug,
} from '../domain/antrerapi-data.ts';
import { cn } from '../lib/cn.ts';
import { useUiPrefsStore } from '../stores/ui-prefs-store.ts';

export function ConsoleShell() {
  const queryClient = useQueryClient();
  const { tenantSlug, tenant, role } = useTenantState();
  const { setTenantSlug, setRole } = useTenantActions();
  const navigate = useNavigate();

  const { compactDensity, toggleCompactDensity } = useUiPrefsStore(
    useShallow((s) => ({
      compactDensity: s.compactDensity,
      toggleCompactDensity: s.toggleCompactDensity,
    })),
  );

  function handleSwitchTenant(nextSlug: TenantSlug) {
    // BR-01: Bersihkan cache TanStack Query, cache promise, store UI, dan reset URL saat ganti tenant.
    queryClient.removeQueries({ queryKey: capstoneKeys.tenant(tenantSlug) });
    clearBookingDetailCache();
    useUiPrefsStore.getState().resetForTenant();
    setTenantSlug(nextSlug);
    void navigate({ pathname: '/', search: '' }, { replace: true });
  }

  return (
    <div className={cn('console-shell', compactDensity && 'compact')}>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <header className="topbar">
        <div>
          <h1 className="m-0 text-lg font-bold text-slate-900">AntreRapi Console</h1>
          <p className="m-0 text-sm text-slate-700">
            <span>{tenant.name}</span> ({tenant.timeZone})
          </p>
        </div>

        <nav className="nav-links" aria-label="Navigasi utama">
          <NavLink to="/" end>
            Antrean
          </NavLink>
          <NavLink to="/booking-baru">Buat Booking</NavLink>
          <NavLink to="/cari-slot">Cari Slot</NavLink>
          <NavLink to="/jadwal-live">Jadwal Live</NavLink>
        </nav>

        <div className="toolbar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className="secondary"
            aria-pressed={compactDensity}
            onClick={toggleCompactDensity}
          >
            {compactDensity ? 'Mode rapat' : 'Mode standar'}
          </button>

          <label htmlFor="tenant-select">Tenant:</label>
          <select
            id="tenant-select"
            value={tenantSlug}
            onChange={(e) => handleSwitchTenant(e.target.value as TenantSlug)}
          >
            {Object.values(TENANTS).map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.slug}
              </option>
            ))}
          </select>

          <label htmlFor="role-select">Role:</label>
          <select
            id="role-select"
            value={role}
            onChange={(e) => setRole(e.target.value as TenantRole)}
          >
            <option value="STAFF">STAFF</option>
            <option value="ADMIN">ADMIN</option>
            <option value="OWNER">OWNER</option>
          </select>
        </div>
      </header>

      <main id="main-content">
        <Outlet />
      </main>
    </div>
  );
}
