// File: src/data-card.tsx
import type { ReactNode } from 'react';

export interface DataCardProps {
  readonly title: string;
  readonly toolbar?: ReactNode;
  readonly emptyFallback: ReactNode;
  readonly isEmpty: boolean;
  readonly children: ReactNode;
}

export function DataCard({
  title,
  toolbar,
  emptyFallback,
  isEmpty,
  children,
}: DataCardProps) {
  return (
    <section aria-label={title}>
      <header>
        <h2>{title}</h2>
        {toolbar !== undefined ? <div data-testid="card-toolbar">{toolbar}</div> : null}
      </header>
      <div>{isEmpty ? emptyFallback : children}</div>
    </section>
  );
}
