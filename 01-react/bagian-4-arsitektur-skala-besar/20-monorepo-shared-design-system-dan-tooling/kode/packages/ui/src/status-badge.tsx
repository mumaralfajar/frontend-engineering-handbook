// File: packages/ui/src/status-badge.tsx
import type { BookingContract } from '@antrerapi/contracts';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const badgeVariants = cva('inline-block rounded px-2 py-0.5 text-xs font-semibold', {
  variants: {
    status: {
      MENUNGGU: 'bg-amber-100 text-amber-900',
      CHECKIN: 'bg-emerald-100 text-emerald-900',
    },
  },
  defaultVariants: {
    status: 'MENUNGGU',
  },
});

export interface StatusBadgeProps {
  status: BookingContract['status'];
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return <span className={twMerge(clsx(badgeVariants({ status }), className))}>{status}</span>;
}
