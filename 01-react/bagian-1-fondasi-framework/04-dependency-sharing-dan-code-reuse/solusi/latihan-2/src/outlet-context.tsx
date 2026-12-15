// File: src/outlet-context.tsx
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';

export interface OutletState {
  readonly activeStaffCount: number;
}

export type OutletAction = { readonly type: 'ADD_STAFF' } | { readonly type: 'REMOVE_STAFF' };

const OutletStateContext = createContext<OutletState | null>(null);
const OutletDispatchContext = createContext<Dispatch<OutletAction> | null>(null);

function reducer(state: OutletState, action: OutletAction): OutletState {
  switch (action.type) {
    case 'ADD_STAFF':
      return { activeStaffCount: state.activeStaffCount + 1 };
    case 'REMOVE_STAFF':
      return { activeStaffCount: Math.max(0, state.activeStaffCount - 1) };
  }
}

export function OutletProvider({
  initialStaff = 2,
  children,
}: {
  readonly initialStaff?: number | undefined;
  readonly children: ReactNode;
}) {
  const [state, dispatch] = useReducer(reducer, { activeStaffCount: initialStaff });

  return (
    <OutletStateContext value={state}>
      <OutletDispatchContext value={dispatch}>{children}</OutletDispatchContext>
    </OutletStateContext>
  );
}

export function useOutletState(): OutletState {
  const ctx = useContext(OutletStateContext);
  if (ctx === null) throw new Error('useOutletState wajib berada di dalam OutletProvider.');
  return ctx;
}

export function useOutletDispatch(): Dispatch<OutletAction> {
  const ctx = useContext(OutletDispatchContext);
  if (ctx === null) throw new Error('useOutletDispatch wajib berada di dalam OutletProvider.');
  return ctx;
}
