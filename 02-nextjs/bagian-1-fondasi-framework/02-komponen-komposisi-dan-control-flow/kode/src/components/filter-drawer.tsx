// File: src/components/filter-drawer.tsx
'use client';

import { useState, type ReactNode } from 'react';

export function FilterDrawer({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(true);

  return (
    <section aria-label={title}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        data-testid="toggle-drawer"
      >
        {open ? `Tutup ${title}` : `Buka ${title}`}
      </button>
      {open ? <div data-testid="drawer-content">{children}</div> : null}
    </section>
  );
}
