// File: src/booking-detail-suspense.tsx
import { Component, Suspense, type ReactNode, use } from 'react';

export interface BookingSummary {
  id: string;
  customer: string;
  service: string;
}

class DetailBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override render() {
    if (this.state.error) {
      return <p role="alert">{this.state.error.message}</p>;
    }
    return this.props.children;
  }
}

function DetailBody({ promise }: { promise: Promise<BookingSummary> }) {
  const detail = use(promise);
  return (
    <p>
      {detail.id}: {detail.customer} — {detail.service}
    </p>
  );
}

export function BookingDetailSuspense({ promise }: { promise: Promise<BookingSummary> }) {
  return (
    <DetailBoundary>
      <Suspense fallback={<p role="status">Memuat ringkasan...</p>}>
        <DetailBody promise={promise} />
      </Suspense>
    </DetailBoundary>
  );
}
