// File: test/performance-cwv.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeroBanner } from '../src/components/hero-banner';
import {
  auditClientBoundary,
  isWebVitalsBudgetPassing,
} from '../src/lib/web-vitals-budget';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => {
    const { priority: _p, ...rest } = props;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...(rest as React.ImgHTMLAttributes<HTMLImageElement>)} alt={String(props.alt ?? '')} />;
  },
}));

afterEach(() => {
  cleanup();
});

describe('Modul 12 Next.js — Performa, next/image & Core Web Vitals', () => {
  it('me-render HeroBanner dengan dimensi eksplisit dan sizes akurat untuk nol CLS', () => {
    render(<HeroBanner />);
    const img = screen.getByRole('img', { name: /kopi arabika/i });
    expect(img.getAttribute('width')).toBe('1200');
    expect(img.getAttribute('height')).toBe('630');
    expect(img.getAttribute('sizes')).toBe('(max-width: 768px) 100vw, 1200px');
  });

  it('memvalidasi budget Core Web Vitals (LCP, INP, CLS) dan batas use client', () => {
    expect(isWebVitalsBudgetPassing({ lcpMs: 1800, inpMs: 120, cls: 0.02 })).toBe(true);
    expect(isWebVitalsBudgetPassing({ lcpMs: 3200, inpMs: 120, cls: 0.02 })).toBe(false);

    const issues = auditClientBoundary("'use client';\nexport default function RootLayout() {}");
    expect(issues.length).toBe(1);
  });
});
