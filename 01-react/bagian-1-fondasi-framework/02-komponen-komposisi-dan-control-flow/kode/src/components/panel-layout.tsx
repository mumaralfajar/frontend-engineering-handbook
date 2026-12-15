// File: src/components/panel-layout.tsx
import type { ReactNode } from 'react';

export interface PanelLayoutProps {
  readonly title: string;
  readonly pendingCount: number;
  readonly actions?: ReactNode | undefined;
  readonly emptyState: ReactNode;
  readonly isEmpty: boolean;
  readonly children: ReactNode;
}

export function PanelLayout({
  title,
  pendingCount,
  actions,
  emptyState,
  isEmpty,
  children,
}: PanelLayoutProps) {
  return (
    <section className="panel" aria-label={title}>
      <header className="panel-header">
        <div>
          <h1>{title}</h1>
          {pendingCount > 0 ? (
            <span data-testid="pending-badge">{pendingCount} antrean menunggu</span>
          ) : null}
        </div>
        {actions !== undefined ? <div>{actions}</div> : null}
      </header>
      {isEmpty ? emptyState : children}
    </section>
  );
}
