// File: test/streaming-suspense.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ReviewsStream } from '../src/components/reviews-stream';
import { fetchHomeOverviewParallel } from '../src/lib/parallel-fetch';

afterEach(() => {
  cleanup();
});

describe('Modul 07 Next.js — Streaming SSR, Parallel Fetch & React use()', () => {
  it('mengeksekusi fetch produk dan editorial secara paralel dengan Promise.all', async () => {
    const res = await fetchHomeOverviewParallel(
      async () => ['Kopi Gayo'],
      async () => 'Kurasi Terbaik',
    );
    expect(res).toEqual({
      products: ['Kopi Gayo'],
      editorialHeadline: 'Kurasi Terbaik',
    });
  });

  it('membuka Promise dari Server di Client Component menggunakan React 19 use() di dalam Suspense', async () => {
    const reviewsPromise = Promise.resolve([
      { id: 'R1', author: 'Budi', comment: 'Pengiriman cepat.' },
    ]);

    await act(async () => {
      render(
        <Suspense fallback={<p>Loading...</p>}>
          <ReviewsStream reviewsPromise={reviewsPromise} />
        </Suspense>,
      );
    });

    expect(screen.getByTestId('streamed-reviews').textContent).toContain('Pengiriman cepat.');
  });
});
