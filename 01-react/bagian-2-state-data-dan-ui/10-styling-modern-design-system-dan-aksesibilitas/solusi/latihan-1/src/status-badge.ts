// File: src/status-badge.ts
import { cva, type VariantProps } from 'class-variance-authority';
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const statusBadgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
  {
    variants: {
      tone: {
        waiting: 'bg-amber-100 text-amber-900',
        checkedIn: 'bg-green-100 text-green-900',
        cancelled: 'bg-red-100 text-red-900',
      },
    },
    defaultVariants: {
      tone: 'waiting',
    },
  },
);

export function getStatusBadgeClass(
  opts: VariantProps<typeof statusBadgeVariants>,
  extraClass?: string,
): string {
  return cn(statusBadgeVariants(opts), extraClass);
}
