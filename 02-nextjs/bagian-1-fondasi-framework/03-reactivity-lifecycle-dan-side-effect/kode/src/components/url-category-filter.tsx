// File: src/components/url-category-filter.tsx
'use client';

import { useState } from 'react';

export function UrlCategoryFilter({
  initialCategory,
  onApplyCategory,
}: {
  initialCategory: string;
  onApplyCategory?: (cat: string) => void;
}) {
  const [selected, setSelected] = useState<string>(initialCategory);

  function handleSelect(cat: string) {
    setSelected(cat);
    onApplyCategory?.(cat);
  }

  return (
    <div role="group" aria-label="Filter kategori katalog">
      {(['semua', 'kopi', 'kriya'] as const).map((cat) => (
        <button
          key={cat}
          type="button"
          aria-pressed={selected === cat}
          onClick={() => handleSelect(cat)}
        >
          {cat}
        </button>
      ))}
    </div>
  );
}
