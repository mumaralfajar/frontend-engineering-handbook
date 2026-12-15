// File: packages/ui/src/status-badge.tsx
import type { ReactNode } from 'react';

export interface StatusBadgeProps {
  tone?: 'neutral' | 'success' | 'warning';
  children: ReactNode;
}

export function StatusBadge({ tone = 'neutral', children }: StatusBadgeProps) {
  return (
    <span data-tone={tone} className="nm-status-badge">
      {children}
    </span>
  );
}
