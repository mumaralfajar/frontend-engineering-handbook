// File: src/as-child-slot.tsx
import { cloneElement, isValidElement, type HTMLAttributes, type ReactNode } from 'react';

export function AsChildSlot({
  children,
  ...slotProps
}: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  if (!isValidElement<Record<string, unknown>>(children)) {
    throw new Error('AsChildSlot membutuhkan satu elemen React valid.');
  }
  const childProps = children.props;
  const className = [slotProps.className, childProps.className]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join(' ');
  return cloneElement(children, { ...slotProps, ...childProps, ...(className ? { className } : {}) });
}
