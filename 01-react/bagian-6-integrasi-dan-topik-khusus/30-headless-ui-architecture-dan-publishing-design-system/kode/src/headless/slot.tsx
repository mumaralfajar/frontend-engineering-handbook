// File: src/headless/slot.tsx
import { cloneElement, isValidElement, type HTMLAttributes, type ReactNode } from 'react';

export function Slot({
  children,
  ...slotProps
}: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  if (!isValidElement<Record<string, unknown>>(children)) {
    throw new Error('Slot (asChild) wajib menerima tepat satu elemen React yang valid.');
  }

  const childProps = children.props;
  const mergedClassName = [slotProps.className, childProps.className]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join(' ');

  const mergedProps: Record<string, unknown> = {
    ...slotProps,
    ...childProps,
  };

  if (mergedClassName) {
    mergedProps.className = mergedClassName;
  }

  if (typeof slotProps.onClick === 'function' || typeof childProps.onClick === 'function') {
    mergedProps.onClick = (event: unknown) => {
      if (typeof childProps.onClick === 'function') {
        (childProps.onClick as (e: unknown) => void)(event);
      }
      if (typeof slotProps.onClick === 'function') {
        (slotProps.onClick as (e: unknown) => void)(event);
      }
    };
  }

  return cloneElement(children, mergedProps);
}
