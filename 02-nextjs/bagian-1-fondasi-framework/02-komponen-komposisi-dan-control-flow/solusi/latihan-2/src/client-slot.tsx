// File: src/client-slot.tsx
'use client';

import type { ReactNode } from 'react';

export function ClientPanel({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2>{heading}</h2>
      <div>{children}</div>
    </section>
  );
}
