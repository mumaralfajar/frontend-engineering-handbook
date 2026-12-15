// File: src/badge-tokens.ts
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const statusBadgeVariants = cva('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', {
  variants: {
    status: {
      paid: 'bg-emerald-100 text-emerald-800',
      pending: 'bg-amber-100 text-amber-800',
    },
  },
  defaultVariants: {
    status: 'pending',
  },
});

export function resolveStatusBadgeClass(
  opts: VariantProps<typeof statusBadgeVariants>,
  extraClass?: string,
): string {
  return cn(statusBadgeVariants(opts), extraClass);
}
