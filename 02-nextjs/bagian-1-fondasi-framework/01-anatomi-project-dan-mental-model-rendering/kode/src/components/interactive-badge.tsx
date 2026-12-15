// File: src/components/interactive-badge.tsx
'use client';

import { useState } from 'react';

export function InteractiveBadge({ initialLikes }: { initialLikes: number }) {
  const [likes, setLikes] = useState<number>(initialLikes);

  return (
    <button
      type="button"
      onClick={() => setLikes((prev) => prev + 1)}
      data-testid="like-button"
    >
      Kurasi Favorit ({likes})
    </button>
  );
}
