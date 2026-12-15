// File: src/client-counter.tsx
'use client';

import { useState } from 'react';

export function WishlistCounter({ initial }: { initial: number }) {
  const [count, setCount] = useState(initial);
  return (
    <button type="button" onClick={() => setCount((c) => c + 1)}>
      Wishlist ({count})
    </button>
  );
}
