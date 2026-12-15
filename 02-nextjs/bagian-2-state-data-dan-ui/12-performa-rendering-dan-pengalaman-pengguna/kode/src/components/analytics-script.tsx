// File: src/components/analytics-script.tsx
'use client';

import Script from 'next/script';

export function AnalyticsScript() {
  return (
    <Script
      id="nusamarket-metrics"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: 'window.__nusamarketMetricsReady = true;',
      }}
    />
  );
}
