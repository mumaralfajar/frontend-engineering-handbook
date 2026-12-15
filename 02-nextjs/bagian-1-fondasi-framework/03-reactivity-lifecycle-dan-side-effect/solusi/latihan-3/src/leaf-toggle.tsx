// File: src/leaf-toggle.tsx
'use client';

import { useState } from 'react';

export function QuickViewToggle() {
  const [expanded, setExpanded] = useState(false);
  return (
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
      {expanded ? 'Sembunyikan Detail' : 'Lihat Detail'}
    </button>
  );
}
