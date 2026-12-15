// File: src/app/page.tsx
import { Suspense } from 'react';
import { ReviewsStream, type ProductReview } from '../components/reviews-stream';
import { fetchHomeOverviewParallel } from '../lib/parallel-fetch';

async function loadReviews(): Promise<readonly ProductReview[]> {
  return [{ id: 'REV-1', author: 'Siti', comment: 'Aroma Kopi Gayo sangat kuat!' }];
}

export default async function HomePage() {
  const overview = await fetchHomeOverviewParallel(
    async () => ['Kopi Arabika Gayo', 'Tenun Ikat Sikka'],
    async () => 'Kurasi Nusantara Edisi Desember',
  );
  const reviewsPromise = loadReviews();

  return (
    <main>
      <h1>NusaMarket · {overview.editorialHeadline}</h1>
      <ul data-testid="overview-products">
        {overview.products.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>

      <Suspense fallback={<p>Memuat ulasan pelanggan...</p>}>
        <ReviewsStream reviewsPromise={reviewsPromise} />
      </Suspense>
    </main>
  );
}
