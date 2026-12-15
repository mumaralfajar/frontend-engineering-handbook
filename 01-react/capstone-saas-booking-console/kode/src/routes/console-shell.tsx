// File: src/routes/console-shell.tsx
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useTenantActions, useTenantState } from '../context/tenant-context.tsx';
import {
  clearBookingDetailCache,
  TENANTS,
  type TenantRole,
  type TenantSlug,
} from '../domain/antrerapi-data.ts';

export function ConsoleShell() {
  const { tenantSlug, tenant, role } = useTenantState();
  const { setTenantSlug, setRole } = useTenantActions();
  const navigate = useNavigate();

  function handleSwitchTenant(nextSlug: TenantSlug) {
    // BR-01: Bersihkan cache dan reset parameter URL saat berpindah tenant.
    clearBookingDetailCache();
    setTenantSlug(nextSlug);
    void navigate({ pathname: '/', search: '' }, { replace: true });
  }

  return (
    <div className="console-shell">
      <header className="topbar">
        <div>
          <strong>AntreRapi Console</strong> · <span>{tenant.name}</span> ({tenant.timeZone})
        </div>

        <nav className="nav-links" aria-label="Navigasi utama">
          <NavLink to="/" end>
            Antrean
          </NavLink>
          <NavLink to="/booking-baru">Buat Booking</NavLink>
          <NavLink to="/cari-slot">Cari Slot</NavLink>
        </nav>

        <div className="toolbar" style={{ marginBottom: 0 }}>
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

      <main>
        <Outlet />
      </main>
    </div>
  );
}
