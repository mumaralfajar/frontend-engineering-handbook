// File: src/modern-booking-banner.tsx
import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';

export interface ModernBookingBannerProps {
  readonly outletName: string;
  readonly queueAhead: number;
  readonly estimatedWaitMinutes: number;
}

export function ModernBookingBanner({
  outletName,
  queueAhead,
  estimatedWaitMinutes,
}: ModernBookingBannerProps) {
  return (
    <aside aria-label="Status Antrean Cabang">
      <strong>{outletName}</strong>
      <p>
        {queueAhead === 0
          ? 'Tidak ada antrean saat ini, silakan langsung masuk.'
          : `${queueAhead} antrean di depan Anda (estimasi ${estimatedWaitMinutes} menit).`}
      </p>
    </aside>
  );
}

export function mountBookingBanner(
  container: HTMLElement,
  props: ModernBookingBannerProps,
): Root {
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <ModernBookingBanner {...props} />
    </StrictMode>,
  );
  return root;
}
