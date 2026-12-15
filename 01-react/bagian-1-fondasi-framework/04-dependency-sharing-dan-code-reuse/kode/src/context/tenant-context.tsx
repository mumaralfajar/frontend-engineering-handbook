// File: src/context/tenant-context.tsx
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';

export interface TenantState {
  readonly tenantSlug: string;
  readonly outletLabel: string;
  readonly quickIncrementCount: number;
}

export type TenantAction =
  | { readonly type: 'SWITCH_TENANT'; readonly tenantSlug: string; readonly outletLabel: string }
  | { readonly type: 'INCREMENT_WALKIN' };

const TenantStateContext = createContext<TenantState | null>(null);
const TenantDispatchContext = createContext<Dispatch<TenantAction> | null>(null);

function tenantReducer(state: TenantState, action: TenantAction): TenantState {
  switch (action.type) {
    case 'SWITCH_TENANT':
      return {
        tenantSlug: action.tenantSlug,
        outletLabel: action.outletLabel,
        quickIncrementCount: 0,
      };
    case 'INCREMENT_WALKIN':
      return {
        ...state,
        quickIncrementCount: state.quickIncrementCount + 1,
      };
  }
}

export function TenantProvider({
  initialSlug = 'salon-melati',
  initialLabel = 'Salon Melati (Jakarta)',
  children,
}: {
  readonly initialSlug?: string | undefined;
  readonly initialLabel?: string | undefined;
  readonly children: ReactNode;
}) {
  const [state, dispatch] = useReducer(tenantReducer, {
    tenantSlug: initialSlug,
    outletLabel: initialLabel,
    quickIncrementCount: 0,
  });

  return (
    <TenantStateContext value={state}>
      <TenantDispatchContext value={dispatch}>{children}</TenantDispatchContext>
    </TenantStateContext>
  );
}

export function useTenantState(): TenantState {
  const ctx = useContext(TenantStateContext);
  if (ctx === null) {
    throw new Error('useTenantState wajib dipanggil di dalam <TenantProvider>.');
  }
  return ctx;
}

export function useTenantDispatch(): Dispatch<TenantAction> {
  const ctx = useContext(TenantDispatchContext);
  if (ctx === null) {
    throw new Error('useTenantDispatch wajib dipanggil di dalam <TenantProvider>.');
  }
  return ctx;
}
