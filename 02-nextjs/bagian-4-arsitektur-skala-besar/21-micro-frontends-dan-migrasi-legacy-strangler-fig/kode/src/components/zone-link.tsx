// File: src/components/zone-link.tsx
import Link from 'next/link';
import type { ReactNode } from 'react';
import { classifyZoneNavigation } from '../lib/multi-zones';

export function ZoneLink({
  currentPath,
  href,
  children,
}: {
  currentPath: string;
  href: string;
  children: ReactNode;
}) {
  const navMode = classifyZoneNavigation(currentPath, href);
  if (navMode === 'hard-anchor') {
    return (
      <a href={href} data-nav-mode="hard-anchor">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} data-nav-mode="soft-link">
      {children}
    </Link>
  );
}
