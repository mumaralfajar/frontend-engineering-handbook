// File: test/outlet-context.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { OutletProvider, useOutletDispatch, useOutletState } from '../src/outlet-context.tsx';

afterEach(() => {
  cleanup();
});

test('OutletProvider memisahkan state dan dispatch memakai React 19 <Context value>', async () => {
  const user = userEvent.setup();
  let buttonRenders = 0;

  function StaffButtons() {
    buttonRenders += 1;
    const dispatch = useOutletDispatch();
    return (
      <button type="button" onClick={() => dispatch({ type: 'ADD_STAFF' })}>
        Tambah Staf
      </button>
    );
  }

  function StaffCount() {
    const { activeStaffCount } = useOutletState();
    return <span data-testid="staff-count">{activeStaffCount}</span>;
  }

  render(
    <OutletProvider initialStaff={2}>
      <StaffButtons />
      <StaffCount />
    </OutletProvider>,
  );

  expect(buttonRenders).toBe(1);
  await user.click(screen.getByRole('button', { name: 'Tambah Staf' }));
  expect(screen.getByTestId('staff-count').textContent).toBe('3');
  expect(buttonRenders).toBe(1);
});
