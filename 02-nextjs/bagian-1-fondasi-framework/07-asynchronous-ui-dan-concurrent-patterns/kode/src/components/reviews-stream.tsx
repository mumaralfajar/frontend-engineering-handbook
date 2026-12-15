// File: src/components/reviews-stream.tsx
'use client';

import { use } from 'react';

export interface ProductReview {
  readonly id: string;
  readonly author: string;
  readonly comment: string;
}

export function ReviewsStream({
  reviewsPromise,
}: {
  reviewsPromise: Promise<readonly ProductReview[]>;
}) {
  const reviews = use(reviewsPromise);

  return (
    <ul data-testid="streamed-reviews">
      {reviews.map((r) => (
        <li key={r.id}>
          <strong>{r.author}:</strong> {r.comment}
        </li>
      ))}
    </ul>
  );
}
