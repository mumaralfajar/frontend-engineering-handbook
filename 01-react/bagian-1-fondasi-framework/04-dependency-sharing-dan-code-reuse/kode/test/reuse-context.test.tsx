// File: test/reuse-context.test.tsx
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { TenantProvider, useTenantDispatch, useTenantState } from '../src/context/tenant-context.tsx';
import { useBookingFilter, type BookingRecord } from '../src/hooks/use-booking-filter.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 04 React · Custom Hooks, Split Context React 19 & Compound Components', () => {
  it('menguji logika useBookingFilter terisolasi memakai renderHook', () => {
    const records: readonly BookingRecord[] = [
      { bookingId: '1', customerName: 'Siti', tenantSlug: 'a', status: 'waiting' },
      { bookingId: '2', customerName: 'Budi', tenantSlug: 'a', status: 'checked-in' },
    ];
    const { result } = renderHook(() => useBookingFilter(records));
    expect(result.current.filtered).toHaveLength(2);

    act(() => {
      result.current.setStatusFilter('waiting');
    });
    expect(result.current.filtered.map((r) => r.customerName)).toEqual(['Siti']);

    act(() => {
      result.current.resetFilters();
    });
    expect(result.current.filtered).toHaveLength(2);
  });

  it('pemisahan TenantStateContext & TenantDispatchContext mencegah re-render pada tombol dispatch-only', async () => {
    const user = userEvent.setup();
    let dispatchButtonRenderCount = 0;

    function DispatchOnlyProbe() {
      dispatchButtonRenderCount += 1;
      const dispatch = useTenantDispatch();
      return (
        <button type="button" onClick={() => dispatch({ type: 'INCREMENT_WALKIN' })}>
          Tambah Probe
        </button>
      );
    }

    function StateDisplayProbe() {
      const state = useTenantState();
      return <span data-testid="probe-count">{state.quickIncrementCount}</span>;
    }

    render(
      <TenantProvider>
        <DispatchOnlyProbe />
        <StateDisplayProbe />
      </TenantProvider>,
    );

    expect(dispatchButtonRenderCount).toBe(1);
    await user.click(screen.getByRole('button', { name: 'Tambah Probe' }));
    expect(screen.getByTestId('probe-count').textContent).toBe('1');
    expect(dispatchButtonRenderCount).toBe(1);
  });

  it('Compound Components BookingTabs berganti panel & melempar error di luar Provider', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: 'Ringkasan Cabang' }));
    expect(screen.getByTestId('summary-panel').textContent).toContain('Total booking cabang aktif: 2');

    function OrphanConsumer() {
      useTenantState();
      return null;
    }
    expect(() => render(<OrphanConsumer />)).toThrow(/TenantProvider/);
  });
});
