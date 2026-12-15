// File: src/context/tenant-context.tsx
import { createContext, type ReactNode, use, useMemo, useState } from 'react';
import { TENANTS, type TenantInfo, type TenantRole, type TenantSlug } from '../domain/antrerapi-data.ts';

interface TenantState {
  tenantSlug: TenantSlug;
  tenant: TenantInfo;
  role: TenantRole;
}

interface TenantActions {
  setTenantSlug: (slug: TenantSlug) => void;
  setRole: (role: TenantRole) => void;
}

const TenantStateContext = createContext<TenantState | null>(null);
const TenantActionsContext = createContext<TenantActions | null>(null);

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenantSlug, setTenantSlug] = useState<TenantSlug>('salon-melati.antrerapi.test');
  const [role, setRole] = useState<TenantRole>('STAFF');

  const state = useMemo<TenantState>(
    () => ({
      tenantSlug,
      tenant: TENANTS[tenantSlug],
      role,
    }),
    [tenantSlug, role],
  );

  const actions = useMemo<TenantActions>(
    () => ({
      setTenantSlug,
      setRole,
    }),
    [],
  );

  return (
    <TenantStateContext value={state}>
      <TenantActionsContext value={actions}>{children}</TenantActionsContext>
    </TenantStateContext>
  );
}

export function useTenantState(): TenantState {
  const ctx = use(TenantStateContext);
  if (!ctx) {
    throw new Error('useTenantState harus dipakai di dalam TenantProvider.');
  }
  return ctx;
}

export function useTenantActions(): TenantActions {
  const ctx = use(TenantActionsContext);
  if (!ctx) {
    throw new Error('useTenantActions harus dipakai di dalam TenantProvider.');
  }
  return ctx;
}
