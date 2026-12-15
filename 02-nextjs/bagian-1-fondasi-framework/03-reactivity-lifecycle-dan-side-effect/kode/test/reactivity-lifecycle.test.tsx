// File: test/reactivity-lifecycle.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '../src/app/page';
import { UrlCategoryFilter } from '../src/components/url-category-filter';
import { schedulePostResponseAudit } from '../src/server/post-response';

afterEach(() => {
  cleanup();
});

describe('Modul 03 Next.js — Reactivity, Lifecycle & Side Effect', () => {
  it('membaca searchParams secara langsung di Server Component tanpa useEffect fetch', async () => {
    const jsx = await HomePage({ searchParams: Promise.resolve({ category: 'kopi' }) });
    render(jsx);

    const listText = screen.getByTestId('filtered-catalog').textContent ?? '';
    expect(listText).toContain('Kopi Gayo');
    expect(listText).not.toContain('Tenun Sikka');
  });

  it('menjadwalkan audit pasca-response ala after() tanpa memblokir TTFB', () => {
    const sink = vi.fn();
    const deferred: Array<() => void> = [];
    schedulePostResponseAudit((fn) => deferred.push(() => void fn()), { category: 'kopi', resultCount: 1 }, sink);

    expect(sink).not.toHaveBeenCalled();
    deferred.forEach((fn) => fn());
    expect(sink).toHaveBeenCalledWith({ category: 'kopi', resultCount: 1 });
  });

  it('memperbarui pilihan kategori di daun Client Component', async () => {
    const onApply = vi.fn();
    const user = userEvent.setup();
    render(<UrlCategoryFilter initialCategory="semua" onApplyCategory={onApply} />);

    await user.click(screen.getByRole('button', { name: 'kriya' }));
    expect(onApply).toHaveBeenCalledWith('kriya');
  });
});
