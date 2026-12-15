// File: test/memoized-row-list.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoizedRowList } from '../src/memoized-row-list.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 3 · MemoizedRowList', () => {
  it('tidak me-render ulang RowList saat input Catatan berubah', async () => {
    const user = userEvent.setup();
    let renders = 0;

    render(<MemoizedRowList onChildRender={() => { renders += 1; }} />);
    expect(renders).toBe(1);

    await user.type(screen.getByLabelText('Catatan'), 'abc');
    expect(renders).toBe(1);
  });
});
